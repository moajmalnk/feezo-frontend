import { apiRequest } from "@/lib/api/client";
import type { Status, Tenant, Tier } from "@/components/admin/data";

export type SuperAdminOverview = {
  totalActiveSchools: number;
  totalTenants?: number;
  trialTenants?: number;
  activePaying?: number;
  mrr: number;
  arr: number;
  systemUptime: number;
  weekGrowthPct?: number;
  monthGrowthPct?: number;
  thisWeekSignups?: number;
  prevWeekSignups?: number;
  thisMonthSignups?: number;
  lastMonthSignups?: number;
  conversionPct?: number;
  enrolledStudents?: number;
  totalSeats?: number;
  seatUtilizationPct?: number;
  weeklyRegistrations: { d: string; v: number; date?: string }[];
  monthlyGrowth?: { m: string; ym: string; new: number; total: number }[];
  statusBreakdown?: { name: string; count: number; tone: string }[];
  planDistribution: { name: string; pct: number; count: number }[];
  mrrByPlan?: { name: string; count: number; mrr: number; pct: number }[];
  recentRegistrations: {
    id?: string;
    name: string;
    domain: string;
    step: string;
    flag: string;
    time: string;
    students?: number;
    capacity?: number;
    onlineNow?: boolean;
    openSessions?: number;
    lastLoginAt?: string | null;
    lastLoginUser?: string | null;
    lastLoginEmail?: string | null;
    lastLoginDevice?: string | null;
    lastLoginIp?: string | null;
    /** password | google — how the latest session was started */
    lastLoginMethod?: "password" | "google" | string | null;
    lastLogoutAt?: string | null;
    lastLogoutReason?: string | null;
    lastLogoutUser?: string | null;
    lastLogoutDevice?: string | null;
    lastLogoutIp?: string | null;
    lastSeenAt?: string | null;
    lastSeenUser?: string | null;
    lastSeenEmail?: string | null;
    lastSeenDevice?: string | null;
    lastSeenIp?: string | null;
  }[];
};

export type SuperAdminPlanFlags = {
  finance: boolean;
  students: boolean;
  classes: boolean;
  staff: boolean;
  vehicle: boolean;
  analytics: boolean;
  feeReminders: boolean;
  feeCollection: boolean;
  extraUsers: boolean;
  staffAttendance: boolean;
  studentAttendance: boolean;
  payroll: boolean;
  autoFeeCollection: boolean;
  whatsapp: boolean;
  branches: boolean;
  globalSearch: boolean;
  exams: boolean;
  backup: boolean;
};

export type SuperAdminPlan = {
  name: Tier | string;
  accent: string;
  monthly: number;
  annually: number;
  defaultCapacity?: number;
  flags: SuperAdminPlanFlags;
};

export type ImpersonationLogRow = {
  admin: string;
  tenant: string;
  ticket: string;
  time: string;
  duration: string;
};

export type WebhookEventRow = {
  source: string;
  event: string;
  status: number;
  time: string;
  payload: string;
};

export type AuditsBundle = {
  impersonationLogs: ImpersonationLogRow[];
  webhookEvents: WebhookEventRow[];
};

export type ProvisionInput = {
  name: string;
  subdomain: string;
  tier: Tier;
  capacity: number;
  adminName: string;
  adminEmail: string;
  password?: string;
  /** School contact phone. */
  contact?: string;
  /** Tax ID / GSTIN. */
  gstin?: string;
  /** Faculty roster cap. */
  staffCapacity?: number;
  /** When true, persist `apex` as the custom root domain. */
  customDomain?: boolean;
  /** Custom apex host (e.g. accounts.school.edu). */
  apex?: string;
};

export type ProvisionResult = {
  tenant: Tenant;
  admin: {
    email: string;
    displayName: string;
    userId: string;
    temporaryPassword: string;
  };
};

export type ImpersonateResult = {
  token: string;
  ticket: string;
  expiresInSeconds: number;
  tenant: Tenant;
  session: {
    role: string;
    email: string;
    displayName: string;
    tenantName: string;
    tenantId: string;
    userId: string;
    staffId?: string | null;
    permissions: string[];
    tier?: string;
    planName?: string;
    planFlags?: SuperAdminPlanFlags;
    pdfCreditEnabled?: boolean;
    impersonation?: boolean;
    ticket?: string;
  };
};

