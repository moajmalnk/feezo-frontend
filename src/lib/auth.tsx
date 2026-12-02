import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  apiGoogleLogin,
  apiLogin,
  apiLogoutCurrentDevice,
  apiMe,
  apiPing,
  type ApiLoginResponse,
} from "@/lib/api/auth";
import {
  ACCESS_TOKEN_KEY,
  ApiError,
  clearApiTokenBackup,
  clearImpersonationApiToken,
  clearPersistentAuthSecrets,
  ensureFreshAccessToken,
  getApiToken,
  hasPersistedCredentials,
  onUnauthorized,
  restoreApiTokenBackup,
  setApiToken,
  touchLastActive,
} from "@/lib/api/client";
import { clearBranchContext, setBranchContext } from "@/lib/branch-context";
import {
  ALL_PERMISSIONS,
  firstAllowedTenantPath,
  hasFullAccess,
  hasPermission as hasPermissionKey,
  hasAnyFinance as hasAnyFinancePerm,
  canAccessSettingsTab as canAccessSettingsTabPerm,
  canAccessSettingsModule as canAccessSettingsModulePerm,
  canAccessFinanceView as canAccessFinanceViewPerm,
  normalizePlanFlags,
  planAllowsModule,
  planAllowsSettingsTab,
  planAllowsExtraUsers,
  type FinanceViewKey,
  type PermissionKey,
  type PermissionSet,
  type PlanFlags,
  type SettingsTabId,
} from "@/lib/permissions";

export type Role = "super_admin" | "school_admin" | "tenant_user";

export type Session = {
  role: Role;
  email: string;
  displayName: string;
  tenantName?: string;
  /** Stable public tenant id (e.g. TN-002000) — scopes workspace cache. */
  tenantId?: string;
  issuedAt: number;
  userId?: string;
  staffId?: string;
  permissions: PermissionSet;
  /**
   * Campus public ids this login may open.
   * Empty / omitted = every campus (school admin or unrestricted).
   */
  branchIds?: string[];
  /** Subscription tier name (Basic / Premium / Enterprise). */
  tier?: string;
  planName?: string;
  /** Live feature matrix from the tenant's subscription plan. */
  planFlags?: PlanFlags;
  /** When false, school PDFs omit the Feezo footer credit. Omitted means on. */
  pdfCreditEnabled?: boolean;
  /** True when an admin is previewing this workspace via impersonation (per-tab). */
  impersonated?: boolean;
  /** Who started impersonation — controls Exit destination. */
  impersonationSource?: "super_admin" | "school_admin";
  impersonationTicket?: string;
};

export type LoginResult =
  | { ok: true; redirect: string; session: Session }
  | { ok: false; error: string };

type AuthState = {
  session: Session | null;
  hydrated: boolean;
  /** Email or staff phone (linked HR profile). */
  login: (identifier: string, password: string) => Promise<LoginResult>;
  /** Sign in with a Google Identity Services ID token (credential JWT). */
  loginWithGoogle: (credential: string) => Promise<LoginResult>;
  /** Apply tokens already persisted by apiRegisterTrial / similar. */
  acceptLoginResponse: (data: ApiLoginResponse) => LoginResult;
  /** `local` clears this browser only, after the server call already finished. */
  logout: (scope?: "device" | "everywhere" | "local") => void;
  updateSession: (
    patch: Partial<
      Pick<
        Session,
        | "displayName"
        | "tenantName"
        | "permissions"
        | "staffId"
        | "tier"
        | "planName"
        | "planFlags"
        | "branchIds"
      >
    >,
  ) => void;
};

const SESSION_HEARTBEAT_MS = 60_000;
const STORAGE_KEY = "school-accounts/session/v1";
const IMPERSONATION_KEY = "school-accounts/impersonation/v1";

/** Post-login home paths by role (tenant_user uses permission-aware routing). */
export const ROLE_HOME: Record<"super_admin" | "school_admin", string> = {
  super_admin: "/super-admin/overview",
  school_admin: "/tenant/dashboard",
};

export function homePathForSession(session: Session): string {
  if (session.role === "tenant_user") {
    return firstAllowedTenantPath(session.permissions, session.staffId);
  }
  return ROLE_HOME[session.role];
}

export const INVALID_CREDENTIALS_MESSAGE =
  "Invalid email or password. Please review your credentials and try again.";

export const API_UNREACHABLE_MESSAGE =
  "Cannot reach the API server. Check your network or Hostinger status for api.feezo.app.";

function loginFailureMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status >= 500 || err.status === 0) {
      return API_UNREACHABLE_MESSAGE;
    }
    return err.message || INVALID_CREDENTIALS_MESSAGE;
  }
  if (
    err instanceof TypeError ||
    (err instanceof Error &&
      /failed to fetch|networkerror|load failed|network request failed|timed out|aborted/i.test(
        err.message,
      ))
  ) {
    return API_UNREACHABLE_MESSAGE;
  }
  return INVALID_CREDENTIALS_MESSAGE;
}

function sessionFromApiLogin(
  data: ApiLoginResponse,
  setSession: (s: Session) => void,
): LoginResult {
  const apiRole: Role =
    data.session.role === "super_admin"
      ? "super_admin"
      : data.session.role === "school_admin"
        ? "school_admin"
        : "tenant_user";
  const rawPerms = data.session.permissions;
  const permissions: PermissionSet =
    apiRole === "super_admin" ||
    apiRole === "school_admin" ||
    (Array.isArray(rawPerms) && (rawPerms as string[]).includes("*"))
      ? ALL_PERMISSIONS
      : Array.isArray(rawPerms)
        ? (rawPerms as PermissionKey[])
        : [];
  const next: Session = {
    role: apiRole,
    email: data.session.email,
    displayName: data.session.displayName,
    tenantName: data.session.tenantName,
    tenantId: data.session.tenantId,
    issuedAt: Date.now(),
    userId: data.session.userId,
    staffId: data.session.staffId || undefined,
    permissions,
    branchIds: Array.isArray(data.session.branchIds)
      ? data.session.branchIds.filter(
          (id): id is string => typeof id === "string" && id.trim() !== "",
        )
      : [],
    tier: data.session.tier,
    planName: data.session.planName,
    planFlags: data.session.planFlags ? normalizePlanFlags(data.session.planFlags) : undefined,
    pdfCreditEnabled:
      typeof data.session.pdfCreditEnabled === "boolean"
        ? data.session.pdfCreditEnabled
        : undefined,
  };
  // Never keep another school's campus header across login / signup.
  const branchFromApi =
    typeof data.activeBranchId === "string" && data.activeBranchId.trim()
      ? data.activeBranchId.trim()
      : null;
  if (next.tenantId && branchFromApi) {
    setBranchContext(next.tenantId, branchFromApi);
  } else {
    clearBranchContext();
  }
  writeSession(next);
  setSession(next);
  return { ok: true, redirect: homePathForSession(next), session: next };
}

function isSessionRole(value: unknown): value is Role {
  return value === "super_admin" || value === "school_admin" || value === "tenant_user";
}

function parseSessionRaw(raw: string, impersonated: boolean): Session | null {
  const parsed = JSON.parse(raw) as Partial<Session>;
  if (!parsed || !isSessionRole(parsed.role) || !parsed.email) return null;
  const permissions: PermissionSet =
    parsed.role === "school_admin" || parsed.role === "super_admin"
      ? ALL_PERMISSIONS
      : Array.isArray(parsed.permissions) && parsed.permissions.length
        ? (parsed.permissions as string[]).includes("*")
          ? ALL_PERMISSIONS
          : (parsed.permissions as PermissionKey[])
        : [];
  return {
    role: parsed.role,
    email: parsed.email,
    displayName: parsed.displayName || parsed.email,
    tenantName: parsed.tenantName,
    tenantId: typeof parsed.tenantId === "string" ? parsed.tenantId : undefined,
    issuedAt: typeof parsed.issuedAt === "number" ? parsed.issuedAt : Date.now(),
    userId: parsed.userId,
    staffId: parsed.staffId,
    permissions,
    branchIds: Array.isArray(parsed.branchIds)
      ? parsed.branchIds.filter((id): id is string => typeof id === "string" && id.trim() !== "")
      : [],
    tier: typeof parsed.tier === "string" ? parsed.tier : undefined,
    planName: typeof parsed.planName === "string" ? parsed.planName : undefined,
    planFlags: parsed.planFlags ? normalizePlanFlags(parsed.planFlags) : undefined,
    ...(typeof parsed.pdfCreditEnabled === "boolean"
      ? { pdfCreditEnabled: parsed.pdfCreditEnabled }
      : {}),
    ...(impersonated || parsed.impersonated ? { impersonated: true as const } : {}),
    ...(parsed.impersonationSource === "super_admin" ||
    parsed.impersonationSource === "school_admin"
      ? { impersonationSource: parsed.impersonationSource }
      : {}),
    ...(typeof parsed.impersonationTicket === "string"
      ? { impersonationTicket: parsed.impersonationTicket }
      : {}),
  };
}

