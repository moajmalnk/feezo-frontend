import { useMemo, type ReactNode } from "react";

import { AuthContext, type AuthState } from "@/lib/auth-context";
import type { Session } from "@/lib/auth";
import {
  ALL_PERMISSIONS,
  normalizePlanFlags,
  type PermissionKey,
  type PermissionSet,
} from "@/lib/permissions";

const STORAGE_KEY = "school-accounts/session/v1";
const IMPERSONATION_KEY = "school-accounts/impersonation/v1";

function isSessionRole(value: unknown): value is Session["role"] {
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
  };
}

/** Cached session only. Marketing pages do not call the login API. */
export function readPublicSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const impersonationRaw = window.sessionStorage.getItem(IMPERSONATION_KEY);
    if (impersonationRaw) {
      const session = parseSessionRaw(impersonationRaw, true);
      if (session) return session;
    }
  } catch {
    // fall through
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseSessionRaw(raw, false);
  } catch {
    return null;
  }
}

const unavailable = async () =>
  ({ ok: false, error: "Open the login page to sign in." }) as const;

/**
 * Session reader for public marketing pages. Avoids loading the login API client
 * on the homepage critical path. Login, signup, and the workspace keep AuthProvider.
 */
export function PublicAuthProvider({ children }: { children: ReactNode }) {
  const value = useMemo<AuthState>(
    () => ({
      session: readPublicSession(),
      hydrated: true,
      login: unavailable,
      loginWithGoogle: unavailable,
      acceptLoginResponse: () => ({ ok: false, error: "Open the login page to sign in." }),
      logout: () => undefined,
      updateSession: () => undefined,
    }),
    [],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function usesPublicAuth(pathname: string): boolean {
  if (pathname === "/signup" || pathname.startsWith("/signup/")) return false;
  return (
    pathname === "/" ||
    pathname === "/why-feezo" ||
    pathname === "/who-is-feezo-for" ||
    pathname === "/product" ||
    pathname === "/features" ||
    pathname === "/setup" ||
    pathname === "/pricing" ||
    pathname === "/contact" ||
    pathname === "/support" ||
    pathname === "/download" ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/refund-policy" ||
    pathname === "/payment-policy" ||
    pathname === "/data-deletion" ||
    pathname === "/blog" ||
    pathname.startsWith("/blog/")
  );
}