function formatWebhookPayload(payload: unknown): string {
  if (typeof payload === "string") return payload;
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.raw === "string") return obj.raw;
    const tenant =
      (obj.tenantName as string) || (obj.tenantId as string) || (obj.subdomain as string) || "";
    const event = (obj.event as string) || "";
    return [event, tenant].filter(Boolean).join(" · ") || JSON.stringify(payload);
  }
  return "";
}

export async function fetchSuperAdminTenants(params?: {
  q?: string;
  tier?: string;
  status?: string;
  /** Bust in-flight GET dedupe and HTTP caches on manual refresh. */
  bustCache?: number;
}): Promise<Tenant[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.tier && params.tier !== "all") qs.set("tier", params.tier);
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  if (params?.bustCache) qs.set("_", String(params.bustCache));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<Tenant[]>(`/api/super-admin/tenants.php${suffix}`);
}

export type TenantBranchSnapshot = {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  email: string;
  isActive: boolean;
  isMain: boolean;
  students: number;
  staff: number;
  payments: number;
};

export type TenantStudentSnapshot = {
  id: string;
  name: string;
  className: string;
  branchName: string;
  guardian: string;
  phone: string | null;
  due: number;
  active: boolean;
};

export type TenantStaffSnapshot = {
  id: string;
  name: string;
  role: string;
  department: string;
  branchName: string;
  phone: string | null;
  active: boolean;
};

export type TenantPaymentSnapshot = {
  id: string;
  name: string;
  cat: string;
  mode: string;
  amount: number;
  time: string;
  branchName: string;
  payerType?: string;
  className?: string | null;
};

export type TenantWorkspaceSnapshot = {
  branches: TenantBranchSnapshot[];
  students: TenantStudentSnapshot[];
  staff: TenantStaffSnapshot[];
  payments: TenantPaymentSnapshot[];
  /** Tenant base currency (ISO 4217). */
  currency?: string;
  totals: {
    branches: number;
    students: number;
    staff: number;
    payments: number;
    paymentVolume: number;
  };
};

export async function fetchSuperAdminTenantSnapshot(
  tenantId: string,
): Promise<TenantWorkspaceSnapshot> {
  return apiRequest<TenantWorkspaceSnapshot>(
    `/api/super-admin/tenants.php?view=snapshot&tenantId=${encodeURIComponent(tenantId)}`,
  );
}

export type TenantSessionStatus =
  | "active"
  | "idle"
  | "logged_out"
  | "expired"
  | "replaced"
  | "revoked";

export type TenantActivityEventType =
  | "login_success"
  | "login_failed"
  | "logout"
  | "logout_all_devices"
  | "session_expired"
  | "password_reset"
  | "impersonation_start"
  | "impersonation_end"
  | (string & {});

export type TenantActivityEventFilter =
  | "all"
  | "logins"
  | "logouts"
  | "failed"
  | "expired"
  | "support"
  | "security";

export type TenantActivitySession = {
  id: string;
  userId: string | null;
  user: string;
  email: string;
  role: string;
  device: string;
  deviceId: string;
  browser: string;
  os: string;
  deviceType: string;
  client: "app" | "web";
  ip: string;
  loginAt: string | null;
  lastActiveAt: string | null;
  logoutAt: string | null;
  durationMinutes: number;
  status: TenantSessionStatus;
};

export type TenantActivityUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  online: boolean;
  logins: number;
  totalLogins: number;
  lastLoginAt: string | null;
  lastSeenAt: string | null;
  usageMinutes: number;
  devices: number;
  failed: number;
};

export type TenantActivityEvent = {
  id: string;
  event: TenantActivityEventType;
  at: string | null;
  user: string;
  userId: string | null;
  email: string;
  ip: string;
  device: string;
  browser: string;
  os: string;
  client: "app" | "web";
  sessionId: string | null;
  meta: Record<string, unknown> | null;
};

export type TenantActivity = {
  range: { days: number; from: string; to: string };
  tracking: { events: boolean; idleDays: number };
  summary: {
    totalLogins: number;
    uniqueUsers: number;
    activeDays: number;
    activeNow: number;
    avgSessionMinutes: number;
    totalUsageMinutes: number;
    failedLogins: number;
    lastSeenAt: string | null;
  };
  daily: { date: string; logins: number; activeUsers: number; minutes: number }[];
  users: TenantActivityUser[];
  sessions: TenantActivitySession[];
  events: TenantActivityEvent[];
  totalEvents: number;
};