/**
 * School PDFs show the Feezo credit unless this session explicitly turned it off.
 * A missing flag (older saved sessions) stays on.
 */
export function sessionPdfCreditEnabled(): boolean {
  const session = readSession();
  if (!session || typeof session.pdfCreditEnabled !== "boolean") return true;
  return session.pdfCreditEnabled;
}

/**
 * Pull the tenant's current document-credit flag. Super Admin can change it
 * while a school tab is already open, so PDF export must not trust login time.
 */
export async function refreshSessionPdfCredit(): Promise<void> {
  const current = readSession();
  if (!current || current.role === "super_admin") return;
  try {
    const me = await apiMe();
    const latest = readSession();
    if (!latest) return;
    if (typeof me.pdfCreditEnabled !== "boolean" && !me.planFlags) return;
    writeSession({
      ...latest,
      ...(typeof me.pdfCreditEnabled === "boolean" ? { pdfCreditEnabled: me.pdfCreditEnabled } : {}),
      ...(me.planFlags ? { planFlags: normalizePlanFlags(me.planFlags) } : {}),
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) throw err;
  }
}

/** Reads the per-tab impersonation session first, then the shared login session. */
export function readSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const impersonationRaw = window.sessionStorage.getItem(IMPERSONATION_KEY);
    if (impersonationRaw) {
      const session = parseSessionRaw(impersonationRaw, true);
      if (session) return session;
      window.sessionStorage.removeItem(IMPERSONATION_KEY);
    }
  } catch {
    // sessionStorage unavailable · fall through to localStorage
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseSessionRaw(raw, false);
  } catch {
    return null;
  }
}

/** Reads only the shared (non-impersonated) login session. */
export function readPersistentSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseSessionRaw(raw, false);
  } catch {
    return null;
  }
}

function writeSession(session: Session | null) {
  if (typeof window === "undefined") return;
  try {
    if (session?.impersonated) {
      window.sessionStorage.setItem(IMPERSONATION_KEY, JSON.stringify(session));
      return;
    }
    if (session) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // no-op: storage may be unavailable in private mode
  }
}

/** Writes a per-tab impersonation session (does not touch the admin login). */
export function writeImpersonationSession(
  session: Omit<Session, "impersonated"> & {
    impersonationSource?: Session["impersonationSource"];
    impersonationTicket?: string;
  },
) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(
    IMPERSONATION_KEY,
    JSON.stringify({ ...session, impersonated: true }),
  );
}

export function clearImpersonationSession() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(IMPERSONATION_KEY);
  } catch {
    // ignore
  }
}

/**
 * End impersonation: clear tab session, restore admin JWT + session.
 * Returns redirect path for the caller.
 */
export function endImpersonation(): string {
  const source = readSession()?.impersonationSource;
  clearImpersonationSession();
  clearImpersonationApiToken();
  restoreApiTokenBackup();
  return source === "super_admin" ? "/super-admin/tenants" : "/tenant/settings?tab=users";
}

/** Staff profile Login as preview (no Settings → Users link) — only their own record. */
export function isStaffSelfPreviewSession(session: Session | null | undefined): boolean {
  if (!session?.staffId || session.role !== "tenant_user") return false;
  return Boolean(session.email?.toLowerCase().includes("@preview.feezo.app"));
}

/**
 * Teacher / class-scoped staff portal: Staff nav is "My Profile" (own record only),
 * not the school-wide Staff Directory. Covers Login as preview + real staff logins
 * without Settings access.
 */
export function isStaffSelfPortalSession(session: Session | null | undefined): boolean {
  return (
    isStaffSelfPreviewSession(session) || Boolean(sessionStaffClassScopeId(session))
  );
}

/**
 * Staff id used to scope Students / Attendance to Class Tier assignments.
 * School admins and users with Settings access keep the full directory.
 */
export function sessionStaffClassScopeId(session: Session | null | undefined): string | null {
  if (!session?.staffId?.trim()) return null;
  if (session.role === "school_admin" || session.role === "super_admin") return null;
  if (hasFullAccess(session.permissions)) return null;
  if (
    hasPermissionKey(session.permissions, "settings") ||
    hasPermissionKey(session.permissions, "settings.users")
  ) {
    return null;
  }
  return session.staffId.trim();
}

