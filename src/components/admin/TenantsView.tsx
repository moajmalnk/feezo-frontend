import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Plus,
  Search,
  KeyRound,
  FileText,
  ScrollText,
  Pencil,
  Trash2,
  X,
  Save,
  Info,
  Loader2,
  Eye,
  EyeOff,
  Building2,
  Wallet,
  Activity,
  Shield,
  ExternalLink,
  GitBranch,
  GraduationCap,
  Users,
  Receipt,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Check,
  Landmark,
  RotateCcw,
  RefreshCw,
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { type Tenant, type Tier, type Status } from "./data";
import { computeTenantPortfolioStats } from "./tenant-portfolio-stats";
import { BRAND, formatTenantHost } from "@/lib/brand";
import {
  formatTenantPublicId,
  tenantIdSearchText,
  tenantIdsMatch,
} from "@/lib/tenant-public-id";
import {
  deleteSuperAdminTenant,
  fetchSuperAdminTenants,
  fetchSuperAdminTenantSnapshot,
  provisionSuperAdminTenant,
  requestSuperAdminTenantDeleteOtp,
  updateSuperAdminTenant,
  type TenantWorkspaceSnapshot,
} from "@/lib/api/super-admin";
import { ApiError, getApiToken } from "@/lib/api/client";
import { TenantsViewSkeleton } from "@/components/admin/TenantsViewSkeleton";
import { mobileFabBottomClass } from "@/components/layout/MobileTabBar";
import { PlatformInvoicesPanel } from "@/components/admin/PlatformInvoicesPanel";
import { TenantSubscriptionsPanel } from "@/components/admin/TenantSubscriptionsPanel";
import { TenantSettlementPanel } from "@/components/admin/TenantSettlementPanel";
import { TenantActivityPanel } from "@/components/admin/TenantActivityPanel";
import { TenantAccessControl, TenantPdfCreditControl } from "@/components/admin/TenantAccessControl";
import { OrganicCard } from "@/components/ui/organic-card";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { CornerSide } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { currencySymbol } from "@/lib/locale/currencies";
import { formatMoney } from "@/lib/money";
import { saveFile } from "@/lib/native-download";
import { gstinFieldError, normalizeGstin } from "@/lib/gstin";
import { phoneFieldError } from "@/lib/phone";
import { EMAIL_RE } from "@/lib/signup-content";
import {
  isPasswordLongEnough,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  passwordHintLabel,
  setupPasswordTooShortMessage,
} from "@/lib/password-policy";
import { PhoneInput } from "@/components/ui/phone-input";

const TIER_STYLE: Record<Tier, { bg: string; fg: string }> = {
  Basic: { bg: "#F4F4F5", fg: "#3F3F46" },
  Premium: { bg: "#CCFBF1", fg: "#0F766E" },
  Enterprise: { bg: "#0F172A", fg: "#FFFFFF" },
};
const STATUS_STYLE: Record<Status, { bg: string; fg: string; dot: string }> = {
  Active: { bg: "#ECFDF5", fg: "#047857", dot: "#10B981" },
  Trial: { bg: "#EEF2FF", fg: "#4338CA", dot: "#6366F1" },
  Overdue: { bg: "#FEF3C7", fg: "#B45309", dot: "#F59E0B" },
  Suspended: { bg: "#FEF2F2", fg: "#B91C1C", dot: "#EF4444" },
};
const STATUS_TOOLTIP: Record<Status, string> = {
  Active: "School is live and in good standing. Staff can sign in and Impersonate is allowed.",
  Trial:
    "Limited evaluation period. Workspace works normally until the trial ends or you convert to Active.",
  Overdue: "Payment or renewal is past due. Access may be restricted until billing is cleared.",
  Suspended:
    "Account is locked. School login and Impersonate are blocked until you set Active or Trial.",
};

/** Self-signup trials run 14 days from workspace creation (see backend/api/auth/register-trial.php). */
const TRIAL_DAYS = 14;
const TRIAL_ENDING_SOON_DAYS = 3;
const DAY_MS = 86_400_000;