export async function fetchSuperAdminTenantActivity(
  tenantId: string,
  opts: {
    days?: number;
    user?: string;
    event?: TenantActivityEventFilter;
    limit?: number;
    bustCache?: number;
  } = {},
): Promise<TenantActivity> {
  const params = new URLSearchParams({ id: tenantId, days: String(opts.days ?? 30) });
  if (opts.user) params.set("user", opts.user);
  if (opts.event && opts.event !== "all") params.set("event", opts.event);
  if (opts.limit) params.set("limit", String(opts.limit));
  if (opts.bustCache) params.set("_", String(opts.bustCache));
  return apiRequest<TenantActivity>(`/api/super-admin/tenants/activity.php?${params.toString()}`);
}

export async function provisionSuperAdminTenant(input: ProvisionInput): Promise<ProvisionResult> {
  return apiRequest<ProvisionResult>("/api/super-admin/tenants/provision.php", {
    method: "POST",
    body: input,
  });
}

export type UpdateTenantInput = {
  id: string;
  name: string;
  subdomain: string;
  tier: Tier;
  status: Status;
  capacity: number;
  /** When set, updates the primary school admin login email (username). */
  username?: string;
  /** When set, resets the primary school admin login password. */
  password?: string;
  /** When set, shows or hides the Feezo credit on this school's PDFs. */
  pdfCreditEnabled?: boolean;
};

export async function updateSuperAdminTenant(input: UpdateTenantInput): Promise<Tenant> {
  return apiRequest<Tenant>("/api/super-admin/tenants/update.php", {
    method: "POST",
    body: input,
    // Meta edits are small; give flaky Hostinger routes one extra beat + transport retry.
    timeoutMs: 18_000,
    networkRetries: 2,
  });
}

export type TenantAccessResult = { tenant: Tenant; revokedSessions: number };

/** Deactivate signs every device out and blocks login; activate restores a lifecycle status. */
export async function setSuperAdminTenantAccess(
  input:
    | { id: string; action: "deactivate"; reason?: string }
    | { id: string; action: "activate"; status?: Exclude<Status, "Suspended">; note?: string },
): Promise<TenantAccessResult> {
  return apiRequest<TenantAccessResult>("/api/super-admin/tenants/access.php", {
    method: "POST",
    body: input,
  });
}

export type TenantDeleteOtpResult = {
  id: string;
  name: string;
  emailMasked: string;
  expiresInSeconds: number;
  emailed?: boolean;
  message: string;
};

/** Email a 6-digit OTP to the signed-in super admin before tenant deletion. */
export async function requestSuperAdminTenantDeleteOtp(
  tenantId: string,
): Promise<TenantDeleteOtpResult> {
  return apiRequest<TenantDeleteOtpResult>("/api/super-admin/tenants/delete-otp.php", {
    method: "POST",
    body: { id: tenantId },
  });
}

/** Permanently delete a tenant — requires a valid email OTP from requestSuperAdminTenantDeleteOtp. */
export async function deleteSuperAdminTenant(
  tenantId: string,
  otp: string,
): Promise<{ id: string; name: string; subdomain: string; deleted: boolean }> {
  return apiRequest("/api/super-admin/tenants/delete.php", {
    method: "POST",
    body: { id: tenantId, otp },
  });
}

/** Open a school workspace as its primary admin (short-lived JWT + audit ticket). */
export async function impersonateSuperAdminTenant(
  tenantId: string,
  ticket?: string,
): Promise<ImpersonateResult> {
  return apiRequest<ImpersonateResult>("/api/super-admin/tenants/impersonate.php", {
    method: "POST",
    body: {
      tenantId,
      ...(ticket ? { ticket } : {}),
    },
  });
}

export type PlatformInvoice = {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  periodLabel: string;
  billingCycle: string;
  pricingModel?: "per_student" | "flat_cycle" | string | null;
  currency: string;
  studentsBilled: number;
  ratePerStudent: number;
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  taxPercent: number;
  taxAmount: number;
  total: number;
  status: string;
  paymentMethod?: string | null;
  paidAt?: string | null;
  paymentRef?: string | null;
  receiptNumber?: string | null;
  notes?: string | null;
  nextDueDate?: string | null;
  nextAmount?: number | null;
  tenantId?: string | null;
  tenantName?: string | null;
};

export {
  fetchSuperAdminTenantSettlement,
  saveSuperAdminTenantSettlement,
  type TenantSettlement,
} from "@/lib/api/tenant-settlement";