export function sessionHasPermission(
  session: Session | null | undefined,
  key: PermissionKey,
): boolean {
  if (!session) return false;
  if (session.role === "school_admin" || session.role === "super_admin") {
    if (key === "students" && !planAllowsModule(session.planFlags, "students")) return false;
    if (key === "staff" && !planAllowsModule(session.planFlags, "staff")) return false;
    return true;
  }
  if (key === "students" && !planAllowsModule(session.planFlags, "students")) return false;
  if (key === "staff" && !planAllowsModule(session.planFlags, "staff")) return false;
  return hasPermissionKey(session.permissions, key);
}

export function sessionHasAnyFinance(session: Session | null | undefined): boolean {
  if (!session) return false;
  if (!planAllowsModule(session.planFlags, "finance")) return false;
  if (session.role === "school_admin" || session.role === "super_admin") return true;
  return hasAnyFinancePerm(session.permissions);
}

export function sessionCanAccessSettingsTab(
  session: Session | null | undefined,
  tab: SettingsTabId,
): boolean {
  if (!session) return false;
  if (!planAllowsSettingsTab(session.planFlags, tab)) return false;
  if (session.role === "school_admin" || session.role === "super_admin") return true;
  if (tab === "users" && !planAllowsExtraUsers(session.planFlags)) return false;
  return canAccessSettingsTabPerm(session.permissions, tab, session.planFlags);
}

export function sessionCanAccessSettings(session: Session | null | undefined): boolean {
  if (!session) return false;
  if (session.role === "school_admin" || session.role === "super_admin") return true;
  return canAccessSettingsModulePerm(session.permissions);
}

/** Empty branchIds = every campus (school admin / unrestricted). */
export function sessionCanAccessBranch(
  session: Session | null | undefined,
  branchId: string,
): boolean {
  if (!session) return false;
  if (session.role === "school_admin" || session.role === "super_admin") return true;
  const allowed = session.branchIds ?? [];
  if (allowed.length === 0) return true;
  return allowed.includes(branchId);
}

/** null = every campus; otherwise only these public ids. */
export function sessionAllowedBranchIds(session: Session | null | undefined): string[] | null {
  if (!session) return null;
  if (session.role === "school_admin" || session.role === "super_admin") return null;
  const allowed = session.branchIds ?? [];
  return allowed.length === 0 ? null : allowed;
}

export function sessionCanAccessFinanceView(
  session: Session | null | undefined,
  view: FinanceViewKey,
): boolean {
  if (!session) return false;
  if (!planAllowsModule(session.planFlags, "finance")) return false;
  if (view === "analytics" && session.planFlags && !session.planFlags.analytics) {
    return false;
  }
  // Salary report needs Staff module (payroll automation flag is separate).
  if (view === "salary" && session.planFlags && !planAllowsModule(session.planFlags, "staff")) {
    return false;
  }
  if (session.role === "school_admin" || session.role === "super_admin") return true;
  return canAccessFinanceViewPerm(session.permissions, view);
}

export function isTenantWorkspaceSession(
  session: Session | null | undefined,
): session is Session & { role: "school_admin" | "tenant_user" } {
  return session?.role === "school_admin" || session?.role === "tenant_user";
}

const AuthContext = createContext<AuthState | null>(null);