function formatSeatUtilizationPct(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return "0%";
  const rounded = Math.round(pct * 10) / 10;
  if (rounded < 1) return `${rounded.toFixed(1)}%`;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

type TrialWindow = "trial-running" | "trial-ending" | "trial-expired";

const TRIAL_WINDOW_LABEL: Record<TrialWindow, string> = {
  "trial-running": "14-day trial · running",
  "trial-ending": `Trial · ends in ${TRIAL_ENDING_SOON_DAYS} days`,
  "trial-expired": "Trial · expired",
};

type TrialInfo = { day: number; daysLeft: number; endsAt: Date };

/** Activity metrics from Recent activity cards — used as filter focus. */
type ActivityMetric = "signed-up" | "last-seen" | "last-login" | "last-logout";
type ActivityWindow = "online" | "today" | "7d" | "30d" | "never";

const ACTIVITY_METRIC_LABEL: Record<ActivityMetric, string> = {
  "signed-up": "Signed up",
  "last-seen": "Last seen",
  "last-login": "Last login",
  "last-logout": "Last logout",
};

const ACTIVITY_WINDOW_LABEL: Record<ActivityWindow, string> = {
  online: "Online now",
  today: "Today",
  "7d": "≤ 7 days",
  "30d": "≤ 30 days",
  never: "Never",
};

function activityTimestamp(t: Tenant, metric: ActivityMetric): number | null {
  const raw =
    metric === "signed-up"
      ? t.signedUpAt || t.createdAt
      : metric === "last-seen"
        ? t.lastSeenAt
        : metric === "last-login"
          ? t.lastLoginAt
          : t.lastLogoutAt;
  if (!raw) return null;
  const d = parseServerDate(raw);
  return d ? d.getTime() : null;
}

function matchesActivityWindow(
  t: Tenant,
  metric: ActivityMetric,
  window: ActivityWindow,
  now = Date.now(),
): boolean {
  if (window === "online") {
    return metric === "last-seen" && Boolean(t.onlineNow);
  }
  const ts = activityTimestamp(t, metric);
  if (window === "never") return ts === null;
  if (ts === null) return false;
  const age = now - ts;
  if (window === "today") {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return ts >= start.getTime();
  }
  if (window === "7d") return age <= 7 * DAY_MS;
  if (window === "30d") return age <= 30 * DAY_MS;
  return false;
}

function parseServerDate(raw: string | undefined): Date | null {
  if (!raw) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const d = new Date(raw.includes("T") ? raw : raw.replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? null : d;
}

function trialInfo(t: Tenant, now = Date.now()): TrialInfo | null {
  if (t.status !== "Trial") return null;
  const created = parseServerDate(t.createdAt);
  if (!created) return null;
  const endsAt = new Date(created.getTime() + TRIAL_DAYS * DAY_MS);
  const daysLeft = Math.ceil((endsAt.getTime() - now) / DAY_MS);
  const day = Math.min(TRIAL_DAYS, Math.max(1, Math.floor((now - created.getTime()) / DAY_MS) + 1));
  return { day, daysLeft, endsAt };
}

function trialWindowOf(info: TrialInfo | null): TrialWindow | null {
  if (!info) return null;
  if (info.daysLeft <= 0) return "trial-expired";
  if (info.daysLeft <= TRIAL_ENDING_SOON_DAYS) return "trial-ending";
  return "trial-running";
}

function matchesTrialWindow(info: TrialInfo | null, window: TrialWindow): boolean {
  if (!info) return false;
  return trialWindowOf(info) === window;
}

type BillingCycle = "Monthly" | "Quarterly" | "HalfYearly" | "Annual";
type Currency = "INR" | "USD" | "AED" | "EUR";
type PaymentMethod = "Cashfree" | "Bank Transfer" | "Recorded by Feezo";
/** Per student = seats × rate. Flat cycle = fixed fee for the billing period. */
type PricingModel = "per_student" | "flat_cycle";

type BillingRule = {
  cycle: BillingCycle;
  pricingModel: PricingModel;
  /** Per-student rate, or flat fee for the billing cycle when pricingModel is flat_cycle. */
  ratePerStudent: number;
  currency: Currency;
  autoCharge: boolean;
  taxPercent: number;
  discountPercent: number;
  nextInvoice: string;
  paymentMethod: PaymentMethod;
  graceDays: number;
};

const CURRENCY_SYMBOL: Record<Currency, string> = {
  INR: currencySymbol("INR"),
  USD: currencySymbol("USD"),
  AED: currencySymbol("AED"),
  EUR: currencySymbol("EUR"),
};

const BILLING_CURRENCIES: Currency[] = ["INR", "USD", "AED", "EUR"];

const PRICING_MODEL_LABEL: Record<PricingModel, string> = {
  per_student: "Per student",
  flat_cycle: "Flat per cycle",
};

const BILLING_CYCLES: BillingCycle[] = ["Monthly", "Quarterly", "HalfYearly", "Annual"];

function billingCycleLabel(cycle: BillingCycle): string {
  if (cycle === "HalfYearly") return "Half yearly";
  return cycle;
}

function cycleUnitLabel(cycle: BillingCycle): string {
  if (cycle === "Quarterly") return "quarter";
  if (cycle === "HalfYearly") return "half year";
  if (cycle === "Annual") return "year";
  return "month";
}

function rateFieldLabel(rule: BillingRule, sym: string): string {
  if (rule.pricingModel === "flat_cycle") {
    return `Flat rate / ${cycleUnitLabel(rule.cycle)} (${sym})`;
  }
  return `Rate / student (${sym})`;
}

function billingGross(rule: BillingRule, students: number): number {
  if (rule.pricingModel === "flat_cycle") return Math.max(0, rule.ratePerStudent);
  return rule.ratePerStudent * Math.max(students, 1);
}

function normalizePaymentMethod(value: string | undefined): PaymentMethod {
  if (value === "Bank Transfer") return "Bank Transfer";
  if (value === "Manual Invoice" || value === "Recorded by Feezo") return "Recorded by Feezo";
  return "Cashfree";
}

function paymentMethodHint(method: PaymentMethod, currency: Currency): string {
  if (method === "Cashfree" && currency !== "INR") {
    return "Cashfree collects in INR. Use bank transfer for another currency.";
  }
  if (method === "Cashfree") {
    return "Issue the invoice, then the school pays it in Settings → Subscription. The receipt is written after Cashfree confirms the amount.";
  }
  if (method === "Bank Transfer") {
    return "Issue the invoice, then record the transfer when it arrives. There is no online checkout.";
  }
  return "Use this when the fee was already collected outside Cashfree. The receipt is written when you record the payment.";
}

function collectionSummary(rule: BillingRule): string {
  if (rule.paymentMethod === "Cashfree" && rule.currency === "INR") return "school pays via Cashfree";
  if (rule.paymentMethod === "Cashfree") return "Cashfree collects in INR";
  if (rule.paymentMethod === "Bank Transfer") return "bank transfer";
  return "recorded by Feezo";
}

function billingRateDescription(rule: BillingRule, sym: string): string {
  if (rule.pricingModel === "flat_cycle") {
    return `${sym}${rule.ratePerStudent}/${cycleUnitLabel(rule.cycle)} flat`;
  }
  return `${sym}${rule.ratePerStudent}/student`;
}

function defaultBilling(t: Tenant): BillingRule {
  const created = new Date(t.createdAt);
  const next = new Date(created);
  const monthsAhead = t.tier === "Enterprise" ? 12 : t.tier === "Premium" ? 3 : 1;
  next.setMonth(next.getMonth() + monthsAhead);
  return {
    cycle: t.tier === "Enterprise" ? "Annual" : t.tier === "Premium" ? "Quarterly" : "Monthly",
    pricingModel: "per_student",
    ratePerStudent: t.tier === "Enterprise" ? 299 : t.tier === "Premium" ? 199 : 99,
    currency: "INR",
    autoCharge: t.status === "Active",
    taxPercent: 18,
    discountPercent: t.tier === "Enterprise" ? 12 : 0,
    nextInvoice: next.toISOString().slice(0, 10),
    paymentMethod: "Cashfree",
    graceDays: 7,
  };
}

export function TenantsView({
  onImpersonate,
  initialTenantId,
  initialDetailTab,
}: {
  onImpersonate?: (tenant: Tenant) => void;
  initialTenantId?: string;
  initialDetailTab?: string;
} = {}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [activityMetric, setActivityMetric] = useState<ActivityMetric | "all">("all");
  const [activityWindow, setActivityWindow] = useState<ActivityWindow | "all">("all");
  const [open, setOpen] = useState(false);

  const filtersActive =
    query.trim() !== "" ||
    tier !== "all" ||
    status !== "all" ||
    activityMetric !== "all" ||
    activityWindow !== "all";

  const resetFilters = () => {
    setQuery("");
    setTier("all");
    setStatus("all");
    setActivityMetric("all");
    setActivityWindow("all");
  };
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [billingMap, setBillingMap] = useState<Record<string, BillingRule>>({});
  const [editTarget, setEditTarget] = useState<Tenant | null>(null);
  const [billingTarget, setBillingTarget] = useState<Tenant | null>(null);
  const [auditTarget, setAuditTarget] = useState<Tenant | null>(null);
  const [detailTarget, setDetailTarget] = useState<Tenant | null>(null);
  const [detailTab, setDetailTab] = useState(initialDetailTab || "overview");
  const [pendingDelete, setPendingDelete] = useState<Tenant | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteStep, setDeleteStep] = useState<"confirm" | "otp">("confirm");
  const [deleteOtp, setDeleteOtp] = useState("");
  const [otpSending, setOtpSending] = useState(false);
  const [otpEmailMasked, setOtpEmailMasked] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);

  const syncDetailSearch = (tenantId: string | null, tab?: string) => {
    void navigate({
      to: "/super-admin/tenants",
      search: tenantId
        ? {
            tenant: tenantId,
            tab:
              tab === "subscriptions" ||
              tab === "invoices" ||
              tab === "activity" ||
              tab === "access" ||
              tab === "audit"
                ? tab
                : "overview",
          }
        : {},
      replace: true,
    });
  };

  const openTenantDetail = (tenant: Tenant, tab = "overview") => {
    setDetailTab(tab);
    setDetailTarget(tenant);
    syncDetailSearch(tenant.id, tab);
  };

  const closeTenantDetail = () => {
    setDetailTarget(null);
    syncDetailSearch(null);
  };

  const loadTenants = useCallback(async () => {
    const isRefresh = reloadToken > 0;
    if (isRefresh) setRefreshing(true);
    else setListLoading(true);
    try {
      if (!getApiToken()) {
        throw new ApiError("Not authenticated to API — log in again", 401);
      }
      const list = await fetchSuperAdminTenants({
        bustCache: isRefresh ? reloadToken : undefined,
      });
      setTenants(list);
      setDetailTarget((prev) => {
        if (!prev) return prev;
        const match = list.find((t) => tenantIdsMatch(t.id, prev.id));
        return match ?? prev;
      });
    } catch (err) {
      if (!isRefresh) setTenants([]);
      const msg = err instanceof ApiError ? err.message : "Failed to load tenants";
      toast.error("Could not load tenants", {
        description: msg,
      });
    } finally {
      setListLoading(false);
      setRefreshing(false);
    }
  }, [reloadToken]);

  useEffect(() => {
    void loadTenants();
  }, [loadTenants]);

  // Open detail whenever ?tenant=… is present (Ctrl+K, deep links) — including when
  // already on /super-admin/tenants with the registry loaded.
  useEffect(() => {
    if (!initialTenantId || tenants.length === 0) return;
    const match = tenants.find(
      (t) => t.id === initialTenantId || tenantIdsMatch(t.id, initialTenantId),
    );
    if (!match) return;
    setDetailTarget((prev) => (prev && tenantIdsMatch(prev.id, match.id) ? prev : match));
    if (initialDetailTab) setDetailTab(initialDetailTab);
  }, [initialTenantId, initialDetailTab, tenants]);

  const trialById = useMemo(() => {
    const now = Date.now();
    return new Map(tenants.map((t) => [t.id, trialInfo(t, now)]));
  }, [tenants]);

  const trialCounts = useMemo(() => {
    const counts: Record<TrialWindow, number> = {
      "trial-running": 0,
      "trial-ending": 0,
      "trial-expired": 0,
    };
    for (const info of trialById.values()) {
      for (const w of Object.keys(counts) as TrialWindow[]) {
        if (matchesTrialWindow(info, w)) counts[w] += 1;
      }
    }
    return counts;
  }, [trialById]);

  const activityCounts = useMemo(() => {
    const now = Date.now();
    const metric: ActivityMetric =
      activityMetric === "all" ? "last-seen" : activityMetric;
    const counts: Record<ActivityWindow, number> = {
      online: 0,
      today: 0,
      "7d": 0,
      "30d": 0,
      never: 0,
    };
    for (const t of tenants) {
      for (const w of Object.keys(counts) as ActivityWindow[]) {
        if (w === "online" && metric !== "last-seen") continue;
        if (matchesActivityWindow(t, metric, w, now)) counts[w] += 1;
      }
    }
    return counts;
  }, [tenants, activityMetric]);

  const registryStats = useMemo(() => computeTenantPortfolioStats(tenants), [tenants]);

  const filtered = useMemo(() => {
    const now = Date.now();
    const list = tenants.filter((t) => {
      if (tier !== "all" && t.tier !== tier) return false;
      if (status.startsWith("trial-")) {
        if (!matchesTrialWindow(trialById.get(t.id) ?? null, status as TrialWindow)) return false;
      } else if (status !== "all" && t.status !== status) {
        return false;
      }
      if (
        query &&
        !tenantIdSearchText(t.id, t.name, t.subdomain).includes(query.trim().toLowerCase())
      )
        return false;
      if (activityMetric !== "all" && activityWindow !== "all") {
        if (!matchesActivityWindow(t, activityMetric, activityWindow, now)) return false;
      }
      return true;
    });
    if (status.startsWith("trial-")) {
      list.sort(
        (a, b) => (trialById.get(a.id)?.daysLeft ?? 0) - (trialById.get(b.id)?.daysLeft ?? 0),
      );
    } else if (activityMetric !== "all") {
      list.sort((a, b) => {
        if (activityMetric === "last-seen") {
          const ao = a.onlineNow ? 1 : 0;
          const bo = b.onlineNow ? 1 : 0;
          if (ao !== bo) return bo - ao;
        }
        const at = activityTimestamp(a, activityMetric) ?? 0;
        const bt = activityTimestamp(b, activityMetric) ?? 0;
        return bt - at;
      });
    }
    return list;
  }, [tenants, tier, status, query, trialById, activityMetric, activityWindow]);

  const updateTenant = (id: string, patch: Partial<Tenant>) => {
    setTenants((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };
  const upsertBilling = (id: string, rule: BillingRule) => {
    setBillingMap((prev) => ({ ...prev, [id]: rule }));
  };
  const getBilling = (t: Tenant): BillingRule => {
    const base = billingMap[t.id] ?? defaultBilling(t);
    return {
      ...base,
      pricingModel: base.pricingModel ?? "per_student",
      paymentMethod: normalizePaymentMethod(base.paymentMethod),
    };
  };

  const resetDeleteDialog = () => {
    setPendingDelete(null);
    setDeleteStep("confirm");
    setDeleteOtp("");
    setOtpEmailMasked("");
    setOtpError(null);
    setOtpSending(false);
    setDeleting(false);
  };

  const sendDeleteOtp = async () => {
    if (!pendingDelete || otpSending || deleting) return;
    const target = pendingDelete;
    setOtpSending(true);
    setOtpError(null);
    setDeleteOtp("");
    try {
      if (!getApiToken()) {
        throw new ApiError("Not authenticated to API — log in again", 401);
      }
      const result = await requestSuperAdminTenantDeleteOtp(target.id);
      setOtpEmailMasked(result.emailMasked);
      setDeleteStep("otp");
      toast.success("Verification code sent", {
        description: `Check ${result.emailMasked} — it may take a few seconds`,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not send code";
      setOtpError(msg);
      setDeleteStep("confirm");
      toast.error("Could not send verification code", { description: msg });
    } finally {
      setOtpSending(false);
    }
  };

  const confirmDeleteTenant = async () => {
    if (!pendingDelete || deleting) return;
    const code = deleteOtp.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(code)) {
      setOtpError("Enter the 6-digit code from your email");
      return;
    }
    const target = pendingDelete;
    setDeleting(true);
    setOtpError(null);
    try {
      if (!getApiToken()) {
        throw new ApiError("Not authenticated to API — log in again", 401);
      }
      await deleteSuperAdminTenant(target.id, code);
      setTenants((prev) => prev.filter((t) => t.id !== target.id));
      setBillingMap((prev) => {
        const next = { ...prev };
        delete next[target.id];
        return next;
      });
      toast.error(`${target.name} deleted`, {
        description: `${formatTenantPublicId(target.id)} · ${formatTenantHost(target.subdomain)} · all school data removed`,
      });
      resetDeleteDialog();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Delete failed";
      setOtpError(msg);
      toast.error("Could not delete tenant", { description: msg });
    } finally {
      setDeleting(false);
    }
  };

  if (listLoading && tenants.length === 0) {
    return <TenantsViewSkeleton />;
  }

  return (
    <div className="relative space-y-4 pb-20 sm:space-y-6 sm:pb-24 lg:pb-20">
      {/* Floating provision CTA — above mobile tab dock; bottom-right on desktop */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Provision new tenant"
        title="Provision new tenant"
        className={cn(
          "fixed z-40 inline-flex items-center justify-center gap-2 rounded-full bg-black text-white",
          "right-4 lg:right-6",
          mobileFabBottomClass,
          "lg:bottom-6",
          "h-14 w-14 shadow-[0_12px_36px_-12px_rgba(0,0,0,0.55)] ring-4 ring-white/90",
          "lg:w-auto lg:px-5",
          "transition-[transform,background-color] hover:bg-black/90 active:scale-95",
        )}
      >
        <Plus className="h-6 w-6 shrink-0" strokeWidth={2.25} />
        <span className="hidden text-[13px] font-semibold tracking-tight lg:inline">
          Provision tenant
        </span>
      </button>

      {/* Registry summary — denser platform pulse */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <OrganicCard tone="white" cornerSide="tr" padded className="!p-3.5 sm:!p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-black/40">
            Portfolio
          </div>
          <div className="mt-1 font-mono text-[22px] font-semibold tracking-tight text-black">
            {tenants.length}
          </div>
          <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-[#F4F4F5]">
            {[
              { n: registryStats.active, c: "#10B981" },
              { n: registryStats.trial, c: "#6366F1" },
              { n: registryStats.overdue, c: "#F59E0B" },
              { n: registryStats.suspended, c: "#EF4444" },
            ].map((s, i) => (
              <div
                key={i}
                className="h-full"
                style={{
                  width: `${tenants.length ? (s.n / tenants.length) * 100 : 0}%`,
                  backgroundColor: s.c,
                }}
              />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-[10.5px] text-black/50">
            <span className="text-emerald-700">{registryStats.active} active</span>
            <span className="text-indigo-600">{registryStats.trial} trial</span>
            {registryStats.overdue > 0 ? (
              <span className="text-amber-700">{registryStats.overdue} overdue</span>
            ) : null}
          </div>
        </OrganicCard>

        <OrganicCard tone="lime" cornerSide="bl" padded className="!p-3.5 sm:!p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-white/70">
            Est. MRR
          </div>
          <div className="mt-1 font-mono text-[20px] font-semibold tracking-tight text-white sm:text-[22px]">
            {formatMoney(registryStats.mrr, "INR")}
          </div>
          <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-white/20">
            {[
              { n: registryStats.basic, c: "rgba(255,255,255,0.35)" },
              { n: registryStats.premium, c: "rgba(255,255,255,0.7)" },
              { n: registryStats.enterprise, c: "#fff" },
            ].map((s, i) => (
              <div
                key={i}
                className="h-full"
                style={{
                  width: `${tenants.length ? (s.n / tenants.length) * 100 : 0}%`,
                  backgroundColor: s.c,
                }}
              />
            ))}
          </div>
          <div className="mt-2 text-[10.5px] text-white/75">
            {registryStats.basic}B · {registryStats.premium}P · {registryStats.enterprise}E
          </div>
        </OrganicCard>

        <OrganicCard tone="white" cornerSide="tr" padded className="!p-3.5 sm:!p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-black/40">
            Students / seats
          </div>
          <div className="mt-1 font-mono text-[22px] font-semibold tracking-tight text-black">
            {formatSeatUtilizationPct(registryStats.seatPct)}
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F4F4F5]">
            <div
              className="h-full rounded-full bg-[#0F766E]"
              style={{ width: `${Math.min(100, registryStats.seatPct)}%` }}
            />
          </div>
          <div className="mt-2 text-[10.5px] text-black/50">
            {registryStats.students.toLocaleString("en-IN")} /{" "}
            {registryStats.seats.toLocaleString("en-IN")} seats
          </div>
        </OrganicCard>

        <OrganicCard tone="black" cornerSide="bl" padded className="!p-3.5 sm:!p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
            Staff on platform
          </div>
          <div className="mt-1 font-mono text-[22px] font-semibold tracking-tight text-white">
            {registryStats.staff.toLocaleString("en-IN")}
          </div>
          <div className="mt-2 text-[10.5px] text-white/65">
            Across {tenants.length} school workspace{tenants.length === 1 ? "" : "s"}
          </div>
        </OrganicCard>
      </div>

      {/* Filters */}
      <OrganicCard
        tone="white"
        cornerSide="tr"
        className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:flex-wrap sm:items-center"
      >
        <div className="relative w-full min-w-0 flex-1 sm:min-w-[260px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-black/40" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by school, subdomain, or ID (TN-002029)…"
            className="h-11 rounded-full border-[#E5E5E5] bg-[#F4F4F5] pl-9 text-[13px] sm:h-10"
          />
        </div>
        <Select value={tier} onValueChange={setTier}>
          <SelectTrigger className="h-11 w-full rounded-lg border-[#E5E5E5] bg-[#F4F4F5] text-[12px] sm:h-10 sm:w-[170px]">
            <SelectValue placeholder="All packages" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All packages</SelectItem>
            <SelectItem value="Basic">Basic</SelectItem>
            <SelectItem value="Premium">Premium</SelectItem>
            <SelectItem value="Enterprise">Enterprise</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-11 w-full rounded-lg border-[#E5E5E5] bg-[#F4F4F5] text-[12px] sm:h-10 sm:w-[200px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="Active">Active</SelectItem>
            <SelectItem value="Trial">Trial (all)</SelectItem>
            {(Object.keys(TRIAL_WINDOW_LABEL) as TrialWindow[]).map((w) => (
              <SelectItem key={w} value={w}>
                {TRIAL_WINDOW_LABEL[w]} ({trialCounts[w]})
              </SelectItem>
            ))}
            <SelectItem value="Overdue">Overdue</SelectItem>
            <SelectItem value="Suspended">Suspended</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button
            type="button"
            variant="outline"
            disabled={refreshing || listLoading}
            onClick={() => setReloadToken((n) => n + 1)}
            className="h-11 flex-1 rounded-lg border-[#E5E5E5] bg-white px-3 text-[12px] font-semibold text-black hover:border-black/25 hover:bg-[#FAFAFA] sm:h-10 sm:flex-none"
            aria-label="Refresh tenants"
            title="Refresh"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            <span className="ml-1.5 hidden sm:inline">Refresh</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!filtersActive}
            onClick={resetFilters}
            className={cn(
              "h-11 flex-1 rounded-lg border-[#E5E5E5] px-3 text-[12px] font-semibold sm:h-10 sm:flex-none",
              filtersActive
                ? "bg-white text-black hover:border-black/25 hover:bg-[#FAFAFA]"
                : "bg-[#F4F4F5] text-black/35",
            )}
            aria-label="Reset filters"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5 sm:basis-full">
          <span className="mr-0.5 text-[11px] font-semibold uppercase tracking-wider text-black/40">
            {TRIAL_DAYS}-day trials
          </span>
          {(Object.keys(TRIAL_WINDOW_LABEL) as TrialWindow[]).map((w) => {
            const active = status === w;
            const label =
              w === "trial-running"
                ? "Running"
                : w === "trial-ending"
                  ? `Ending ≤ ${TRIAL_ENDING_SOON_DAYS} days`
                  : "Expired";
            return (
              <button
                key={w}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(active ? "all" : w)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors",
                  active
                    ? "border-[#4338CA] bg-[#4338CA] text-white"
                    : "border-[#E5E5E5] bg-white text-black/65 hover:border-[#6366F1]/50 hover:text-[#4338CA]",
                )}
              >
                {label}
                <span
                  className={cn(
                    "rounded-full px-1.5 font-mono text-[10.5px] tabular-nums",
                    active ? "bg-white/20" : "bg-[#EEF2FF] text-[#4338CA]",
                  )}
                >
                  {trialCounts[w]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex w-full flex-col gap-2 sm:basis-full">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-[11px] font-semibold uppercase tracking-wider text-black/40">
              Activity
            </span>
            {(Object.keys(ACTIVITY_METRIC_LABEL) as ActivityMetric[]).map((metric) => {
              const active = activityMetric === metric;
              return (
                <button
                  key={metric}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (active) {
                      setActivityMetric("all");
                      setActivityWindow("all");
                      return;
                    }
                    setActivityMetric(metric);
                    if (activityWindow === "online" && metric !== "last-seen") {
                      setActivityWindow("all");
                    }
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors",
                    active
                      ? "border-[#0F766E] bg-[#0F766E] text-white"
                      : "border-[#E5E5E5] bg-white text-black/65 hover:border-[#0F766E]/40 hover:text-[#0F766E]",
                  )}
                >
                  {ACTIVITY_METRIC_LABEL[metric]}
                </button>
              );
            })}
          </div>

          {activityMetric !== "all" ? (
            <div className="flex flex-wrap items-center gap-1.5 pl-0 sm:pl-[4.75rem]">
              {(Object.keys(ACTIVITY_WINDOW_LABEL) as ActivityWindow[])
                .filter((w) => w !== "online" || activityMetric === "last-seen")
                .map((w) => {
                  const active = activityWindow === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActivityWindow(active ? "all" : w)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors",
                        active
                          ? "border-[#0F766E] bg-[#CCFBF1] text-[#0F766E]"
                          : "border-[#E5E5E5] bg-white text-black/65 hover:border-[#0F766E]/40 hover:text-[#0F766E]",
                      )}
                    >
                      {ACTIVITY_WINDOW_LABEL[w]}
                      <span
                        className={cn(
                          "rounded-full px-1.5 font-mono text-[10.5px] tabular-nums",
                          active ? "bg-[#0F766E]/15 text-[#0F766E]" : "bg-[#F0FDFA] text-[#0F766E]",
                        )}
                      >
                        {activityCounts[w]}
                      </span>
                    </button>
                  );
                })}
            </div>
          ) : null}
        </div>
      </OrganicCard>

      {/* Cards */}
      <div
        className={cn(
          "grid grid-cols-1 gap-3 transition-opacity sm:gap-4 md:grid-cols-2 xl:grid-cols-3",
          refreshing && "opacity-60",
        )}
      >
        {filtered.map((t, i) => {
          const capacity = Math.max(t.capacity, 0);
          const pct =
            t.seatUtilizationPct ??
            (capacity > 0 ? Math.round((t.students / capacity) * 100) : 0);
          const sStyle = STATUS_STYLE[t.status];
          const tStyle = TIER_STYLE[t.tier];
          const cornerSide: CornerSide = i % 2 === 0 ? "tr" : "bl";
          const initials = tenantInitials(t.name);
          const trial = trialById.get(t.id) ?? null;
          const mrr = t.mrrContribution ?? 0;
          const staff = t.staffCount ?? 0;
          const branches = t.branchCount ?? 0;
          const ageDays = t.createdAt
            ? Math.max(
                0,
                Math.floor(
                  (Date.now() - Date.parse(t.createdAt.includes("T") ? t.createdAt : `${t.createdAt}T00:00:00`)) /
                    86_400_000,
                ),
              )
            : null;
          return (
            <OrganicCard
              key={t.id}
              tone="white"
              cornerSide={cornerSide}
              padded
              role="button"
              tabIndex={0}
              aria-label={`Open details for ${t.name}`}
              onClick={() => openTenantDetail(t)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openTenantDetail(t);
                }
              }}
              className="cursor-pointer space-y-3.5 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_1px_2px_rgba(0,0,0,0.05),0_28px_64px_-28px_rgba(15,23,42,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/40 focus-visible:ring-offset-2"
            >
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#115E59] text-[13px] font-bold tracking-wide text-white">
                  {initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-semibold leading-tight tracking-tight text-black">
                    {t.name}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-[#0F766E]">
                    {formatTenantHost(t.subdomain)}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      className="group/id inline-flex items-center gap-1 rounded-md border border-[#D1FAE5] bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[#0F766E] transition-colors hover:border-[#0F766E]/35 hover:bg-[#D1FAE5]"
                      title="Copy tenant ID"
                      aria-label={`Copy tenant ID ${formatTenantPublicId(t.id)}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        const id = formatTenantPublicId(t.id);
                        void navigator.clipboard.writeText(id).then(
                          () => toast.success("Tenant ID copied", { description: id }),
                          () => toast.error("Could not copy"),
                        );
                      }}
                    >
                      {formatTenantPublicId(t.id)}
                      <Copy className="h-2.5 w-2.5 opacity-55 transition-opacity group-hover/id:opacity-100" />
                    </button>
                    {ageDays !== null ? (
                      <span className="font-mono text-[11px] text-black/40">
                        {ageDays === 0 ? "today" : `${ageDays}d old`}
                      </span>
                    ) : null}
                  </div>
                  {t.adminEmail ? (
                    <div className="mt-0.5 truncate text-[11px] text-black/45">{t.adminEmail}</div>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider"
                  style={{ backgroundColor: tStyle.bg, color: tStyle.fg }}
                >
                  {t.tier}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider"
                  style={{ backgroundColor: sStyle.bg, color: sStyle.fg }}
                  title={STATUS_TOOLTIP[t.status]}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: sStyle.dot }}
                  />
                  {t.status}
                </span>
                {mrr > 0 ? (
                  <span className="rounded-full bg-[#ECFDF5] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#047857]">
                    {formatMoney(mrr, "INR")}/mo
                  </span>
                ) : (
                  <span className="rounded-full bg-[#F4F4F5] px-2.5 py-1 text-[10px] font-semibold text-black/45">
                    ₹0 MRR
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-[#EFEFEF] bg-[#FAFAFA] px-2.5 py-2">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-black/40">
                    Students
                  </div>
                  <div className="mt-0.5 font-mono text-[15px] font-semibold tabular-nums text-black">
                    {t.students.toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="rounded-xl border border-[#EFEFEF] bg-[#FAFAFA] px-2.5 py-2">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-black/40">
                    Staff
                  </div>
                  <div className="mt-0.5 font-mono text-[15px] font-semibold tabular-nums text-black">
                    {staff.toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="rounded-xl border border-[#EFEFEF] bg-[#FAFAFA] px-2.5 py-2">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-black/40">
                    Branches
                  </div>
                  <div className="mt-0.5 font-mono text-[15px] font-semibold tabular-nums text-black">
                    {branches.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] px-3 py-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-black/40">
                    Seat usage
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-black/70">{pct}%</span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between text-[12px] text-black/65">
                  <span>
                    <span className="font-semibold tabular-nums text-black">
                      {t.students.toLocaleString("en-IN")}
                    </span>{" "}
                    enrolled
                  </span>
                  <span className="tabular-nums text-black/45">
                    {capacity.toLocaleString("en-IN")} seats
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white ring-1 ring-black/5">
                  <div
                    className="h-full rounded-full bg-[#0F766E] transition-[width]"
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>
              </div>

              {trial ? <TrialStatusPanel trial={trial} /> : null}

              <div
                className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEFEF] pt-3"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-1">
                  <TenantAction
                    icon={Pencil}
                    label="Edit tenant"
                    onClick={() => setEditTarget(t)}
                  />
                  <TenantAction
                    icon={FileText}
                    label="View details"
                    onClick={() => openTenantDetail(t)}
                  />
                  <TenantAction
                    icon={ScrollText}
                    label="Audit logs"
                    onClick={() => setAuditTarget(t)}
                  />
                  <TenantAction
                    icon={Trash2}
                    label="Delete tenant"
                    onClick={() => setPendingDelete(t)}
                  />
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onImpersonate?.(t);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-3.5 py-1.5 text-[11.5px] font-semibold text-white shadow-[0_6px_18px_-10px_rgba(15,118,110,0.7)] transition-colors hover:bg-[#0D9488]"
                >
                  <KeyRound className="h-3 w-3" /> Impersonate
                </button>
              </div>
            </OrganicCard>
          );
        })}
        {filtered.length === 0 && (
          <OrganicCard tone="white" cornerSide="tr" padded className="md:col-span-2 xl:col-span-3">
            <div className="py-10 text-center text-[13px] text-black/55">
              No tenants match the current filters.
            </div>
          </OrganicCard>
        )}
      </div>

      <TenantFormDrawer
        open={open}
        onOpenChange={setOpen}
        onCreate={(t) => setTenants((prev) => [t, ...prev])}
      />

      <EditTenantDrawer
        tenant={editTarget}
        onClose={() => setEditTarget(null)}
        onSave={(updated) => {
          updateTenant(updated.id, updated);
          setEditTarget(null);
          setDetailTarget((prev) => (prev?.id === updated.id ? updated : prev));
        }}
      />

      <TenantDetailDrawer
        tenant={detailTarget}
        tab={detailTab}
        onTabChange={(next) => {
          setDetailTab(next);
          if (detailTarget) syncDetailSearch(detailTarget.id, next);
        }}
        billing={detailTarget ? getBilling(detailTarget) : null}
        onClose={closeTenantDetail}
        onEdit={() => {
          if (!detailTarget) return;
          setEditTarget(detailTarget);
        }}
        onBilling={() => {
          if (!detailTarget) return;
          setBillingTarget(detailTarget);
        }}
        onAudit={() => {
          if (!detailTarget) return;
          const target = detailTarget;
          closeTenantDetail();
          setAuditTarget(target);
        }}
        onImpersonate={() => {
          if (!detailTarget) return;
          onImpersonate?.(detailTarget);
        }}
        onTenantUpdated={(updated) => {
          updateTenant(updated.id, updated);
          setDetailTarget((prev) => (prev?.id === updated.id ? { ...prev, ...updated } : prev));
        }}
        onSaveBilling={(rule) => {
          if (!detailTarget) return;
          upsertBilling(detailTarget.id, rule);
          toast.success("Billing rules saved", {
            description: `${detailTarget.name} · ${billingCycleLabel(rule.cycle)} · ${PRICING_MODEL_LABEL[rule.pricingModel]} · ${billingRateDescription(rule, CURRENCY_SYMBOL[rule.currency])}`,
          });
        }}
      />

      <BillingRulesDrawer
        tenant={billingTarget}
        rule={billingTarget ? getBilling(billingTarget) : null}
        onClose={() => setBillingTarget(null)}
        onSave={(rule) => {
          if (!billingTarget) return;
          upsertBilling(billingTarget.id, rule);
          toast.success("Billing rules saved", {
            description: `${billingTarget.name} · ${billingCycleLabel(rule.cycle)} · ${PRICING_MODEL_LABEL[rule.pricingModel]} · ${billingRateDescription(rule, CURRENCY_SYMBOL[rule.currency])}`,
          });
          setBillingTarget(null);
        }}
      />

      <AuditLogsDrawer tenant={auditTarget} onClose={() => setAuditTarget(null)} />

      <Dialog
        open={Boolean(pendingDelete)}
        onOpenChange={(next) => {
          if (!next && !deleting && !otpSending) resetDeleteDialog();
        }}
      >
        <DialogContent
          className={cn(
            "max-w-[400px] gap-0 overflow-hidden rounded-[20px] border border-[#E8EAED] bg-white p-0",
            "shadow-[0_1px_2px_rgba(0,0,0,0.04),0_24px_60px_-32px_rgba(15,23,42,0.35)]",
          )}
        >
          <div className="px-7 pb-2 pt-7 sm:px-8 sm:pt-8">
            <DialogHeader className="space-y-0 text-left">
              <DialogTitle className="pr-8 text-[22px] font-semibold tracking-tight text-[#0B1220] sm:text-[24px]">
                {deleteStep === "otp" ? "Verify deletion" : "Delete tenant"}
              </DialogTitle>
              <DialogDescription className="mt-1.5 text-[13.5px] leading-relaxed text-black/50">
                {deleteStep === "confirm"
                  ? pendingDelete
                    ? `Permanently remove ${pendingDelete.name} (${pendingDelete.id})? Students, staff, finance, and settings for this school will be deleted. This cannot be undone.`
                    : "Permanently delete this tenant?"
                  : `Enter the 6-digit code sent to ${otpEmailMasked || "your super admin email"}. Deletion stays blocked until this code is verified.`}
              </DialogDescription>
            </DialogHeader>

            {deleteStep === "confirm" && pendingDelete ? (
              <div className="mt-5 rounded-xl border border-[#ECEEF1] bg-[#F8FAFB] px-3.5 py-3">
                <div className="truncate text-[13.5px] font-semibold text-[#0B1220]">
                  {pendingDelete.name}
                </div>
                <div className="mt-0.5 truncate font-mono text-[11.5px] text-black/45">
                  {formatTenantHost(pendingDelete.subdomain)} · {pendingDelete.id}
                </div>
              </div>
            ) : null}

            {deleteStep === "otp" ? (
              <div className="mt-5 space-y-1.5">
                <Label
                  htmlFor="tenant-delete-otp"
                  className="text-[12.5px] font-medium text-black/55"
                >
                  Verification code
                </Label>
                <Input
                  id="tenant-delete-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={deleteOtp}
                  disabled={deleting}
                  placeholder="••••••"
                  onChange={(e) => {
                    setDeleteOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                    if (otpError) setOtpError(null);
                  }}
                  className={cn(
                    "h-11 rounded-xl border-[#E5E7EB] bg-white text-center font-mono text-[16px] tracking-[0.35em]",
                    "placeholder:tracking-[0.35em] focus-visible:border-[#0F766E]/45 focus-visible:ring-[#0F766E]/20",
                    otpError ? "border-[#EF4444]/45" : "",
                  )}
                />
                {otpError ? <p className="text-[12px] text-[#DC2626]">{otpError}</p> : null}
                <button
                  type="button"
                  disabled={otpSending || deleting}
                  onClick={() => void sendDeleteOtp()}
                  className="pt-1 text-[13px] font-medium text-[#0F766E] hover:text-[#0D9488] disabled:opacity-50"
                >
                  {otpSending ? "Sending…" : "Resend code"}
                </button>
              </div>
            ) : otpError ? (
              <p className="mt-4 text-[12px] text-[#DC2626]">{otpError}</p>
            ) : null}
          </div>

          <DialogFooter className="mt-6 flex-col-reverse gap-2 border-t border-[#F0F1F3] px-7 py-5 sm:flex-row sm:justify-end sm:space-x-0 sm:px-8">
            <Button
              type="button"
              variant="outline"
              disabled={deleting || otpSending}
              onClick={resetDeleteDialog}
              className="h-11 w-full rounded-xl border-[#E5E7EB] bg-white text-[13.5px] font-semibold text-[#0B1220] hover:bg-[#F8FAFB] sm:w-auto sm:px-5"
            >
              Cancel
            </Button>
            {deleteStep === "confirm" ? (
              <Button
                type="button"
                disabled={otpSending || !pendingDelete}
                onClick={() => void sendDeleteOtp()}
                className="h-11 w-full rounded-xl bg-[#EF4444] text-[13.5px] font-semibold text-white hover:bg-[#DC2626] disabled:opacity-55 sm:w-auto sm:min-w-[11rem] sm:px-5"
              >
                {otpSending ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Sending code…
                  </>
                ) : (
                  "Email verification code"
                )}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={deleting || deleteOtp.replace(/\D/g, "").length !== 6}
                onClick={() => void confirmDeleteTenant()}
                className="h-11 w-full rounded-xl bg-[#EF4444] text-[13.5px] font-semibold text-white hover:bg-[#DC2626] disabled:opacity-55 sm:w-auto sm:min-w-[11rem] sm:px-5"
              >
                {deleting ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Deleting…
                  </>
                ) : (
                  "Verify & delete"
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TrialStatusPanel({ trial }: { trial: TrialInfo }) {
  const expired = trial.daysLeft <= 0;
  const endingSoon = !expired && trial.daysLeft <= TRIAL_ENDING_SOON_DAYS;
  const tone = expired
    ? { box: "border-[#FECACA] bg-[#FEF2F2]", text: "text-[#B91C1C]", bar: "bg-[#EF4444]" }
    : endingSoon
      ? { box: "border-[#FDE68A] bg-[#FFFBEB]", text: "text-[#B45309]", bar: "bg-[#F59E0B]" }
      : { box: "border-[#E0E7FF] bg-[#EEF2FF]/60", text: "text-[#4338CA]", bar: "bg-[#6366F1]" };
  const progress = expired ? 100 : Math.round((trial.day / TRIAL_DAYS) * 100);
  const endLabel = trial.endsAt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const agoDays = -trial.daysLeft;

  return (
    <div className={cn("rounded-2xl border px-3 py-2.5", tone.box)}>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-black/40">
          {TRIAL_DAYS}-day trial
        </span>
        <span className={cn("font-semibold tabular-nums", tone.text)}>
          {expired
            ? agoDays === 0
              ? "Expired today"
              : `Expired ${agoDays} ${agoDays === 1 ? "day" : "days"} ago`
            : `${trial.daysLeft} ${trial.daysLeft === 1 ? "day" : "days"} left`}
        </span>
      </div>
      <div className="mt-1.5 flex items-baseline justify-between text-[12px] text-black/65">
        <span>
          {expired ? (
            "Trial period over"
          ) : (
            <>
              Day <span className="font-semibold tabular-nums text-black">{trial.day}</span> of{" "}
              {TRIAL_DAYS}
            </>
          )}
        </span>
        <span className="tabular-nums text-black/45">
          {expired ? "Ended" : "Ends"} {endLabel}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white ring-1 ring-black/5">
        <div
          className={cn("h-full rounded-full transition-[width]", tone.bar)}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

function tenantInitials(name: string): string {
  const parts = name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0] ?? "")
    .join("")
    .replace(/[^A-Za-z0-9]/g, "");
  return (parts.slice(0, 2) || "SC").toUpperCase();
}

function TenantAction({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Pencil;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      title={label}
      className="grid h-8 w-8 place-items-center rounded-full bg-[#F4F4F5] text-black/60 transition-colors hover:bg-[#0F766E] hover:text-white"
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

function setupUsernameEmailError(value: string): string | null {
  const email = value.trim();
  if (!email) return "Setup username is required";
  if (!EMAIL_RE.test(email)) return "Enter a valid email address";
  return null;
}

function TenantFormDrawer({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreate: (t: Tenant) => void;
}) {
  const [legalName, setLegalName] = useState("");
  const [slug, setSlug] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminEmailError, setAdminEmailError] = useState<string | null>(null);
  const [setupPassword, setSetupPassword] = useState("school2026");
  const [contact, setContact] = useState("");
  const [contactError, setContactError] = useState<string | null>(null);
  const [gstin, setGstin] = useState("");
  const [gstinError, setGstinError] = useState<string | null>(null);
  /** String drafts so users can clear "0" / leading digits while typing. */
  const [students, setStudents] = useState("500");
  const [faculty, setFaculty] = useState("40");
  const [tier, setTier] = useState<Tier>("Premium");
  const [customDomain, setCustomDomain] = useState(false);
  const [apex, setApex] = useState("");
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setLegalName("");
    setSlug("");
    setAdminName("");
    setAdminEmail("");
    setAdminEmailError(null);
    setSetupPassword("school2026");
    setContact("");
    setContactError(null);
    setGstin("");
    setGstinError(null);
    setStudents("500");
    setFaculty("40");
    setTier("Premium");
    setCustomDomain(false);
    setApex("");
  };

  const submit = async () => {
    if (!legalName || !slug) {
      toast.error("Legal name and subdomain are required");
      return;
    }
    const adminEmailErr = setupUsernameEmailError(adminEmail);
    setAdminEmailError(adminEmailErr);
    if (adminEmailErr) {
      toast.error(
        adminEmailErr === "Enter a valid email address" ? "Invalid email" : adminEmailErr,
        adminEmailErr === "Enter a valid email address" ? { description: adminEmailErr } : undefined,
      );
      return;
    }
    if (!isPasswordLongEnough(setupPassword.trim())) {
      toast.error(setupPasswordTooShortMessage());
      return;
    }
    if (customDomain && !apex.trim()) {
      toast.error("Enter the custom root domain");
      return;
    }
    const seatLimit = Number.parseInt(students, 10);
    const facultyCap = Number.parseInt(faculty, 10);
    if (!Number.isFinite(seatLimit) || seatLimit < 1) {
      toast.error("Student seat limit must be at least 1");
      return;
    }
    if (faculty.trim() !== "" && (!Number.isFinite(facultyCap) || facultyCap < 0)) {
      toast.error("Faculty roster cap must be zero or a positive number");
      return;
    }
    const contactErr = phoneFieldError(contact, { label: "contact number" });
    setContactError(contactErr);
    if (contactErr) {
      toast.error("Invalid Contact String", { description: contactErr });
      return;
    }
    const gstinNormalized = normalizeGstin(gstin);
    const gstinErr = gstinFieldError(gstin);
    setGstinError(gstinErr);
    if (gstinErr) {
      toast.error("Invalid Tax ID / GSTIN", { description: gstinErr });
      return;
    }
    setBusy(true);
    try {
      const result = await provisionSuperAdminTenant({
        name: legalName,
        subdomain: slug,
        tier,
        capacity: seatLimit,
        adminName: adminName || "School Admin",
        adminEmail: adminEmail.trim(),
        password: setupPassword.trim(),
        contact: contact.trim() || undefined,
        gstin: gstinNormalized || undefined,
        staffCapacity: Number.isFinite(facultyCap) && facultyCap > 0 ? facultyCap : undefined,
        customDomain,
        apex: customDomain ? apex.trim() : undefined,
      });
      onCreate(result.tenant);
      const tenantId = formatTenantPublicId(result.tenant.id);
      const adminEmailOut = result.admin.email;
      const tempPassword = result.admin.temporaryPassword?.trim() ?? "";
      let passwordCopied = false;
      if (tempPassword) {
        try {
          await navigator.clipboard.writeText(tempPassword);
          passwordCopied = true;
        } catch {
          passwordCopied = false;
        }
      }
      toast.success("Tenant provisioned", {
        description: passwordCopied
          ? `${tenantId} · ${adminEmailOut} · password copied once (not shown)`
          : `${tenantId} · ${adminEmailOut} · use the setup password you entered`,
      });
      reset();
      onOpenChange(false);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Provision failed";
      toast.error("Could not provision tenant", { description: msg });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[520px]">
        <SheetHeader className="border-b border-[#E5E5E5] bg-[#F4F4F5] px-6 py-5">
          <SheetTitle className="text-[18px] font-semibold text-black">
            Provision New Tenant
          </SheetTitle>
          <SheetDescription className="text-[12px] text-black/55">
            Creates an isolated database routing key &amp; super-user.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 px-6 py-5">
          <Field label="Business Entity Legal Name">
            <Input
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              placeholder="e.g. Silver Hills Educational Trust"
            />
          </Field>

          <Field label="Subdomain Routing Slug">
            <div className="flex items-stretch overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white focus-within:ring-2 focus-within:ring-black/10">
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                placeholder="silverhills"
                className="flex-1 bg-transparent px-3 py-2 font-mono text-[13px] outline-none"
              />
              <span className="grid place-items-center bg-[#F4F4F5] px-3 font-mono text-[12px] text-black/55">
                .{BRAND.tenantHostSuffix}
              </span>
            </div>
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Administrator Full Name">
              <Input
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Anika Roy"
              />
            </Field>
            <Field label="Setup Username">
              <Input
                value={adminEmail}
                onChange={(e) => {
                  const next = e.target.value;
                  setAdminEmail(next);
                  setAdminEmailError((prev) =>
                    prev ? setupUsernameEmailError(next) : null,
                  );
                }}
                onBlur={() => setAdminEmailError(setupUsernameEmailError(adminEmail))}
                placeholder="admin@school.in"
                type="email"
                autoComplete="username"
                aria-invalid={Boolean(adminEmailError)}
                className={cn(
                  adminEmailError && "border-[#EF4444]/55 focus-visible:ring-[#EF4444]/20",
                )}
              />
              <p
                className={cn(
                  "mt-1 text-[11px] leading-snug",
                  adminEmailError ? "font-medium text-[#B91C1C]" : "text-black/45",
                )}
                role={adminEmailError ? "alert" : undefined}
              >
                {adminEmailError ?? "School admin login email"}
              </p>
            </Field>
          </div>

          <Field label="Setup Password">
            <PasswordInput
              value={setupPassword}
              onChange={setSetupPassword}
              placeholder="Initial school admin password"
            />
            <p className="mt-1 text-[11px] leading-snug text-black/45">{passwordHintLabel()}</p>
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Contact String">
              <PhoneInput
                value={contact}
                onChange={(phone) => {
                  setContact(phone);
                  setContactError((prev) =>
                    prev ? phoneFieldError(phone, { label: "contact number" }) : null,
                  );
                }}
                inputClassName={cn(
                  contactError && "border-[#EF4444]/55 focus-visible:ring-[#EF4444]/20",
                )}
                aria-label="School contact number"
              />
              <p
                className={cn(
                  "mt-1 text-[11px] leading-snug",
                  contactError ? "font-medium text-[#B91C1C]" : "text-black/45",
                )}
                role={contactError ? "alert" : undefined}
              >
                {contactError ?? "Optional · India numbers need 10 digits"}
              </p>
            </Field>
            <Field label="Tax ID / GSTIN">
              <Input
                value={gstin}
                onChange={(e) => {
                  const next = normalizeGstin(e.target.value);
                  setGstin(next);
                  // Live-check only when complete; length/format errors on blur/submit.
                  if (!next || next.length < 15) {
                    setGstinError(null);
                  } else {
                    setGstinError(gstinFieldError(next));
                  }
                }}
                onBlur={() => setGstinError(gstinFieldError(gstin))}
                placeholder="29ABCDE1234F1ZW"
                maxLength={15}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(gstinError)}
                className={cn(
                  "font-mono uppercase",
                  gstinError && "border-[#EF4444]/55 focus-visible:ring-[#EF4444]/20",
                )}
              />
              <p
                className={cn(
                  "mt-1 text-[11px] leading-snug",
                  gstinError ? "font-medium text-[#B91C1C]" : "text-black/45",
                )}
              >
                {gstinError ?? "Optional · Indian GSTIN, exactly 15 characters"}
              </p>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Student Seat Limit">
              <Input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={students}
                onChange={(e) => setStudents(e.target.value.replace(/\D/g, ""))}
                placeholder="e.g. 500"
                className="font-mono"
              />
            </Field>
            <Field label="Faculty Roster Cap">
              <Input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={faculty}
                onChange={(e) => setFaculty(e.target.value.replace(/\D/g, ""))}
                placeholder="e.g. 40"
                className="font-mono"
              />
            </Field>
          </div>

          <Field label="Subscription Tier">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(["Basic", "Premium", "Enterprise"] as Tier[]).map((tt) => {
                const sel = tier === tt;
                return (
                  <button
                    key={tt}
                    onClick={() => setTier(tt)}
                    className={`rounded-full border px-3 py-2 text-[12px] font-semibold transition ${
                      sel
                        ? "border-transparent bg-[#0F766E] text-white shadow-sm"
                        : "border-[#E5E5E5] bg-white text-black/65 hover:border-black/30"
                    }`}
                  >
                    {tt}
                  </button>
                );
              })}
            </div>
          </Field>

          <div className="rounded-2xl border border-[#E5E5E5] bg-[#F4F4F5] p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13px] font-semibold text-black">Custom Root Domain</div>
                <div className="text-[11px] text-black/55">
                  Route via tenant's own apex (e.g. accounts.school.edu)
                </div>
              </div>
              <Switch checked={customDomain} onCheckedChange={setCustomDomain} />
            </div>
            {customDomain && (
              <Input
                value={apex}
                onChange={(e) => setApex(e.target.value)}
                placeholder="accounts.emeraldacademy.edu"
                className="mt-3 font-mono"
              />
            )}
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#E5E5E5] bg-[#F4F4F5] px-6 py-4">
          <button
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-4 py-2 text-[12px] font-semibold text-black/75"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
          <button
            onClick={() => void submit()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2 text-[12px] font-semibold text-white shadow-sm hover:bg-black/85 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {busy ? "Provisioning…" : "Provision Tenant"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

const TENANT_DETAIL_TABS = [
  { id: "overview", label: "Overview", icon: Building2 },
  { id: "branches", label: "Branches", icon: GitBranch },
  { id: "students", label: "Students", icon: GraduationCap },
  { id: "staff", label: "Staff", icon: Users },
  { id: "payments", label: "Payments", icon: Receipt },
  { id: "billing", label: "Billing", icon: Wallet },
  { id: "settlement", label: "Settlement", icon: Landmark },
  { id: "subscriptions", label: "Subscriptions", icon: CalendarClock },
  { id: "activity", label: "Activity", icon: Activity },
  { id: "access", label: "Access", icon: Shield },
] as const;

/** Inline section picker — nested Sheet/Dialog portals sit under Dialog z-[80] and fail on mobile. */
function TenantDetailTabPicker({
  open,
  tab,
  onTabChange,
  onClose,
}: {
  open: boolean;
  tab: string;
  onTabChange: (tab: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="mobile-scrollbar-none mt-2 max-h-[min(52dvh,360px)] overflow-y-auto overscroll-contain rounded-2xl border border-[#E5E5E5] bg-white p-1.5 shadow-[0_12px_32px_-18px_rgba(15,23,42,0.35)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="listbox"
      aria-label="Tenant sections"
    >
      {TENANT_DETAIL_TABS.map((item) => {
        const Icon = item.icon;
        const active = tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="option"
            aria-selected={active}
            onClick={() => {
              onTabChange(item.id);
              onClose();
            }}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition active:scale-[0.99]",
              active
                ? "bg-[#0F766E] text-white shadow-sm"
                : "text-black/75 hover:bg-[#F4F4F5]",
            )}
          >
            <span
              className={cn(
                "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                active ? "bg-white/20 text-white" : "bg-[#F4F4F5] text-[#0F766E]",
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className="flex-1 text-[13.5px] font-semibold">{item.label}</span>
            {active ? <Check className="h-4 w-4 shrink-0 opacity-90" aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );
}

function formatSnapshotMoney(amount: number, currency?: string) {
  return formatMoney(amount, currency || "INR");
}

function WorkspaceSnapshotState({
  loading,
  error,
  children,
}: {
  loading: boolean;
  error: string | null;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E5E5E5] bg-white px-4 py-14 text-[13px] text-black/55">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading workspace data…
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded-2xl border border-[#FEE2E2] bg-[#FEF2F2] px-4 py-10 text-center text-[13px] text-[#B91C1C]">
        {error}
      </div>
    );
  }
  return <>{children}</>;
}

function TenantDetailDrawer({
  tenant,
  tab,
  onTabChange,
  billing,
  onClose,
  onEdit,
  onBilling,
  onAudit,
  onImpersonate,
  onSaveBilling,
  onTenantUpdated,
}: {
  tenant: Tenant | null;
  tab: string;
  onTabChange: (tab: string) => void;
  billing: BillingRule | null;
  onClose: () => void;
  onEdit: () => void;
  onBilling: () => void;
  onAudit: () => void;
  onImpersonate: () => void;
  onSaveBilling: (rule: BillingRule) => void;
  onTenantUpdated: (tenant: Tenant) => void;
}) {
  const [tabSheetOpen, setTabSheetOpen] = useState(false);
  const [billingDraft, setBillingDraft] = useState<BillingRule | null>(null);
  const [snapshot, setSnapshot] = useState<TenantWorkspaceSnapshot | null>(null);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenant || !billing) {
      setBillingDraft(null);
      return;
    }
    setBillingDraft(billing);
  }, [tenant, billing]);

  useEffect(() => {
    if (!tenant) {
      setSnapshot(null);
      setSnapshotError(null);
      setSnapshotLoading(false);
      return;
    }
    let cancelled = false;
    setSnapshotLoading(true);
    setSnapshotError(null);
    fetchSuperAdminTenantSnapshot(tenant.id)
      .then((data) => {
        if (!cancelled) setSnapshot(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setSnapshot(null);
          setSnapshotError(err instanceof ApiError ? err.message : "Failed to load workspace data");
        }
      })
      .finally(() => {
        if (!cancelled) setSnapshotLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tenant?.id]);

  useEffect(() => {
    setTabSheetOpen(false);
  }, [tenant?.id]);

  if (!tenant) return null;
  const draft = billingDraft ?? billing;
  if (!draft) return null;

  const pct = tenant.capacity > 0 ? Math.round((tenant.students / tenant.capacity) * 100) : 0;
  const tStyle = TIER_STYLE[tenant.tier];
  const sStyle = STATUS_STYLE[tenant.status];
  const sym = CURRENCY_SYMBOL[draft.currency];
  const grossPerCycle = billingGross(draft, tenant.students);
  const discount = grossPerCycle * (draft.discountPercent / 100);
  const tax = (grossPerCycle - discount) * (draft.taxPercent / 100);
  const total = grossPerCycle - discount + tax;
  const seats = Math.max(tenant.students, 1);

  const set = <K extends keyof BillingRule>(k: K, v: BillingRule[K]) =>
    setBillingDraft((prev) => {
      const base = prev ?? billing;
      return base ? { ...base, [k]: v } : prev;
    });

  const saveBilling = () => {
    if (draft.ratePerStudent <= 0) {
      toast.error(
        draft.pricingModel === "flat_cycle"
          ? "Flat rate must be greater than zero"
          : "Rate per student must be greater than zero",
      );
      return;
    }
    onSaveBilling(draft);
  };

  const activeTab = TENANT_DETAIL_TABS.find((item) => item.id === tab);
  const ActiveTabIcon = activeTab?.icon;

  return (
    <Dialog open={!!tenant} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        className={cn(
          "flex w-[calc(100%-1rem)] max-w-[960px] flex-col gap-0 overflow-hidden p-0",
          "max-h-[min(920px,calc(100dvh-1rem))] translate-x-[-50%] translate-y-[-50%]",
          "rounded-2xl border-[#E5E5E5] bg-white text-black shadow-[0_24px_80px_-28px_rgba(15,23,42,0.45)] sm:w-[calc(100%-2rem)] sm:rounded-3xl",
        )}
      >
        <DialogHeader className="shrink-0 space-y-1 border-b border-[#E5E5E5] bg-[#F4F4F5] px-4 py-4 pr-12 text-left sm:px-6 sm:py-5">
          <DialogTitle className="text-[18px] font-semibold tracking-tight text-black sm:text-[20px]">
            Tenant Details
          </DialogTitle>
          <DialogDescription className="text-[12px] text-black/55">
            {tenant.name} · {formatTenantPublicId(tenant.id)} · {formatTenantHost(tenant.subdomain)}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={onTabChange} className="flex min-h-0 flex-1 flex-col">
          <div className="relative z-10 shrink-0 border-b border-[#E5E5E5] bg-white px-3 py-3 md:hidden">
            <button
              type="button"
              onClick={() => setTabSheetOpen((open) => !open)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-[#F4F4F5] px-3.5 py-3 text-left transition active:scale-[0.99]"
              aria-haspopup="listbox"
              aria-expanded={tabSheetOpen}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                {ActiveTabIcon ? (
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#0F766E] shadow-sm">
                    <ActiveTabIcon className="h-4 w-4" />
                  </span>
                ) : null}
                <span className="min-w-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-black/45">
                    Section
                  </span>
                  <span className="block truncate text-[14px] font-semibold text-black">
                    {activeTab?.label ?? "Overview"}
                  </span>
                </span>
              </span>
              {tabSheetOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-black/45" aria-hidden />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-black/45" aria-hidden />
              )}
            </button>
            <TenantDetailTabPicker
              open={tabSheetOpen}
              tab={tab}
              onTabChange={onTabChange}
              onClose={() => setTabSheetOpen(false)}
            />
          </div>

          <div className="hidden shrink-0 border-b border-[#E5E5E5] bg-white px-3 pt-3 sm:px-6 md:block">
            <div className="mobile-scrollbar-none -mx-1 overflow-x-auto px-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <TabsList className="inline-flex h-auto min-w-max gap-1.5 rounded-none bg-transparent p-0">
                {TENANT_DETAIL_TABS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <TabsTrigger
                      key={item.id}
                      value={item.id}
                      className={cn(
                        "shrink-0 gap-1.5 rounded-xl border border-transparent px-3 py-2.5 text-[12px] text-black/55",
                        "data-[state=active]:border-[#E5E5E5] data-[state=active]:bg-[#F4F4F5] data-[state=active]:font-semibold data-[state=active]:text-black data-[state=active]:shadow-none",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="whitespace-nowrap">{item.label}</span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </div>
          </div>

          <div className="mobile-scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 [scrollbar-width:none] sm:px-6 sm:py-5 [&::-webkit-scrollbar]:hidden">
            <TabsContent value="overview" className="mt-0">
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-12 flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                    style={{ backgroundColor: tStyle.bg, color: tStyle.fg }}
                  >
                    {tenant.tier}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                    style={{ backgroundColor: sStyle.bg, color: sStyle.fg }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: sStyle.dot }}
                    />
                    {tenant.status}
                  </span>
                </div>

                <div className="col-span-12 sm:col-span-4">
                  <DetailStat
                    label="Tenant ID"
                    value={formatTenantPublicId(tenant.id)}
                    mono
                    copyable
                  />
                </div>
                <div className="col-span-12 sm:col-span-8">
                  <DetailStat label="UUID" value={tenant.uuid} mono />
                </div>
                <div className="col-span-12 sm:col-span-8">
                  <DetailStat
                    label="Routing host"
                    value={formatTenantHost(tenant.subdomain)}
                    mono
                  />
                </div>
                <div className="col-span-12 sm:col-span-4">
                  <DetailStat label="Created" value={tenant.createdAt || "—"} mono />
                </div>
                <div className="col-span-12 sm:col-span-8">
                  <DetailStat
                    label="Setup username"
                    value={tenant.adminEmail?.trim() || "Not set"}
                    mono
                  />
                </div>
                <div className="col-span-12 sm:col-span-4">
                  <DetailStat
                    label="Seat utilisation"
                    value={`${tenant.students.toLocaleString()} / ${tenant.capacity.toLocaleString()} · ${pct}%`}
                  />
                </div>
                <div className="col-span-12 sm:col-span-4">
                  <DetailStat
                    label="Contact"
                    value={tenant.contactPhone?.trim() || "—"}
                    mono={Boolean(tenant.contactPhone?.trim())}
                  />
                </div>
                <div className="col-span-12 sm:col-span-4">
                  <DetailStat
                    label="Tax ID / GSTIN"
                    value={tenant.gstin?.trim() || "—"}
                    mono={Boolean(tenant.gstin?.trim())}
                  />
                </div>
                <div className="col-span-12 sm:col-span-4">
                  <DetailStat
                    label="Faculty roster cap"
                    value={
                      tenant.staffCapacity && tenant.staffCapacity > 0
                        ? tenant.staffCapacity.toLocaleString()
                        : "—"
                    }
                  />
                </div>
                <div className="col-span-12">
                  <DetailStat
                    label="Custom root domain"
                    value={tenant.customDomain?.trim() || "Off"}
                    mono={Boolean(tenant.customDomain?.trim())}
                  />
                </div>

                <div className="col-span-12 rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-3">
                  <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-black/55">
                    <span>{tenant.students.toLocaleString()} enrolled</span>
                    <span>
                      {tenant.capacity.toLocaleString()} seats · {pct}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#F4F4F5]">
                    <div
                      className="h-full rounded-full bg-[#0F766E] transition-[width]"
                      style={{ width: `${Math.min(100, Math.max(pct, pct > 0 ? pct : 0))}%` }}
                    />
                  </div>
                </div>

                <div className="col-span-12">
                  <Button type="button" variant="outline" className="rounded-full" onClick={onEdit}>
                    <Pencil className="h-3.5 w-3.5" /> Edit meta
                  </Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="branches" className="mt-0">
              <WorkspaceSnapshotState loading={snapshotLoading} error={snapshotError}>
                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-12 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] text-black/55">
                      {snapshot?.totals.branches ?? 0} branch
                      {(snapshot?.totals.branches ?? 0) === 1 ? "" : "es"} in this workspace
                    </p>
                  </div>
                  <div className="col-span-12 divide-y divide-[#F0F0F0] rounded-2xl border border-[#E5E5E5] bg-white">
                    {(snapshot?.branches ?? []).length === 0 ? (
                      <div className="px-4 py-10 text-center text-[13px] text-black/45">
                        No branches found.
                      </div>
                    ) : (
                      snapshot?.branches.map((branch) => (
                        <div key={branch.id} className="grid grid-cols-12 gap-3 px-4 py-3">
                          <div className="col-span-12 sm:col-span-7">
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="text-[13px] font-semibold text-black">
                                {branch.name}
                              </div>
                              <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 font-mono text-[10px] text-black/55">
                                {branch.code || branch.id}
                              </span>
                              {branch.isMain ? (
                                <span className="rounded-full bg-[#CCFBF1] px-2 py-0.5 text-[10px] font-semibold text-black">
                                  Main
                                </span>
                              ) : null}
                              {!branch.isActive ? (
                                <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
                                  Inactive
                                </span>
                              ) : null}
                            </div>
                            {branch.address ? (
                              <div className="mt-1 text-[12px] text-black/55">{branch.address}</div>
                            ) : null}
                            <div className="mt-1 text-[12px] text-black/45">
                              {[branch.phone, branch.email].filter(Boolean).join(" · ") ||
                                "No contact on file"}
                            </div>
                          </div>
                          <div className="col-span-12 grid grid-cols-3 gap-2 sm:col-span-5">
                            <DetailStat label="Students" value={branch.students.toLocaleString()} />
                            <DetailStat label="Staff" value={branch.staff.toLocaleString()} />
                            <DetailStat label="Payments" value={branch.payments.toLocaleString()} />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </WorkspaceSnapshotState>
            </TabsContent>

            <TabsContent value="students" className="mt-0">
              <WorkspaceSnapshotState loading={snapshotLoading} error={snapshotError}>
                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-12">
                    <p className="text-[13px] text-black/55">
                      {snapshot?.totals.students.toLocaleString() ?? 0} enrolled
                      {(snapshot?.students.length ?? 0) > 0 &&
                      (snapshot?.totals.students ?? 0) > (snapshot?.students.length ?? 0)
                        ? ` · showing latest ${snapshot?.students.length}`
                        : ""}
                    </p>
                  </div>
                  <div className="col-span-12 divide-y divide-[#F0F0F0] rounded-2xl border border-[#E5E5E5] bg-white">
                    {(snapshot?.students ?? []).length === 0 ? (
                      <div className="px-4 py-10 text-center text-[13px] text-black/45">
                        No students found.
                      </div>
                    ) : (
                      snapshot?.students.map((student) => (
                        <div key={student.id} className="grid grid-cols-12 gap-2 px-4 py-3">
                          <div className="col-span-12 sm:col-span-5">
                            <div className="text-[13px] font-semibold text-black">
                              {student.name}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-black/45">
                              {student.id}
                            </div>
                          </div>
                          <div className="col-span-6 sm:col-span-2">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Class
                            </div>
                            <div className="text-[12px] text-black/70">
                              {student.className || "—"}
                            </div>
                          </div>
                          <div className="col-span-6 sm:col-span-2">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Branch
                            </div>
                            <div className="text-[12px] text-black/70">
                              {student.branchName || "—"}
                            </div>
                          </div>
                          <div className="col-span-6 sm:col-span-2">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Due
                            </div>
                            <div className="font-mono text-[12px] text-black/70">
                              {formatSnapshotMoney(student.due, snapshot?.currency)}
                            </div>
                          </div>
                          <div className="col-span-6 sm:col-span-1 sm:text-right">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Status
                            </div>
                            <div
                              className={cn(
                                "text-[12px] font-semibold",
                                student.active ? "text-[#0F766E]" : "text-[#B91C1C]",
                              )}
                            >
                              {student.active ? "Active" : "Inactive"}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </WorkspaceSnapshotState>
            </TabsContent>

            <TabsContent value="staff" className="mt-0">
              <WorkspaceSnapshotState loading={snapshotLoading} error={snapshotError}>
                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-12">
                    <p className="text-[13px] text-black/55">
                      {snapshot?.totals.staff.toLocaleString() ?? 0} staff member
                      {(snapshot?.totals.staff ?? 0) === 1 ? "" : "s"}
                      {(snapshot?.staff.length ?? 0) > 0 &&
                      (snapshot?.totals.staff ?? 0) > (snapshot?.staff.length ?? 0)
                        ? ` · showing latest ${snapshot?.staff.length}`
                        : ""}
                    </p>
                  </div>
                  <div className="col-span-12 divide-y divide-[#F0F0F0] rounded-2xl border border-[#E5E5E5] bg-white">
                    {(snapshot?.staff ?? []).length === 0 ? (
                      <div className="px-4 py-10 text-center text-[13px] text-black/45">
                        No staff found.
                      </div>
                    ) : (
                      snapshot?.staff.map((member) => (
                        <div key={member.id} className="grid grid-cols-12 gap-2 px-4 py-3">
                          <div className="col-span-12 sm:col-span-4">
                            <div className="text-[13px] font-semibold text-black">
                              {member.name}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-black/45">
                              {member.id}
                            </div>
                          </div>
                          <div className="col-span-6 sm:col-span-2">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Role
                            </div>
                            <div className="text-[12px] text-black/70">{member.role || "—"}</div>
                          </div>
                          <div className="col-span-6 sm:col-span-2">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Department
                            </div>
                            <div className="text-[12px] text-black/70">
                              {member.department || "—"}
                            </div>
                          </div>
                          <div className="col-span-6 sm:col-span-2">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Branch
                            </div>
                            <div className="text-[12px] text-black/70">
                              {member.branchName || "—"}
                            </div>
                          </div>
                          <div className="col-span-6 sm:col-span-2 sm:text-right">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Status
                            </div>
                            <div
                              className={cn(
                                "text-[12px] font-semibold",
                                member.active ? "text-[#0F766E]" : "text-[#B91C1C]",
                              )}
                            >
                              {member.active ? "Active" : "Inactive"}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </WorkspaceSnapshotState>
            </TabsContent>

            <TabsContent value="payments" className="mt-0">
              <WorkspaceSnapshotState loading={snapshotLoading} error={snapshotError}>
                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-12 sm:col-span-6">
                    <div className="rounded-2xl border border-[#E5E5E5] bg-[#F4F4F5] p-4">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-black/55">
                        Total payment volume
                      </div>
                      <div className="mt-2 font-mono text-[22px] font-semibold text-black">
                        {formatSnapshotMoney(
                          snapshot?.totals.paymentVolume ?? 0,
                          snapshot?.currency,
                        )}
                      </div>
                      <div className="mt-1 text-[12px] text-black/55">
                        {snapshot?.totals.payments.toLocaleString() ?? 0} payment
                        {(snapshot?.totals.payments ?? 0) === 1 ? "" : "s"} recorded
                      </div>
                    </div>
                  </div>
                  <div className="col-span-12 sm:col-span-6 flex items-center">
                    <p className="text-[13px] text-black/55">
                      {(snapshot?.payments.length ?? 0) > 0 &&
                      (snapshot?.totals.payments ?? 0) > (snapshot?.payments.length ?? 0)
                        ? `Showing latest ${snapshot?.payments.length} payments`
                        : "Recent payments across all branches"}
                    </p>
                  </div>
                  <div className="col-span-12 divide-y divide-[#F0F0F0] rounded-2xl border border-[#E5E5E5] bg-white">
                    {(snapshot?.payments ?? []).length === 0 ? (
                      <div className="px-4 py-10 text-center text-[13px] text-black/45">
                        No payments found.
                      </div>
                    ) : (
                      snapshot?.payments.map((payment) => (
                        <div key={payment.id} className="grid grid-cols-12 gap-2 px-4 py-3">
                          <div className="col-span-12 sm:col-span-4">
                            <div className="text-[13px] font-semibold text-black">
                              {payment.name}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-black/45">
                              {payment.id}
                            </div>
                          </div>
                          <div className="col-span-6 sm:col-span-2">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Category
                            </div>
                            <div className="text-[12px] text-black/70">{payment.cat || "—"}</div>
                          </div>
                          <div className="col-span-6 sm:col-span-2">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Mode
                            </div>
                            <div className="text-[12px] text-black/70">{payment.mode || "—"}</div>
                          </div>
                          <div className="col-span-6 sm:col-span-2">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Branch
                            </div>
                            <div className="text-[12px] text-black/70">
                              {payment.branchName || "—"}
                            </div>
                          </div>
                          <div className="col-span-6 sm:col-span-2 sm:text-right">
                            <div className="text-[10px] uppercase tracking-wider text-black/40">
                              Amount
                            </div>
                            <div className="font-mono text-[12px] font-semibold text-black">
                              {formatSnapshotMoney(payment.amount, snapshot?.currency)}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-black/45">
                              {payment.time}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </WorkspaceSnapshotState>
            </TabsContent>

            <TabsContent value="billing" className="mt-0">
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-12">
                  <Field label="Pricing">
                    <div className="grid grid-cols-12 gap-2">
                      {(
                        [
                          {
                            id: "per_student" as const,
                            title: "Per student",
                            hint: "Bill seats × rate each cycle",
                          },
                          {
                            id: "flat_cycle" as const,
                            title: "Flat per cycle",
                            hint: "Fixed fee for the billing period",
                          },
                        ] as const
                      ).map((opt) => {
                        const sel = draft.pricingModel === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => set("pricingModel", opt.id)}
                            className={cn(
                              "col-span-6 rounded-xl border px-3 py-2.5 text-left transition",
                              sel
                                ? "border-transparent bg-[#0F766E] text-white shadow-sm"
                                : "border-[#E5E5E5] bg-white text-black/65 hover:border-black/30",
                            )}
                          >
                            <div className="text-[12px] font-semibold">{opt.title}</div>
                            <div
                              className={cn(
                                "mt-0.5 text-[10.5px] leading-snug",
                                sel ? "text-white/80" : "text-black/45",
                              )}
                            >
                              {opt.hint}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                </div>

                <div className="col-span-12">
                  <Field label="Billing Cycle">
                    <div className="grid grid-cols-12 gap-2">
                      {BILLING_CYCLES.map((c) => {
                        const sel = draft.cycle === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => set("cycle", c)}
                            className={cn(
                              "col-span-6 rounded-xl border px-3 py-2.5 text-[12px] font-semibold transition sm:col-span-3",
                              sel
                                ? "border-transparent bg-[#0F766E] text-white shadow-sm"
                                : "border-[#E5E5E5] bg-white text-black/65 hover:border-black/30",
                            )}
                          >
                            {billingCycleLabel(c)}
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                </div>

                <div className="col-span-12 sm:col-span-6">
                  <Field label={rateFieldLabel(draft, sym)}>
                    <Input
                      type="number"
                      min={0}
                      value={draft.ratePerStudent}
                      onChange={(e) => set("ratePerStudent", Number(e.target.value) || 0)}
                      className="font-mono"
                    />
                  </Field>
                </div>
                <div className="col-span-12 sm:col-span-6">
                  <Field label="Currency">
                    <Select
                      value={draft.currency}
                      onValueChange={(v) => {
                        const currency = v as Currency;
                        set("currency", currency);
                        if (currency !== "INR" && draft.paymentMethod === "Cashfree") {
                          set("paymentMethod", "Bank Transfer");
                        }
                      }}
                    >
                      <SelectTrigger className="h-10 rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {BILLING_CURRENCIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c} · {CURRENCY_SYMBOL[c]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <div className="col-span-6 sm:col-span-3">
                  <Field label="Tax / GST %">
                    <Input
                      type="number"
                      min={0}
                      max={50}
                      value={draft.taxPercent}
                      onChange={(e) => set("taxPercent", Number(e.target.value) || 0)}
                      className="font-mono"
                    />
                  </Field>
                </div>
                <div className="col-span-6 sm:col-span-3">
                  <Field label="Discount %">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.discountPercent}
                      onChange={(e) => set("discountPercent", Number(e.target.value) || 0)}
                      className="font-mono"
                    />
                  </Field>
                </div>
                <div className="col-span-12 sm:col-span-6">
                  <Field label="Grace days">
                    <Input
                      type="number"
                      min={0}
                      max={90}
                      value={draft.graceDays}
                      onChange={(e) => set("graceDays", Number(e.target.value) || 0)}
                      className="font-mono"
                    />
                  </Field>
                </div>

                <div className="col-span-12 sm:col-span-6">
                  <Field label="Next Invoice Date">
                    <DatePicker
                      value={draft.nextInvoice}
                      onChange={(v) => set("nextInvoice", v)}
                      placeholder="Pick invoice date"
                      min={new Date().toISOString().slice(0, 10)}
                    />
                  </Field>
                </div>
                <div className="col-span-12 sm:col-span-6">
                  <Field label="How this school pays">
                    <Select
                      value={draft.paymentMethod}
                      onValueChange={(v) => set("paymentMethod", v as PaymentMethod)}
                    >
                      <SelectTrigger className="h-10 rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Cashfree">Cashfree · school pays online</SelectItem>
                        <SelectItem value="Bank Transfer">Bank transfer · record when it arrives</SelectItem>
                        <SelectItem value="Recorded by Feezo">Recorded by Feezo · no gateway</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="mt-1.5 text-[11px] leading-snug text-black/50">
                      {paymentMethodHint(draft.paymentMethod, draft.currency)}
                    </p>
                  </Field>
                </div>

                <div className="col-span-12 rounded-2xl border border-[#E5E5E5] bg-[#F4F4F5] p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-black/55">
                    Projected next invoice
                  </div>
                  <div className="mt-2 font-mono text-[22px] font-semibold text-black">
                    {formatMoney(Math.round(total), draft.currency)}
                  </div>
                  <div className="mt-1 text-[12px] text-black/55">
                    {PRICING_MODEL_LABEL[draft.pricingModel]} ·{" "}
                    {draft.pricingModel === "per_student"
                      ? `${seats.toLocaleString("en-IN")} × ${sym}${draft.ratePerStudent}`
                      : `${sym}${draft.ratePerStudent}/${cycleUnitLabel(draft.cycle)}`}{" "}
                    · {billingCycleLabel(draft.cycle)} · {collectionSummary(draft)}
                  </div>
                </div>

                <div className="col-span-12 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    className="rounded-full bg-black text-white hover:bg-black/85"
                    onClick={saveBilling}
                  >
                    <Save className="h-3.5 w-3.5" /> Save billing
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full"
                    onClick={onBilling}
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Full billing editor
                  </Button>
                </div>

                <div className="col-span-12 border-t border-[#EFEFEF] pt-3 dark:border-white/10">
                  <PlatformInvoicesPanel
                    mode="super_admin"
                    tenantId={tenant.id}
                    tenantName={tenant.name}
                    schoolHost={formatTenantHost(tenant.subdomain)}
                    issueDraft={{
                      billingCycle: draft.cycle,
                      pricingModel: draft.pricingModel,
                      currency: draft.currency,
                      studentsBilled: draft.pricingModel === "flat_cycle" ? 1 : seats,
                      ratePerStudent: draft.ratePerStudent,
                      discountPercent: draft.discountPercent,
                      taxPercent: draft.taxPercent,
                      paymentMethod: draft.paymentMethod,
                      periodLabel: `${billingCycleLabel(draft.cycle)} · ${PRICING_MODEL_LABEL[draft.pricingModel]} · ${draft.nextInvoice}`,
                      issueDate: new Date().toISOString().slice(0, 10),
                      dueDate: draft.nextInvoice || new Date().toISOString().slice(0, 10),
                    }}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="settlement" className="mt-0">
              {tab === "settlement" && (
                <TenantSettlementPanel tenantId={tenant.id} tenantName={tenant.name} />
              )}
            </TabsContent>

            <TabsContent value="subscriptions" className="mt-0">
              {tab === "subscriptions" && (
                <TenantSubscriptionsPanel
                  tenantId={tenant.id}
                  tenantName={tenant.name}
                  schoolHost={formatTenantHost(tenant.subdomain)}
                  currency={snapshot?.currency || billing?.currency}
                />
              )}
            </TabsContent>

            <TabsContent value="activity" className="mt-0">
              {tab === "activity" && (
                <TenantActivityPanel
                  tenantId={tenant.id}
                  tenantSlug={tenant.subdomain}
                  defaultDays={30}
                  onOpenFull={onAudit}
                />
              )}
            </TabsContent>

            <TabsContent value="access" className="mt-0">
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-12">
                  <TenantAccessControl tenant={tenant} onUpdated={onTenantUpdated} />
                </div>
                <div className="col-span-12">
                  <TenantPdfCreditControl tenant={tenant} onUpdated={onTenantUpdated} />
                </div>

                <div className="col-span-12 rounded-2xl border border-[#E5E5E5] bg-[#F4F4F5] p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-black/55">
                    School admin login
                  </div>
                  <div className="mt-2 break-all font-mono text-[14px] font-semibold text-black">
                    {tenant.adminEmail?.trim() || "No username on file"}
                  </div>
                  <p className="mt-2 text-[12px] leading-relaxed text-black/55">
                    Reset username or password from Edit Tenant Meta. Impersonation opens the school
                    workspace without sharing credentials.
                  </p>
                </div>

                <div className="col-span-6">
                  <DetailStat label="Lifecycle" value={tenant.status} />
                </div>
                <div className="col-span-6">
                  <DetailStat label="Package" value={tenant.tier} />
                </div>
                <div className="col-span-6">
                  <DetailStat
                    label="Tenant ID"
                    value={formatTenantPublicId(tenant.id)}
                    mono
                    copyable
                  />
                </div>
                <div className="col-span-6">
                  <DetailStat label="Provisioned" value={tenant.createdAt || "—"} mono />
                </div>

                <div className="col-span-12">
                  <Button type="button" variant="outline" className="rounded-full" onClick={onEdit}>
                    <Pencil className="h-3.5 w-3.5" /> Edit credentials
                  </Button>
                </div>
              </div>
            </TabsContent>
          </div>
        </Tabs>

        <div className="mt-auto grid shrink-0 grid-cols-12 items-center gap-3 border-t border-[#E5E5E5] bg-[#F4F4F5] px-3 py-3 sm:px-6 sm:py-4">
          <div className="col-span-5 sm:col-span-3">
            <Button
              type="button"
              variant="outline"
              className="w-full rounded-full"
              onClick={onClose}
            >
              <X className="h-3.5 w-3.5" /> Close
            </Button>
          </div>
          <div className="col-span-7 sm:col-span-9 sm:flex sm:justify-end">
            <Button
              type="button"
              className="w-full rounded-full bg-black text-white hover:bg-black/85 sm:w-auto"
              onClick={onImpersonate}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="truncate">Impersonate workspace</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DetailStat({
  label,
  value,
  mono,
  copyable,
}: {
  label: string;
  value: string;
  mono?: boolean;
  copyable?: boolean;
}) {
  return (
    <div className="h-full rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
          {label}
        </div>
        {copyable && value && value !== "—" ? (
          <button
            type="button"
            className="grid h-6 w-6 place-items-center rounded-md text-black/35 transition-colors hover:bg-black/[0.04] hover:text-[#0F766E]"
            aria-label={`Copy ${label}`}
            onClick={(e) => {
              e.stopPropagation();
              void navigator.clipboard.writeText(value).then(
                () => toast.success(`${label} copied`, { description: value }),
                () => toast.error("Could not copy"),
              );
            }}
          >
            <Copy className="h-3 w-3" />
          </button>
        ) : null}
      </div>
      <div
        className={cn(
          "mt-1 break-all text-[13px] font-medium text-black",
          mono && "font-mono text-[12px]",
          copyable && "tracking-wide text-[#0F766E]",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function EditTenantDrawer({
  tenant,
  onClose,
  onSave,
}: {
  tenant: Tenant | null;
  onClose: () => void;
  onSave: (tenant: Tenant) => void;
}) {
  const [name, setName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [tier, setTier] = useState<Tier>("Basic");
  const [status, setStatus] = useState<Status>("Active");
  const [capacity, setCapacity] = useState("");
  const [setupUsername, setSetupUsername] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!tenant) return;
    setName(tenant.name);
    setSubdomain(tenant.subdomain);
    setTier(tenant.tier);
    setStatus(tenant.status);
    setCapacity(String(tenant.capacity));
    setSetupUsername(tenant.adminEmail ?? "");
    setSetupPassword("");
  }, [tenant]);

  if (!tenant) return null;
  const currentUsername = (tenant.adminEmail ?? "").trim().toLowerCase();
  const usernameDirty = setupUsername.trim().toLowerCase() !== currentUsername;
  const passwordDirty = setupPassword.trim().length > 0;
  const capacityValue = Number.parseInt(capacity, 10);
  const dirty =
    name !== tenant.name ||
    subdomain !== tenant.subdomain ||
    tier !== tenant.tier ||
    status !== tenant.status ||
    capacity !== String(tenant.capacity) ||
    usernameDirty ||
    passwordDirty;

  const submit = async () => {
    if (!name.trim()) {
      toast.error("Legal name is required");
      return;
    }
    if (!/^[a-z0-9-]+$/.test(subdomain)) {
      toast.error("Subdomain must be lowercase letters, digits, or hyphens");
      return;
    }
    if (!Number.isFinite(capacityValue) || capacityValue < 1) {
      toast.error("Student seat capacity must be at least 1");
      return;
    }
    if (capacityValue < tenant.students) {
      toast.error("Capacity cannot drop below active enrolment", {
        description: `${tenant.students.toLocaleString()} students currently provisioned.`,
      });
      return;
    }
    if (usernameDirty) {
      const email = setupUsername.trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        toast.error("Setup username must be a valid email");
        return;
      }
    }
    if (passwordDirty && !isPasswordLongEnough(setupPassword.trim())) {
      toast.error(setupPasswordTooShortMessage());
      return;
    }
    setBusy(true);
    try {
      const updated = await updateSuperAdminTenant({
        id: tenant.id,
        name: name.trim(),
        subdomain: subdomain.trim(),
        tier,
        status,
        capacity: capacityValue,
        ...(usernameDirty ? { username: setupUsername.trim().toLowerCase() } : {}),
        ...(passwordDirty ? { password: setupPassword.trim() } : {}),
      });
      onSave(updated);
      setSetupUsername(updated.adminEmail ?? setupUsername.trim().toLowerCase());
      setSetupPassword("");
      const credBits = [
        usernameDirty ? "username updated" : null,
        passwordDirty ? "password reset" : null,
      ].filter(Boolean);
      toast.success("Tenant meta updated", {
        description: credBits.length
          ? `${updated.name} · ${credBits.join(" · ")}`
          : `${updated.name} · ${formatTenantHost(updated.subdomain)}`,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Update failed";
      toast.error("Could not update tenant", { description: msg });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={!!tenant} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        stacked
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[520px]"
      >
        <SheetHeader className="border-b border-[#E5E5E5] bg-[#F4F4F5] px-6 py-5">
          <SheetTitle className="text-[18px] font-semibold text-black">Edit Tenant Meta</SheetTitle>
          <SheetDescription className="text-[12px] text-black/55">
            {formatTenantPublicId(tenant.id)} · {tenant.uuid}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 px-6 py-5">
          <Field label="Business Entity Legal Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>

          <Field label="Subdomain Routing Slug">
            <div className="flex items-stretch overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white focus-within:ring-2 focus-within:ring-black/10">
              <input
                value={subdomain}
                onChange={(e) =>
                  setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                }
                className="flex-1 bg-transparent px-3 py-2 font-mono text-[13px] outline-none"
              />
              <span className="grid place-items-center bg-[#F4F4F5] px-3 font-mono text-[12px] text-black/55">
                .{BRAND.tenantHostSuffix}
              </span>
            </div>
          </Field>

          <Field label="Subscription Tier">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(["Basic", "Premium", "Enterprise"] as Tier[]).map((tt) => {
                const sel = tier === tt;
                return (
                  <button
                    key={tt}
                    type="button"
                    onClick={() => setTier(tt)}
                    className={`rounded-full border px-3 py-2 text-[12px] font-semibold transition ${
                      sel
                        ? "border-transparent bg-[#0F766E] text-white shadow-sm"
                        : "border-[#E5E5E5] bg-white text-black/65 hover:border-black/30"
                    }`}
                  >
                    {tt}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Lifecycle Status">
            <TooltipProvider delayDuration={200}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(["Active", "Trial", "Overdue", "Suspended"] as Status[]).map((ss) => {
                  const sel = status === ss;
                  return (
                    <Tooltip key={ss}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setStatus(ss)}
                          className={`rounded-full border px-2.5 py-2 text-[11.5px] font-semibold transition ${
                            sel
                              ? "border-transparent bg-black text-white shadow-sm"
                              : "border-[#E5E5E5] bg-white text-black/65 hover:border-black/30"
                          }`}
                        >
                          {ss}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        className="max-w-[240px] border border-[#E5E5E5] bg-white px-3 py-2 text-left text-[12px] leading-snug text-black shadow-md"
                      >
                        <div className="font-semibold text-black">{ss}</div>
                        <p className="mt-1 text-black/65">{STATUS_TOOLTIP[ss]}</p>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </TooltipProvider>
          </Field>

          <Field label={`Student Seat Capacity · current ${tenant.students.toLocaleString()}`}>
            <Input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))}
              placeholder={String(Math.max(tenant.students, 1))}
              className="font-mono"
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Setup Username">
              <Input
                type="email"
                autoComplete="username"
                value={setupUsername}
                onChange={(e) => setSetupUsername(e.target.value)}
                placeholder="admin@school.in"
              />
            </Field>
            <Field label="Setup Password">
              <PasswordInput
                value={setupPassword}
                onChange={setSetupPassword}
                placeholder="Leave blank to keep current"
              />
              <p className="mt-1 text-[11px] leading-snug text-black/45">
                {passwordHintLabel()} when setting a new password
              </p>
            </Field>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-[#E5E5E5] bg-[#F4F4F5] px-3 py-2.5 text-[11.5px] text-black/65">
            <Info className="h-3.5 w-3.5 shrink-0 text-black/45" />
            Updates write to the tenant&apos;s metadata store. The routing key is rebuilt
            automatically on subdomain change. Setup username is the school admin login email; leave
            password blank to keep the current one.
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#E5E5E5] bg-[#F4F4F5] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-4 py-2 text-[12px] font-semibold text-black/75"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!dirty || busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:bg-black/85 disabled:cursor-not-allowed disabled:bg-black/30"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {busy ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function BillingRulesDrawer({
  tenant,
  rule,
  onClose,
  onSave,
}: {
  tenant: Tenant | null;
  rule: BillingRule | null;
  onClose: () => void;
  onSave: (rule: BillingRule) => void;
}) {
  const [draft, setDraft] = useState<BillingRule | null>(null);

  useEffect(() => {
    if (rule) setDraft(rule);
  }, [rule]);

  if (!tenant || !draft) return null;

  const set = <K extends keyof BillingRule>(k: K, v: BillingRule[K]) =>
    setDraft((prev) => (prev ? { ...prev, [k]: v } : prev));

  const grossPerCycle = billingGross(draft, tenant.students);
  const discount = grossPerCycle * (draft.discountPercent / 100);
  const taxBase = grossPerCycle - discount;
  const tax = taxBase * (draft.taxPercent / 100);
  const total = taxBase + tax;
  const sym = CURRENCY_SYMBOL[draft.currency];
  const seats = Math.max(tenant.students, 1);

  const submit = () => {
    if (draft.ratePerStudent <= 0) {
      toast.error(
        draft.pricingModel === "flat_cycle"
          ? "Flat rate must be greater than zero"
          : "Rate per student must be greater than zero",
      );
      return;
    }
    if (draft.graceDays < 0 || draft.graceDays > 60) {
      toast.error("Grace period must be between 0 and 60 days");
      return;
    }
    onSave(draft);
  };

  return (
    <Sheet open={!!tenant} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        stacked
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[560px]"
      >
        <SheetHeader className="border-b border-[#E5E5E5] bg-[#F4F4F5] px-6 py-5">
          <SheetTitle className="text-[18px] font-semibold text-black">
            Alter Billing Rules
          </SheetTitle>
          <SheetDescription className="text-[12px] text-black/55">
            {tenant.name} · {tenant.tier} · {tenant.students.toLocaleString()} active seats
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 px-6 py-5">
          <Field label="Pricing">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  { id: "per_student" as const, title: "Per student", hint: "Seats × rate" },
                  { id: "flat_cycle" as const, title: "Flat per cycle", hint: "Fixed period fee" },
                ] as const
              ).map((opt) => {
                const sel = draft.pricingModel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => set("pricingModel", opt.id)}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-left transition",
                      sel
                        ? "border-transparent bg-[#0F766E] text-white shadow-sm"
                        : "border-[#E5E5E5] bg-white text-black/65 hover:border-black/30",
                    )}
                  >
                    <div className="text-[12px] font-semibold">{opt.title}</div>
                    <div
                      className={cn(
                        "mt-0.5 text-[10.5px]",
                        sel ? "text-white/80" : "text-black/45",
                      )}
                    >
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Billing Cycle">
            <div className="grid grid-cols-2 gap-2">
              {BILLING_CYCLES.map((c) => {
                const sel = draft.cycle === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set("cycle", c)}
                    className={`rounded-full border px-3 py-2 text-[12px] font-semibold transition ${
                      sel
                        ? "border-transparent bg-[#0F766E] text-white shadow-sm"
                        : "border-[#E5E5E5] bg-white text-black/65 hover:border-black/30"
                    }`}
                  >
                    {billingCycleLabel(c)}
                  </button>
                );
              })}
            </div>
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={rateFieldLabel(draft, sym)}>
              <Input
                type="number"
                min={0}
                value={draft.ratePerStudent}
                onChange={(e) => set("ratePerStudent", Number(e.target.value) || 0)}
                className="font-mono"
              />
            </Field>
            <Field label="Currency">
              <Select
                value={draft.currency}
                onValueChange={(v) => {
                  const currency = v as Currency;
                  set("currency", currency);
                  if (currency !== "INR" && draft.paymentMethod === "Cashfree") {
                    set("paymentMethod", "Bank Transfer");
                  }
                }}
              >
                <SelectTrigger className="h-10 rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BILLING_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c} · {CURRENCY_SYMBOL[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Tax / GST %">
              <Input
                type="number"
                min={0}
                max={50}
                value={draft.taxPercent}
                onChange={(e) => set("taxPercent", Number(e.target.value) || 0)}
                className="font-mono"
              />
            </Field>
            <Field label="Discount %">
              <Input
                type="number"
                min={0}
                max={100}
                value={draft.discountPercent}
                onChange={(e) => set("discountPercent", Number(e.target.value) || 0)}
                className="font-mono"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Next Invoice Date">
              <DatePicker
                value={draft.nextInvoice}
                onChange={(v) => set("nextInvoice", v)}
                placeholder="Pick invoice date"
                min={new Date().toISOString().slice(0, 10)}
              />
            </Field>
            <Field label="Grace Period (days)">
              <Input
                type="number"
                min={0}
                max={60}
                value={draft.graceDays}
                onChange={(e) => set("graceDays", Number(e.target.value) || 0)}
                className="font-mono"
              />
            </Field>
          </div>

          <Field label="How this school pays">
            <Select
              value={draft.paymentMethod}
              onValueChange={(v) => set("paymentMethod", v as PaymentMethod)}
            >
              <SelectTrigger className="h-10 rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Cashfree">Cashfree · school pays online</SelectItem>
                <SelectItem value="Bank Transfer">Bank transfer · record when it arrives</SelectItem>
                <SelectItem value="Recorded by Feezo">Recorded by Feezo · no gateway</SelectItem>
              </SelectContent>
            </Select>
            <p className="mt-1.5 text-[11px] leading-snug text-black/50">
              {paymentMethodHint(draft.paymentMethod, draft.currency)}
            </p>
          </Field>

          <div className="rounded-2xl border border-[#E5E5E5] bg-[#F4F4F5] p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-black/55">
              Projected next invoice
            </div>
            <div className="mt-3 space-y-1.5 text-[12px]">
              <SummaryRow
                label={
                  draft.pricingModel === "flat_cycle"
                    ? `Subtotal · flat / ${cycleUnitLabel(draft.cycle)}`
                    : `Subtotal · ${seats.toLocaleString()} × ${sym}${draft.ratePerStudent}`
                }
                value={formatMoney(grossPerCycle, draft.currency)}
              />
              <SummaryRow
                label={`Discount · ${draft.discountPercent}%`}
                value={`− ${formatMoney(Math.round(discount), draft.currency)}`}
              />
              <SummaryRow
                label={`Tax · ${draft.taxPercent}%`}
                value={`+ ${formatMoney(Math.round(tax), draft.currency)}`}
              />
              <div className="my-2 border-t border-black/10" />
              <SummaryRow
                label="Total billed"
                value={formatMoney(Math.round(total), draft.currency)}
                emphasised
              />
            </div>
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#E5E5E5] bg-[#F4F4F5] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-4 py-2 text-[12px] font-semibold text-black/75"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:bg-black/85"
          >
            <Save className="h-3.5 w-3.5" /> Save Billing Rules
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SummaryRow({
  label,
  value,
  emphasised,
}: {
  label: string;
  value: string;
  emphasised?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between ${emphasised ? "text-[14px] font-semibold text-black" : "text-black/65"}`}
    >
      <span>{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  );
}

function AuditLogsDrawer({ tenant, onClose }: { tenant: Tenant | null; onClose: () => void }) {
  if (!tenant) return null;

  return (
    <Sheet open={!!tenant} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(1100px,96vw)]">
        <SheetHeader className="border-b border-[#E5E5E5] bg-[#F4F4F5] px-6 py-5">
          <SheetTitle className="text-[18px] font-semibold text-black">
            Login &amp; usage audit
          </SheetTitle>
          <SheetDescription className="text-[12px] text-black/55">
            {tenant.name} · every sign-in, sign-out, session and support access
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto bg-[#FAFAFA] px-4 py-4 sm:px-6">
          <TenantActivityPanel
            tenantId={tenant.id}
            tenantSlug={tenant.subdomain}
            defaultDays={90}
            variant="full"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E5E5E5] bg-[#F4F4F5] px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-black/75"
          >
            <X className="h-3.5 w-3.5" /> Close
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function PasswordInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        autoComplete="new-password"
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, PASSWORD_MAX_LENGTH))}
        placeholder={placeholder}
        minLength={PASSWORD_MIN_LENGTH}
        maxLength={PASSWORD_MAX_LENGTH}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-black/45 transition-colors hover:bg-black/5 hover:text-black"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] font-semibold uppercase tracking-wider text-black/55">
        {label}
      </Label>
      {children}
    </div>
  );
}