export async function fetchSuperAdminTenantInvoices(tenantId: string): Promise<PlatformInvoice[]> {
  return apiRequest<PlatformInvoice[]>(
    `/api/super-admin/tenants/invoices.php?tenantId=${encodeURIComponent(tenantId)}`,
  );
}

export async function issueSuperAdminTenantInvoice(input: {
  tenantId: string;
  billingCycle: string;
  pricingModel?: "per_student" | "flat_cycle";
  currency: string;
  studentsBilled: number;
  ratePerStudent: number;
  discountPercent: number;
  taxPercent: number;
  issueDate?: string;
  dueDate?: string;
  periodLabel?: string;
  paymentMethod?: string;
  paymentRef?: string;
  markPaid?: boolean;
  notes?: string;
  amount?: number;
  nextDueDate?: string;
  nextAmount?: number | null;
}): Promise<PlatformInvoice> {
  return apiRequest<PlatformInvoice>("/api/super-admin/tenants/invoices.php", {
    method: "POST",
    body: { action: "issue", ...input },
  });
}

export async function deleteSuperAdminTenantInvoice(input: {
  tenantId: string;
  invoiceId: string;
}): Promise<{ deleted: boolean; id: string; invoiceNumber: string }> {
  return apiRequest<{ deleted: boolean; id: string; invoiceNumber: string }>(
    "/api/super-admin/tenants/invoices.php",
    {
      method: "POST",
      body: { action: "delete", ...input },
    },
  );
}

export async function voidSuperAdminTenantInvoice(input: {
  tenantId: string;
  invoiceId: string;
}): Promise<PlatformInvoice> {
  return apiRequest<PlatformInvoice>("/api/super-admin/tenants/invoices.php", {
    method: "POST",
    body: { action: "void", ...input },
  });
}

export async function markSuperAdminTenantInvoicePaid(input: {
  tenantId: string;
  invoiceId: string;
  paymentMethod?: string;
  paymentRef?: string;
}): Promise<PlatformInvoice> {
  return apiRequest<PlatformInvoice>("/api/super-admin/tenants/invoices.php", {
    method: "POST",
    body: { action: "markPaid", ...input },
  });
}

export async function fetchTenantPlatformInvoices(): Promise<PlatformInvoice[]> {
  return apiRequest<PlatformInvoice[]>("/api/tenant/invoices.php");
}

export async function fetchSuperAdminOverview(opts?: {
  bustCache?: number;
}): Promise<SuperAdminOverview> {
  const suffix = opts?.bustCache ? `?_=${opts.bustCache}` : "";
  return apiRequest<SuperAdminOverview>(`/api/super-admin/overview.php${suffix}`);
}

export async function fetchSuperAdminPlans(): Promise<SuperAdminPlan[]> {
  return apiRequest<SuperAdminPlan[]>("/api/super-admin/plans.php");
}

export async function updateSuperAdminPlan(
  plan: Partial<SuperAdminPlan> & { name: string },
): Promise<SuperAdminPlan> {
  return apiRequest<SuperAdminPlan>("/api/super-admin/plans/update.php", {
    method: "POST",
    body: plan,
  });
}

export async function fetchSuperAdminAudits(): Promise<AuditsBundle> {
  const data = await apiRequest<{
    impersonationLogs: ImpersonationLogRow[];
    webhookEvents: Array<{
      source: string;
      event: string;
      status: number;
      time: string;
      payload: unknown;
    }>;
  }>("/api/super-admin/audits.php");

  return {
    impersonationLogs: data.impersonationLogs ?? [],
    webhookEvents: (data.webhookEvents ?? []).map((e) => ({
      source: e.source,
      event: e.event,
      status: e.status,
      time: e.time,
      payload: formatWebhookPayload(e.payload),
    })),
  };
}

/**
 * Billing webhook simulation. Requires server-side `WEBHOOK_INCOMING_SECRET`
 * via `X-Feezo-Webhook-Secret` — never call this from the browser without that secret.
 * Prefer provider dashboards / server cron for real events.
 */
export async function postIncomingWebhook(
  body: {
    provider: string;
    event: string;
    tenantName?: string;
    tenantId?: string;
    amount?: number;
    currency?: string;
    status?: number;
  },
  webhookSecret: string,
): Promise<void> {
  if (!webhookSecret.trim()) {
    throw new Error("Webhook secret required");
  }
  await apiRequest("/api/webhooks/incoming.php", {
    method: "POST",
    body,
    auth: false,
    headers: { "X-Feezo-Webhook-Secret": webhookSecret },
  });
}

export type { Status };