export function clearAllAuthState() {
  clearImpersonationSession();
  clearApiTokenBackup();
  clearPersistentAuthSecrets();
  clearBranchContext();
  writeSession(null);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => readSession());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      const existing = readSession();
      const impersonated = Boolean(existing?.impersonated);
      const token = getApiToken();

      // Anonymous visitor — no token work; mark ready immediately.
      if (!existing && !token && !hasPersistedCredentials()) {
        if (!cancelled) {
          setSession(null);
          setHydrated(true);
        }
        return;
      }

      if (existing && (token || (!impersonated && hasPersistedCredentials()))) {
        if (!impersonated) {
          const freshness = await ensureFreshAccessToken();
          if (freshness === "invalid") {
            clearAllAuthState();
            if (!cancelled) {
              setSession(null);
              setHydrated(true);
            }
            return;
          }
        }

        try {
          await refreshSessionPdfCredit();
          touchLastActive(true);
          if (!cancelled) setSession(readSession() ?? existing);
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            if (impersonated) {
              clearImpersonationSession();
              clearImpersonationApiToken();
              restoreApiTokenBackup();
              if (!cancelled) setSession(readPersistentSession());
            } else {
              clearAllAuthState();
              if (!cancelled) setSession(null);
            }
          } else if (!cancelled) {
            // Network / API down: keep the cached session so the UI can still open.
            setSession(existing);
          }
        }
      } else if (!cancelled) {
        // Orphan JWT without a session (or session without credentials) — clean up.
        if (token && !existing) setApiToken(null);
        if (existing && !impersonated && !hasPersistedCredentials()) {
          writeSession(null);
          setSession(null);
        } else {
          setSession(existing);
        }
      }

      if (!cancelled) setHydrated(true);
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void refreshSessionPdfCredit()
        .then(() => setSession(readSession()))
        .catch((err: unknown) => {
          if (err instanceof ApiError && err.status === 401) {
            clearAllAuthState();
            setSession(null);
          }
        });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [hydrated]);

  useEffect(() => {
    return onUnauthorized((reason) => {
      if (reason === "impersonation") {
        const source = readSession()?.impersonationSource;
        clearImpersonationSession();
        clearImpersonationApiToken();
        restoreApiTokenBackup();
        setSession(readPersistentSession());
        if (typeof window === "undefined") return;
        const dest =
          source === "super_admin" ? "/super-admin/tenants" : "/tenant/settings?tab=users";
        window.location.replace(dest);
        return;
      }

      clearImpersonationSession();
      clearApiTokenBackup();
      clearPersistentAuthSecrets();
      writeSession(null);
      setSession(null);

      if (typeof window === "undefined") return;
      const path = window.location.pathname;
      if (path.startsWith("/login")) return;
      const why =
        reason === "deactivated"
          ? "deactivated"
          : reason === "inactive"
            ? "inactive"
            : "session_expired";
      const next = `/login?reason=${why}&from=${encodeURIComponent(path)}`;
      window.location.replace(next);
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setSession(event.newValue ? readSession() : null);
        return;
      }
      if (event.key === ACCESS_TOKEN_KEY && event.newValue === null) {
        if (readSession()?.impersonated) return;
        setSession(null);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Keep the access JWT fresh while the tab is open — never idle-sign-out.
  useEffect(() => {
    if (!session || session.impersonated) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      touchLastActive();
      void ensureFreshAccessToken();
    };
    document.addEventListener("visibilitychange", onVisible);
    const interval = window.setInterval(onVisible, 15 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(interval);
    };
  }, [session]);

  // School workspaces: notice a Super Admin deactivation (or remote sign-out) within a minute.
  useEffect(() => {
    if (!session || session.role === "super_admin") return;
    const beat = () => {
      if (document.visibilityState !== "visible") return;
      void apiPing().catch(() => undefined);
    };
    const interval = window.setInterval(beat, SESSION_HEARTBEAT_MS);
    document.addEventListener("visibilitychange", beat);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", beat);
    };
  }, [session]);

  const login = useCallback<AuthState["login"]>(async (identifier, password) => {
    const trimmed = identifier.trim();
    const normalized = trimmed.includes("@") ? trimmed.toLowerCase() : trimmed;

    try {
      const data = await apiLogin(normalized, password);
      return sessionFromApiLogin(data, setSession);
    } catch (err) {
      return { ok: false, error: loginFailureMessage(err) };
    }
  }, []);

  const loginWithGoogle = useCallback<AuthState["loginWithGoogle"]>(async (credential) => {
    try {
      const data = await apiGoogleLogin(credential);
      return sessionFromApiLogin(data, setSession);
    } catch (err) {
      return { ok: false, error: loginFailureMessage(err) };
    }
  }, []);

  const acceptLoginResponse = useCallback<AuthState["acceptLoginResponse"]>(
    (data) => sessionFromApiLogin(data, setSession),
    [],
  );

  const logout = useCallback((scope: "device" | "everywhere" | "local" = "device") => {
    // Exiting an impersonated tab restores the underlying admin login.
    if (typeof window !== "undefined") {
      try {
        if (window.sessionStorage.getItem(IMPERSONATION_KEY)) {
          window.sessionStorage.removeItem(IMPERSONATION_KEY);
          clearImpersonationApiToken();
          restoreApiTokenBackup();
          setSession(readPersistentSession());
          return;
        }
      } catch {
        // ignore
      }
    }
    if (scope !== "local") void apiLogoutCurrentDevice(scope);
    clearAllAuthState();
    setSession(null);
  }, []);

  const updateSession = useCallback<AuthState["updateSession"]>((patch) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      writeSession(next);
      return next;
    });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      hydrated,
      login,
      loginWithGoogle,
      acceptLoginResponse,
      logout,
      updateSession,
    }),
    [session, hydrated, login, loginWithGoogle, acceptLoginResponse, logout, updateSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
