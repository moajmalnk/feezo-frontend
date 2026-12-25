import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Pencil,
  ClipboardList,
  Loader2,
  Camera,
  X,
  FileText,
  Paperclip,
  Upload,
  ExternalLink,
  Wallet,
  CalendarDays,
  Plus,
  Download,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MonthPicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProfileAvatar } from "@/components/ui/profile-avatar";
import { ImageCropDialog } from "@/components/ui/image-crop-dialog";
import type {
  Staff,
  StaffAttendanceMonth,
  StaffDocument,
  StaffDocumentAttachment,
  TenantUser,
} from "@/lib/tenant-store";
import { apiGetStaff, apiSetStaffShareToken, apiUpsertStaff } from "@/lib/api/records";
import { apiRequest, getApiToken } from "@/lib/api/client";
import {
  DEFAULT_STAFF_DOCUMENTS,
  normalizeTenantUser,
  useTenantStore,
  currentPayrollMonth,
  formatPayrollMonthLabel,
  staffPayableSalary,
  staffGrossSalary,
  upsertStaffAttendanceMonth,
  normalizeStaffAttendanceMonth,
  getStaffAttendanceForMonth,
  normalizeStaff,
  createStaffShareToken,
  staffCollectGaps,
  salaryHistoryPayrollMonth,
  salaryPaidAmountForMonth,
  isSalaryMonthSettled,
  type StaffSalaryHistoryEntry,
} from "@/lib/tenant-store";
import { weekdaysInMonth, workingDaysPlaceholder } from "@/lib/attendance-import";
import { isStaffSelfPreviewSession, useAuth } from "@/lib/auth";
import { STAFF_LOGIN_AS_PRESET } from "@/lib/permissions";
import { isEmbeddedWebView } from "@/lib/native-download";
import { ShareStaffCollectDialog } from "@/components/school/ShareStaffCollectDialog";
import {
  ProfileDetailTabs,
  ProfileTabPanel,
  STAFF_PROFILE_TABS,
  isStaffProfileTab,
  type ProfileDetailTabId,
  type StaffProfileTabId,
} from "@/components/school/ProfileDetailTabs";
import { formatEventDateTime, formatInAppZone } from "@/lib/dates";
import { cn, dayCountInputClass } from "@/lib/utils";
import { buildStaffPayrollStatement } from "@/lib/staff-payroll";
import { downloadStaffPayrollReportPdf, receiptBrandingFromSchool } from "@/lib/finance-export";
import {
  formatAmount,
  formatMoney,
  moneyColumnLabel,
  moneySymbol,
  useOrgCurrency,
} from "@/lib/money";
import {
  parseSalaryInput,
  staffSalaryOverflowMessage,
  validateStaffSalaryAmount,
} from "@/lib/staff-salary";
import { formatPhoneDisplay } from "@/lib/phone";
import {
  aadhaarValidationMessage,
  isValidAadhaar,
  normalizeAadhaar,
} from "@/lib/aadhaar";
import { isValidPan, normalizePan, panValidationMessage } from "@/lib/pan";

const CARD_FRAME =
  "rounded-xl border border-slate-100 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#171717] dark:text-zinc-100 dark:shadow-black/40";
const META_LABEL =
  "text-[11px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-400";
const EMPTY = <span className="font-normal text-black/40">—</span>;
const MAX_FILE_BYTES = 1_500_000;
const MAX_FILES_PER_DOC = 8;

function StaffPhotoAvatar({
  staff,
  onPhotoChange,
  size = "md",
}: {
  staff: Staff;
  onPhotoChange: (photoUrl: string | undefined) => void | Promise<void>;
  size?: "md" | "lg";
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const dim = size === "lg" ? "h-20 w-20 sm:h-24 sm:w-24" : "h-16 w-16";
  const text = size === "lg" ? "text-2xl sm:text-3xl" : "text-lg";
  const cam = size === "lg" ? "h-8 w-8" : "h-7 w-7";
  const camIcon = size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5";

  // Drop local blob preview once the store has a persisted server URL.
  useEffect(() => {
    if (
      localPreview &&
      staff.photoUrl &&
      !staff.photoUrl.startsWith("data:") &&
      staff.photoUrl !== localPreview
    ) {
      setLocalPreview(undefined);
    }
  }, [staff.photoUrl, localPreview]);

  const displayUrl = localPreview ?? staff.photoUrl;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose a JPG, PNG, or WebP image");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image must be 8 MB or smaller");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (dataUrl) setCropSrc(dataUrl);
    };
    reader.onerror = () => toast.error("Could not read the selected image");
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const applyCrop = (dataUrl: string) => {
    setCropSrc(null);
    setLocalPreview(dataUrl);
    setUploading(true);
    void Promise.resolve(onPhotoChange(dataUrl)).finally(() => setUploading(false));
  };

  return (
    <>
      <div className={cn("relative shrink-0", dim)}>
        <ProfileAvatar
          name={staff.name}
          photoUrl={displayUrl}
          alt=""
          busy={uploading}
          className={cn(dim, "rounded-2xl shadow-md ring-2 ring-white")}
          imgClassName="object-cover"
          initialsClassName={cn("bg-gradient-to-br from-slate-900 to-slate-700", text)}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          aria-label={`Change photo for ${staff.name}`}
          title="Change photo"
          className={cn(
            "absolute -bottom-1 -right-1 grid place-items-center rounded-full border-2 border-white bg-[#0F766E] text-white shadow-sm transition-colors hover:bg-slate-900 disabled:opacity-60",
            cam,
          )}
        >
          <Camera className={camIcon} />
        </button>
        {(displayUrl || staff.photoUrl) && !uploading && (
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            aria-label={`Remove photo for ${staff.name}`}
            title="Remove photo"
            className="absolute -left-1 -top-1 grid h-6 w-6 place-items-center rounded-full border border-[#E5E5E5] bg-white text-black/55 shadow-sm transition-colors hover:bg-[#FEE2E2] hover:text-[#EF4444]"
          >
            <X className="h-3 w-3" />
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={handleFile}
        />
      </div>

      <ImageCropDialog
        open={Boolean(cropSrc)}
        imageSrc={cropSrc}
        title="Change photo"
        description="Drag to reposition, zoom, then confirm the crop."
        aspect={1}
        outputSize={512}
        onOpenChange={(next) => {
          if (!next) setCropSrc(null);
        }}
        onConfirm={applyCrop}
        onRetake={() => fileInputRef.current?.click()}
      />

      <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <DialogContent className="max-w-sm rounded-xl border border-[#E5E5E5] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-[22px] font-semibold text-black">Remove photo</DialogTitle>
            <DialogDescription className="mt-1 text-[13px] leading-relaxed text-black/60 dark:text-zinc-400">
              Remove {staff.name}&apos;s profile photo? You can upload a new one anytime.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-5 flex-row justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmRemove(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              className="rounded-full bg-[#EF4444] text-white hover:bg-[#DC2626]"
              onClick={() => {
                setLocalPreview(undefined);
                void onPhotoChange(undefined);
                setConfirmRemove(false);
              }}
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function formatJoinedAt(iso: string) {
  return formatStatusDateTime(iso.includes("T") ? iso : `${iso}T09:30:00`);
}

function formatDob(iso?: string) {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatStatusDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return formatInAppZone(d, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function statusEventLabel(type: "joined" | "deactivated" | "reactivated") {
  if (type === "joined") return "Joined";
  if (type === "deactivated") return "Deactivated";
  return "Reactivated";
}

function totalSalarySizeClass(formatted: string) {
  if (formatted.length > 14) return "text-sm leading-tight";
  if (formatted.length > 10) return "text-base leading-tight";
  if (formatted.length > 7) return "text-lg leading-tight";
  return "text-2xl leading-tight";
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function isDocumentComplete(doc: StaffDocument) {
  if ((doc.attachments?.length ?? 0) > 0) return true;
  const num = doc.number.trim();
  if (!num) return false;
  if (doc.id === "doc-aadhaar") return isValidAadhaar(num);
  if (doc.id === "doc-pan") return isValidPan(num);
  return true;
}

export function StaffProfileDetail({ staff, onBack }: { staff: Staff; onBack: () => void }) {
  const navigate = useNavigate();
  const search = useSearch({ from: "/tenant/staff" });
  const { session } = useAuth();
  const { setStaff, schoolDetails, tenantUsers, setTenantUsers, activeBranchId } = useTenantStore();
  const schoolName = schoolDetails.name || session?.tenantName || "School";
  const [shareOpen, setShareOpen] = useState(false);
  const [shareToken, setShareToken] = useState(staff.shareToken ?? "");
  const [openingShare, setOpeningShare] = useState(false);
  const [loginAsBusy, setLoginAsBusy] = useState(false);
  const collectGaps = useMemo(() => staffCollectGaps(staff), [staff]);
  const linkedUser = useMemo(
    () => tenantUsers.find((u) => u.staffId === staff.id && u.active) ?? null,
    [tenantUsers, staff.id],
  );
  // Always show on staff profiles (including super-admin / school Preview sessions).
  const showLoginAs = !(linkedUser && session?.userId && linkedUser.id === session.userId);
  // Staff self / Login as preview — no school admin Collect / Pay / edit chrome.
  const isOwnStaffView =
    Boolean(session?.staffId) &&
    session?.staffId === staff.id &&
    (session?.role === "tenant_user" || isStaffSelfPreviewSession(session));
  const showAdminActions = !isOwnStaffView;

  /** Same handoff pattern as student/parent Login as. */
  const openImpersonateHref = (href: string, label: string, description?: string) => {
    setLoginAsBusy(true);
    const sameWindow = isEmbeddedWebView() || Boolean(session?.impersonated);
    const tab = sameWindow ? null : window.open("", "_blank");
    if (!sameWindow && !tab) {
      toast.message(label, { description: "Pop-ups blocked · continuing in this tab" });
      window.location.assign(href);
      return;
    }
    if (sameWindow || !tab) {
      toast.success(label, {
        description: description ?? "Opening preview in this tab",
      });
      window.location.assign(href);
      return;
    }
    tab.location.replace(href);
    try {
      tab.opener = null;
    } catch {
      // ignore
    }
    toast.success(label, {
      description: description ?? "New tab · your admin session stays here",
    });
    setLoginAsBusy(false);
  };

  useEffect(() => {
    setShareToken(staff.shareToken ?? "");
  }, [staff.id, staff.shareToken]);

  // Pull the latest staff row so Collect submissions replace an older local cache.
  useEffect(() => {
    if (!getApiToken()) return;
    let cancelled = false;
    void apiGetStaff(staff.id)
      .then((remote) => {
        if (cancelled) return;
        const merged = normalizeStaff({ ...staff, ...remote, id: staff.id });
        setStaff((prev) => prev.map((s) => (s.id === staff.id ? merged : s)));
        setShareToken(merged.shareToken ?? "");
      })
      .catch(() => {
        /* keep cached profile */
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only refetch on id change
  }, [staff.id, setStaff]);

  // Keep Settings → Users links fresh so Login as appears when this staff is linked.
  useEffect(() => {
    if (!getApiToken()) return;
    let cancelled = false;
    void apiRequest<unknown[]>("/api/settings/users.php")
      .then((list) => {
        if (cancelled || !Array.isArray(list)) return;
        const next = list
          .filter(
            (row): row is Partial<TenantUser> & Pick<TenantUser, "id" | "email"> =>
              Boolean(
                row &&
                  typeof row === "object" &&
                  typeof (row as { id?: unknown }).id === "string" &&
                  typeof (row as { email?: unknown }).email === "string",
              ),
          )
          .map((row) => normalizeTenantUser(row));
        setTenantUsers(next);
      })
      .catch(() => {
        /* keep cached users */
      });
    return () => {
      cancelled = true;
    };
  }, [staff.id, setTenantUsers]);

  const openStaffLoginAs = () => {
    const user =
      linkedUser ??
      tenantUsers.find((u) => u.staffId === staff.id) ??
      null;
    if (user) {
      if (!user.active) {
        toast.error("This workspace login is inactive", {
          description: "Activate it under Settings → Users, then try Login as again.",
        });
        return;
      }
      if (user.id === session?.userId) {
        toast.message("You are already signed in as this staff member");
        return;
      }
      const branches = (user.branchIds ?? []).filter(Boolean).join(",");
      const qs = new URLSearchParams({ user: user.id });
      if (branches) qs.set("branches", branches);
      if (session?.tenantId) qs.set("workspace", session.tenantId);
      if (session?.tenantName) qs.set("workspaceName", session.tenantName);
      openImpersonateHref(
        `/impersonate?${qs.toString()}`,
        `Opening workspace as ${user.displayName || staff.name}`,
      );
      return;
    }

    // No team user linked yet — open a staff preview with standard classroom modules.
    const qs = new URLSearchParams({
      perms: STAFF_LOGIN_AS_PRESET.join(","),
      name: staff.name,
      staff: staff.id,
      email: `staff-${staff.id.toLowerCase()}@preview.feezo.app`,
    });
    if (activeBranchId) qs.set("branches", activeBranchId);
    if (session?.tenantId) qs.set("workspace", session.tenantId);
    if (session?.tenantName) qs.set("workspaceName", session.tenantName);
    openImpersonateHref(
      `/impersonate?${qs.toString()}`,
      `Opening workspace as ${staff.name}`,
      "Standard staff modules · link a team user in Settings → Users for custom access",
    );
  };

  const syncStaff = async (updated: Staff) => {
    setStaff((prev) => prev.map((s) => (s.id === staff.id ? updated : s)));
    try {
      const saved = await apiUpsertStaff(updated);
      const merged = normalizeStaff({
        ...updated,
        ...saved,
        attendanceByMonth: Array.isArray(updated.attendanceByMonth)
          ? updated.attendanceByMonth
          : saved.attendanceByMonth,
      });
      setStaff((prev) => prev.map((s) => (s.id === staff.id || s.id === saved.id ? merged : s)));
      return merged;
    } catch (err) {
      setStaff((prev) => prev.map((s) => (s.id === staff.id ? staff : s)));
      toast.error("Could not save staff to server", {
        description: err instanceof Error ? err.message : "Save failed",
      });
      throw err;
    }
  };

  const activeTab: StaffProfileTabId = isStaffProfileTab(search.tab) ? search.tab : "profile";
  const setActiveTab = (tab: ProfileDetailTabId) => {
    if (!isStaffProfileTab(tab)) return;
    navigate({
      to: "/tenant/staff",
      search: {
        id: staff.id,
        ...(tab !== "profile" ? { tab } : {}),
      },
      replace: true,
    });
  };
  useEffect(() => {
    const needsNormalize =
      !staff.documents?.length ||
      !Array.isArray(staff.salaryHistory) ||
      !Array.isArray(staff.statusHistory) ||
      staff.documents.some((d) => !Array.isArray(d.attachments) || !Array.isArray(d.levels)) ||
      DEFAULT_STAFF_DOCUMENTS.some((def) => !staff.documents?.some((d) => d.id === def.id));
    if (!needsNormalize) return;
    setStaff((prev) =>
      prev.map((s) =>
        s.id === staff.id
          ? {
              ...s,
              salaryHistory: Array.isArray(s.salaryHistory) ? s.salaryHistory : [],
              statusHistory: Array.isArray(s.statusHistory)
                ? s.statusHistory
                : [
                    {
                      id: `EVT-${s.id}-joined`,
                      type: "joined" as const,
                      at: `${s.joinedAt.includes("T") ? s.joinedAt : `${s.joinedAt}T09:30:00.000Z`}`,
                      note: "Joined the school roster",
                    },
                  ],
              documents: DEFAULT_STAFF_DOCUMENTS.map((def) => {
                const existing = s.documents?.find((d) => d.id === def.id);
                const levels = existing?.levels?.length
                  ? existing.levels
                  : def.levels.map((l) => ({ ...l }));
                return {
                  ...def,
                  number: existing?.number ?? "",
                  levels,
                  attachments: (existing?.attachments ?? []).map((a) => ({
                    ...a,
                    levelId: a.levelId || (def.id === "doc-other" ? "files" : "front"),
                  })),
                };
              }),
            }
          : s,
      ),
    );
  }, [staff.documents, staff.salaryHistory, staff.statusHistory, staff.id, setStaff]);

  const documents = useMemo(() => {
    const byId = new Map(
      (staff.documents?.length ? staff.documents : DEFAULT_STAFF_DOCUMENTS).map((d) => [d.id, d]),
    );
    return DEFAULT_STAFF_DOCUMENTS.map((def) => {
      const existing = byId.get(def.id);
      const attachments = (existing?.attachments ?? []).map((a) => ({
        ...a,
        levelId: a.levelId || (def.id === "doc-other" ? "files" : "front"),
      }));
      const levels = (() => {
        const base = def.levels.map((l) => ({ ...l }));
        const levelIds = new Set(base.map((l) => l.id));
        const existingLevels = existing?.levels ?? [];
        for (const file of attachments) {
          if (levelIds.has(file.levelId)) continue;
          const known = existingLevels.find((l) => l.id === file.levelId);
          base.push(
            known ?? {
              id: file.levelId,
              label:
                file.levelId === "other"
                  ? "Other"
                  : file.levelId === "files"
                    ? "Files"
                    : file.levelId,
            },
          );
          levelIds.add(file.levelId);
        }
        return base;
      })();
      return {
        ...def,
        number: existing?.number ?? "",
        levels,
        attachments,
      };
    });
  }, [staff.documents]);

  const salaryHistory = useMemo(
    () =>
      [...(staff.salaryHistory ?? [])].sort((a, b) =>
        String(b.paidAt).localeCompare(String(a.paidAt)),
      ),
    [staff.salaryHistory],
  );

  const statusHistory = useMemo(
    () => [...(staff.statusHistory ?? [])].sort((a, b) => String(b.at).localeCompare(String(a.at))),
    [staff.statusHistory],
  );

  const payrollMonth = currentPayrollMonth();
  const payrollStatement = useMemo(
    () => buildStaffPayrollStatement(staff, payrollMonth),
    [staff, payrollMonth],
  );
  const attendancePay = useMemo(
    () => staffPayableSalary(staff, payrollMonth),
    [staff, payrollMonth],
  );
  const attendanceHistory = useMemo(() => {
    const rows = (staff.attendanceByMonth ?? [])
      .map((row) => normalizeStaffAttendanceMonth(row))
      .filter((row): row is NonNullable<ReturnType<typeof normalizeStaffAttendanceMonth>> => row !== null);
    return rows.sort((a, b) => b.month.localeCompare(a.month));
  }, [staff.attendanceByMonth]);
  const attendanceHistoryRows = useMemo(
    () =>
      attendanceHistory.map((row) => {
        const pay = staffPayableSalary(
          {
            basicSalary: staff.basicSalary,
            additionalAllowances: staff.additionalAllowances,
            attendanceByMonth: [row],
          },
          row.month,
        );
        return {
          row,
          pay,
          isCurrent: row.month === payrollMonth,
          monthPaid: salaryPaidAmountForMonth(salaryHistory, row.month),
          monthSettled: isSalaryMonthSettled(salaryHistory, row.month, pay.payable),
        };
      }),
    [attendanceHistory, staff.basicSalary, staff.additionalAllowances, payrollMonth, salaryHistory],
  );

  const lastSalaryPayment = salaryHistory[0] ?? null;

  const handleDownloadPayrollReport = async () => {
    try {
      await downloadStaffPayrollReportPdf({
        staff,
        schoolName,
        payrollMonth,
        payrollMonthLabel: formatPayrollMonthLabel(payrollMonth),
        statement: payrollStatement,
        branding: receiptBrandingFromSchool(schoolDetails),
      });
      toast.success("Payroll report downloaded", {
        description: "PDF ready to share with the employee",
      });
    } catch (err) {
      toast.error("Could not generate payroll report", {
        description: err instanceof Error ? err.message : "Download failed",
      });
    }
  };

  const monthlyPayrollLedger = payrollStatement.ledger;
  const currentMonthSettled = payrollStatement.currentMonthSettled;
  const currentMonthOutstanding = payrollStatement.currentMonthDue;

  const suggestedWorkingDaysForMonth = (month: string) => {
    const weekdays = weekdaysInMonth(month);
    return String(weekdays > 0 ? weekdays : 26);
  };

  const attendanceFormFromRow = (
    row: StaffAttendanceMonth | null | undefined,
    month: string,
  ) => ({
    month,
    daysPresent: row ? String(row.daysPresent) : "",
    workingDays: row ? String(row.workingDays) : suggestedWorkingDaysForMonth(month),
    paidLeaveDays: row ? String(row.paidLeaveDays || 0) : "",
    unpaidLeaveDays: row ? String(row.unpaidLeaveDays || 0) : "",
  });

  const [attendanceForm, setAttendanceForm] = useState(() =>
    attendanceFormFromRow(getStaffAttendanceForMonth(staff, payrollMonth), payrollMonth),
  );
  const [pendingDeleteMonth, setPendingDeleteMonth] = useState<string | null>(null);
  const skipAttendanceFormSyncRef = useRef(false);
  const recordAttendanceFormRef = useRef<HTMLFormElement>(null);

  const loadAttendanceForEdit = (rawRow: (typeof attendanceHistory)[number]) => {
    const normalized =
      normalizeStaffAttendanceMonth(rawRow) ?? getStaffAttendanceForMonth(staff, rawRow.month);
    if (!normalized) return;
    skipAttendanceFormSyncRef.current = true;
    setAttendanceForm(attendanceFormFromRow(normalized, normalized.month));
    queueMicrotask(() => {
      recordAttendanceFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      if (skipAttendanceFormSyncRef.current) {
        skipAttendanceFormSyncRef.current = false;
      }
    });
    toast.message(`Editing ${formatPayrollMonthLabel(normalized.month)}`, {
      description: "Update the fields above, then Save Month",
    });
  };

  useEffect(() => {
    if (skipAttendanceFormSyncRef.current) {
      skipAttendanceFormSyncRef.current = false;
      return;
    }
    const month = attendanceForm.month;
    const normalized = getStaffAttendanceForMonth(staff, month);
    setAttendanceForm((prev) => {
      const next = attendanceFormFromRow(normalized, month);
      if (
        prev.month === next.month &&
        prev.daysPresent === next.daysPresent &&
        prev.workingDays === next.workingDays &&
        prev.paidLeaveDays === next.paidLeaveDays &&
        prev.unpaidLeaveDays === next.unpaidLeaveDays
      ) {
        return prev;
      }
      return next;
    });
  }, [attendanceForm.month, staff.id, staff.attendanceByMonth]);

  const saveAttendanceMonth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!attendanceForm.daysPresent.trim()) {
      toast.error("Enter days present");
      return;
    }
    const workingRaw = attendanceForm.workingDays.trim();
    const working = workingRaw
      ? Number(workingRaw)
      : Number(suggestedWorkingDaysForMonth(attendanceForm.month));
    const present = Number(attendanceForm.daysPresent);
    if (!Number.isFinite(present) || present < 0) {
      toast.error("Enter a valid days present value");
      return;
    }
    if (!Number.isFinite(working) || working < 1) {
      toast.error("Enter working days (1–31)");
      return;
    }
    const paidLeave = Number(attendanceForm.paidLeaveDays || 0);
    const unpaidLeave = Number(attendanceForm.unpaidLeaveDays || 0);
    if (Number.isFinite(working) && working > 0 && present + paidLeave + unpaidLeave > working) {
      toast.error("Present + paid leave + unpaid leave cannot exceed working days");
      return;
    }
    const normalized = normalizeStaffAttendanceMonth({
      month: attendanceForm.month,
      daysPresent: present,
      workingDays: working,
      paidLeaveDays: paidLeave,
      unpaidLeaveDays: unpaidLeave,
    });
    if (!normalized) {
      toast.error("Enter a valid month and working days");
      return;
    }
    const updated: Staff = {
      ...staff,
      attendanceByMonth: upsertStaffAttendanceMonth(staff.attendanceByMonth, normalized),
    };
    void syncStaff(updated).then(() => {
      skipAttendanceFormSyncRef.current = true;
      setAttendanceForm(attendanceFormFromRow(normalized, normalized.month));
    });
    const payableDays = normalized.daysPresent + normalized.paidLeaveDays;
    toast.success(`Attendance saved · ${formatPayrollMonthLabel(normalized.month)}`, {
      description: `${payableDays}/${normalized.workingDays} payable days · payroll updates automatically`,
    });
  };

  const removeAttendanceMonth = async (month: string) => {
    const updated: Staff = {
      ...staff,
      attendanceByMonth: (staff.attendanceByMonth ?? []).filter((row) => row.month !== month),
    };
    try {
      await syncStaff(updated);
      setPendingDeleteMonth(null);
      toast.success(`Attendance removed · ${formatPayrollMonthLabel(month)}`);
    } catch {
      setPendingDeleteMonth(null);
    }
  };

  const documentsOnFile = useMemo(() => documents.filter(isDocumentComplete).length, [documents]);

  const totalAttachments = useMemo(
    () => documents.reduce((sum, doc) => sum + (doc.attachments?.length ?? 0), 0),
    [documents],
  );

  const updatePayroll = (patch: Partial<Pick<Staff, "basicSalary" | "additionalAllowances">>) => {
    syncStaff({ ...staff, ...patch });
  };

  const updateDocument = (docId: string, number: string) => {
    const updated: Staff = {
      ...staff,
      documents: (staff.documents ?? DEFAULT_STAFF_DOCUMENTS).map((d) =>
        d.id === docId ? { ...d, number } : d,
      ),
    };
    syncStaff(updated);
  };

  const updateDocumentAttachments = (docId: string, attachments: StaffDocumentAttachment[]) => {
    const updated: Staff = {
      ...staff,
      documents: (staff.documents ?? DEFAULT_STAFF_DOCUMENTS).map((d) =>
        d.id === docId ? { ...d, attachments } : d,
      ),
    };
    syncStaff(updated);
  };

  const addAttachments = async (docId: string, levelId: string, files: FileList | null) => {
    if (!files?.length) return;
    const doc = documents.find((d) => d.id === docId);
    if (!doc) return;

    const currentCount = doc.attachments?.length ?? 0;
    if (currentCount >= MAX_FILES_PER_DOC) {
      toast.error(`Maximum ${MAX_FILES_PER_DOC} files per document`);
      return;
    }

    const next: StaffDocumentAttachment[] = [...(doc.attachments ?? [])];
    let added = 0;

    for (const file of Array.from(files)) {
      if (next.length >= MAX_FILES_PER_DOC) break;
      if (file.size > MAX_FILE_BYTES) {
        toast.error(`${file.name} exceeds ${formatFileSize(MAX_FILE_BYTES)} limit`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        next.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          dataUrl,
          uploadedAt: new Date().toISOString(),
          levelId,
        });
        added += 1;
      } catch {
        toast.error(`Could not read ${file.name}`);
      }
    }

    if (added > 0) {
      updateDocumentAttachments(docId, next);
      toast.success(`${added} file${added === 1 ? "" : "s"} attached`);
    }
  };

  const removeAttachment = (docId: string, attachmentId: string) => {
    const doc = documents.find((d) => d.id === docId);
    if (!doc) return;
    updateDocumentAttachments(
      docId,
      doc.attachments.filter((a) => a.id !== attachmentId),
    );
    toast.success("Attachment removed");
  };

  const openEditPage = () => {
    navigate({ to: "/tenant/staff/edit", search: { id: staff.id } });
  };

  const updatePhoto = async (photoUrl: string | undefined) => {
    try {
      await syncStaff({ ...staff, photoUrl });
      toast.success(photoUrl ? `${staff.name}'s photo updated` : `${staff.name}'s photo removed`);
    } catch {
      // Error toast already shown by syncStaff
    }
  };

  const openShare = () => {
    if (openingShare) return;
    setOpeningShare(true);
    void (async () => {
      let token = (staff.shareToken ?? shareToken).trim();
      if (!token) token = createStaffShareToken();
      try {
        // Token-only write — a full upsert from a stale cache would wipe Collect fields.
        const saved = await apiSetStaffShareToken(staff.id, token);
        token = (saved.shareToken ?? token).trim();
        const merged = normalizeStaff({ ...staff, ...saved, id: staff.id, shareToken: token });
        setStaff((prev) => prev.map((s) => (s.id === staff.id ? merged : s)));
      } catch (err) {
        toast.error("Could not create the collection link", {
          description: err instanceof Error ? err.message : "Save failed",
        });
        return;
      }
      if (!token) {
        toast.error("Could not create the collection link");
        return;
      }
      setShareToken(token);
      setShareOpen(true);
    })().finally(() => setOpeningShare(false));
  };

  return (
    <div className="flex flex-col gap-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))] sm:gap-6 md:pb-0">
      <ShareStaffCollectDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        token={shareToken}
        staffName={staff.name}
        schoolName={schoolName}
        staffPhone={staff.phone}
        missing={collectGaps}
      />
      <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-[#171717] dark:shadow-black/40">
        <div className="h-1 bg-gradient-to-r from-[#0F766E] via-[#115E59] to-[#99F6E4]" />
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-6">
          <div className="flex min-w-0 flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
            <StaffPhotoAvatar staff={staff} onPhotoChange={updatePhoto} size="lg" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                {isOwnStaffView ? "My profile" : "Staff profile"}
              </p>
              <h1 className="mt-1 truncate text-[1.65rem] font-semibold tracking-tight text-slate-950 dark:text-zinc-50 sm:text-[1.85rem]">
                {staff.name}
              </h1>
              <p className="mt-1 text-[14px] font-medium text-slate-500">{staff.role}</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600">
                  {staff.id}
                </span>
                <span className="inline-flex rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-medium text-[#0F766E]">
                  {staff.dept}
                </span>
              </div>
            </div>
          </div>

          {showAdminActions ? (
            <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 sm:justify-end">
              <button
                type="button"
                onClick={openShare}
                disabled={openingShare}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700 shadow-sm transition-colors hover:border-[#99F6E4] hover:bg-[#F0FDFA] hover:text-[#0F766E] disabled:opacity-60"
              >
                {openingShare ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ClipboardList className="h-4 w-4" />
                )}
                Collect
              </button>
              <button
                type="button"
                onClick={openStaffLoginAs}
                disabled={loginAsBusy || !showLoginAs}
                aria-label={`Login as ${staff.name}`}
                title={
                  !showLoginAs
                    ? "You are already signed in as this staff member"
                    : "Open the workspace as this staff member in a new tab"
                }
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-4 text-[13px] font-semibold text-[#0F766E] shadow-sm transition-colors hover:border-[#5EEAD4] hover:bg-[#CCFBF1] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loginAsBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                Login as
              </button>
              <button
                type="button"
                onClick={openEditPage}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#0F766E] px-4 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#0D9488]"
              >
                <Pencil className="h-4 w-4" />
                Edit Profile
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <ProfileDetailTabs tabs={STAFF_PROFILE_TABS} value={activeTab} onValueChange={setActiveTab}>
        <ProfileTabPanel value="profile">
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
            <section className={CARD_FRAME}>
              <h2 className="text-base font-semibold text-black">Personal Information</h2>
              <p className="mt-1 text-[12.5px] text-black/50">
                Contact and identity details for {staff.name}.
              </p>
              <div className="mt-5 space-y-5">
                <MetaRow label="Employee ID" mono>
                  {staff.id}
                </MetaRow>

                <MetaRow label="Gender">
                  {staff.gender === "F" ? "Female" : staff.gender === "M" ? "Male" : EMPTY}
                </MetaRow>

                <MetaRow label="Date of birth">
                  {formatDob(staff.dob) || EMPTY}
                </MetaRow>

                <MetaRow label="Blood group">
                  {staff.bloodGroup || EMPTY}
                </MetaRow>

                <MetaRow label="Phone" mono>
                  {staff.phone ? formatPhoneDisplay(staff.phone) : EMPTY}
                </MetaRow>

                <MetaRow label="Alternative number" mono>
                  {staff.altPhone ? formatPhoneDisplay(staff.altPhone) : EMPTY}
                </MetaRow>

                <MetaRow label="Email">
                  {staff.email || EMPTY}
                </MetaRow>

                <MetaRow label="Address">
                  {staff.address || EMPTY}
                </MetaRow>

                <MetaRow label="Emergency contact">
                  {staff.emergencyName
                    ? `${staff.emergencyName}${staff.emergencyRelation ? ` · ${staff.emergencyRelation}` : ""}`
                    : EMPTY}
                </MetaRow>

                <MetaRow label="Emergency number" mono>
                  {staff.guardianPhone ? formatPhoneDisplay(staff.guardianPhone) : EMPTY}
                </MetaRow>
              </div>
            </section>

            <section className={CARD_FRAME}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-black">Account History</h2>
                  <p className="mt-1 text-[12.5px] text-black/50">
                    Joined, deactivated, and reactivated events.
                  </p>
                </div>
                <span className="inline-flex w-fit rounded-full bg-slate-50 px-3 py-1.5 font-mono text-[11px] font-semibold text-black/60 dark:bg-white/10 dark:text-zinc-400">
                  {statusHistory.length} event{statusHistory.length === 1 ? "" : "s"}
                </span>
              </div>

              {statusHistory.length === 0 ? (
                <div className="mt-5 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-[13px] text-black/50 dark:border-white/15 dark:bg-zinc-900/60 dark:text-zinc-400">
                  No account events recorded yet.
                </div>
              ) : (
                <ol className="mt-5 space-y-3">
                  {statusHistory.map((event) => {
                    const tone =
                      event.type === "joined"
                        ? "bg-[#CCFBF1] text-[#0F766E] dark:bg-[#0F766E]/30 dark:text-[#5EEAD4]"
                        : event.type === "deactivated"
                          ? "bg-[#FEE2E2] text-[#B91C1C] dark:bg-rose-950/50 dark:text-rose-300"
                          : "bg-[#D1F2E1] text-[#047857] dark:bg-emerald-950/45 dark:text-emerald-300";
                    return (
                      <li
                        key={event.id}
                        className="flex flex-col gap-2 rounded-lg border border-slate-100 bg-slate-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-zinc-900/70"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                                tone,
                              )}
                            >
                              {statusEventLabel(event.type)}
                            </span>
                            <span className="font-mono text-[12px] font-medium text-black dark:text-zinc-200">
                              {formatStatusDateTime(event.at)}
                            </span>
                          </div>
                          {event.note && (
                            <p className="mt-1 text-[12px] text-black/55 dark:text-zinc-400">
                              {event.note}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>
        </ProfileTabPanel>

        <ProfileTabPanel value="professional">
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
            <section className={CARD_FRAME}>
              <h2 className="text-base font-semibold text-black">Employment</h2>
              <p className="mt-1 text-[12.5px] text-black/50">
                Role, department, and joining details.
              </p>
              <div className="mt-5 space-y-5">
                <MetaRow label="Role">{staff.role}</MetaRow>
                <MetaRow label="Department" mono>
                  {staff.dept}
                </MetaRow>
                <MetaRow label="Date of Joining">
                  <span className="font-mono text-[13px]">{formatJoinedAt(staff.joinedAt)}</span>
                </MetaRow>
              </div>
            </section>

            <PayrollStructureCard staff={staff} onSave={updatePayroll} />
          </div>
        </ProfileTabPanel>

        <ProfileTabPanel value="attendance">
          <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-12">
            <section className={cn(CARD_FRAME, "xl:col-span-4")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-black dark:text-zinc-100">
                    This Month
                  </h2>
                  <p className="mt-1 text-[12.5px] text-black/50 dark:text-zinc-400">
                    {formatPayrollMonthLabel(payrollMonth)} · used for salary payable
                  </p>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#CCFBF1] text-[#0F766E] dark:bg-teal-950/70 dark:text-[#5EEAD4]">
                  <CalendarDays className="h-5 w-5" />
                </div>
              </div>

              {attendancePay.attendance ? (
                <div className="mt-5 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-[#EFEFEF] bg-[#FAFAFA] px-3.5 py-3 dark:border-white/10 dark:bg-zinc-900">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-500">
                        Present
                      </div>
                      <div className="mt-1 font-mono text-[22px] font-bold text-black dark:text-zinc-100">
                        {attendancePay.attendance.daysPresent}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#EFEFEF] bg-[#FAFAFA] px-3.5 py-3 dark:border-white/10 dark:bg-zinc-900">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-500">
                        Working
                      </div>
                      <div className="mt-1 font-mono text-[22px] font-bold text-black dark:text-zinc-100">
                        {attendancePay.attendance.workingDays}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#EFEFEF] bg-[#FAFAFA] px-3.5 py-3 dark:border-white/10 dark:bg-zinc-900">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-500">
                        Paid leave
                      </div>
                      <div className="mt-1 font-mono text-[22px] font-bold text-black dark:text-zinc-100">
                        {attendancePay.attendance.paidLeaveDays || 0}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#EFEFEF] bg-[#FAFAFA] px-3.5 py-3 dark:border-white/10 dark:bg-zinc-900">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-500">
                        Unpaid leave
                      </div>
                      <div className="mt-1 font-mono text-[22px] font-bold text-black dark:text-zinc-100">
                        {attendancePay.attendance.unpaidLeaveDays || 0}
                      </div>
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#D1FAE5] bg-[#F0FDFA] px-3.5 py-3 dark:border-teal-800/70 dark:bg-teal-950/45">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                      Payable Salary
                    </div>
                    <div className="mt-1 font-mono text-[20px] font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                      {formatMoney(attendancePay.payable)}
                    </div>
                    <p className="mt-1 text-[11px] text-black/50 dark:text-zinc-400">
                      Gross {formatMoney(staffGrossSalary(staff))} × {attendancePay.payableDays}/
                      {attendancePay.attendance.workingDays} payable days (
                      {Math.round(attendancePay.ratio * 100)}%)
                    </p>
                    <div className="mt-3 space-y-2">
                      {currentMonthSettled ? (
                        <div className="inline-flex rounded-full bg-[#D1F2E1] px-2.5 py-1 text-[11px] font-semibold text-[#059669] dark:bg-emerald-950/80 dark:text-emerald-300">
                          Settled for {formatPayrollMonthLabel(payrollMonth)}
                        </div>
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 w-full rounded-full text-[12.5px] font-semibold"
                        onClick={() => setActiveTab("payments")}
                      >
                        <Wallet className="mr-1.5 h-3.5 w-3.5" />
                        View salary history
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center dark:border-white/15 dark:bg-zinc-900/60">
                  <p className="text-[13px] font-medium text-black/70 dark:text-zinc-200">
                    No attendance for this month
                  </p>
                  <p className="mt-1 text-[12px] text-black/45 dark:text-zinc-500">
                    Add a month below, or upload a CSV from Staff Directory → Attendance.
                  </p>
                  <p className="mt-3 font-mono text-[12px] text-black/55 dark:text-zinc-400">
                    Full gross {formatMoney(staffGrossSalary(staff))} applies
                  </p>
                </div>
              )}
            </section>

            <section className={cn(CARD_FRAME, "min-w-0 p-4 sm:p-6 xl:col-span-8")}>
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-black dark:text-zinc-100">
                    Record Attendance
                  </h2>
                  <p className="mt-1 text-[12.5px] text-black/50 dark:text-zinc-400">
                    Payable days = present + paid leave. Unpaid leave is loss of pay.
                  </p>
                </div>
              </div>

              <form
                ref={recordAttendanceFormRef}
                onSubmit={saveAttendanceMonth}
                className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-end"
              >
                <div className="col-span-2 min-w-0 space-y-1.5">
                  <Label className={META_LABEL} htmlFor="attendance-month">
                    Month
                  </Label>
                  <MonthPicker
                    id="attendance-month"
                    value={attendanceForm.month}
                    onChange={(month) =>
                      setAttendanceForm((prev) => ({
                        ...prev,
                        month: month || currentPayrollMonth(),
                      }))
                    }
                    allowClear={false}
                    placeholder="Select month"
                    className="min-w-0"
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label className={META_LABEL} htmlFor="days-present">
                    Days Present
                  </Label>
                  <Input
                    id="days-present"
                    inputMode="numeric"
                    value={attendanceForm.daysPresent}
                    onChange={(e) =>
                      setAttendanceForm((prev) => ({
                        ...prev,
                        daysPresent: e.target.value.replace(/[^0-9]/g, ""),
                      }))
                    }
                    placeholder="Enter days"
                    className={cn("h-10 min-w-0", dayCountInputClass)}
                    required
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label className={META_LABEL} htmlFor="paid-leave-days">
                    Paid Leave
                  </Label>
                  <Input
                    id="paid-leave-days"
                    inputMode="numeric"
                    value={attendanceForm.paidLeaveDays}
                    onChange={(e) =>
                      setAttendanceForm((prev) => ({
                        ...prev,
                        paidLeaveDays: e.target.value.replace(/[^0-9]/g, ""),
                      }))
                    }
                    placeholder="If any"
                    className={cn("h-10 min-w-0", dayCountInputClass)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label className={META_LABEL} htmlFor="unpaid-leave-days">
                    Unpaid Leave
                  </Label>
                  <Input
                    id="unpaid-leave-days"
                    inputMode="numeric"
                    value={attendanceForm.unpaidLeaveDays}
                    onChange={(e) =>
                      setAttendanceForm((prev) => ({
                        ...prev,
                        unpaidLeaveDays: e.target.value.replace(/[^0-9]/g, ""),
                      }))
                    }
                    placeholder="If any"
                    className={cn("h-10 min-w-0", dayCountInputClass)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label className={META_LABEL} htmlFor="working-days">
                    Working Days
                  </Label>
                  <Input
                    id="working-days"
                    inputMode="numeric"
                    value={attendanceForm.workingDays}
                    onChange={(e) =>
                      setAttendanceForm((prev) => ({
                        ...prev,
                        workingDays: e.target.value.replace(/[^0-9]/g, "").slice(0, 2),
                      }))
                    }
                    placeholder={workingDaysPlaceholder(attendanceForm.month)}
                    className={cn("h-10 min-w-0", dayCountInputClass)}
                    required
                  />
                </div>
                <div className="col-span-2 min-w-0 sm:col-span-4">
                  <Button
                    type="submit"
                    className="h-10 w-full rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488] sm:w-auto sm:px-6"
                  >
                    <Plus className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                    Save Month
                  </Button>
                </div>
              </form>

              <div className="mt-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-500">
                    Attendance History
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("payments")}
                    className="text-[11px] font-semibold text-[#0F766E] hover:underline dark:text-[#5EEAD4]"
                  >
                    Salary history →
                  </button>
                </div>

                {attendanceHistoryRows.length === 0 ? (
                  <div className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-[13px] text-black/50 dark:border-white/15 dark:bg-zinc-900/60 dark:text-zinc-400">
                    No monthly attendance yet for {staff.name}.
                  </div>
                ) : (
                  <>
                    <div className="mt-3 space-y-2 md:hidden">
                      {attendanceHistoryRows.map(
                        ({ row, pay, isCurrent, monthPaid, monthSettled }) => (
                          <article
                            key={row.month}
                            className={cn(
                              "rounded-xl border border-slate-100 p-3 dark:border-white/10 dark:bg-zinc-900/50",
                              isCurrent &&
                                "border-[#CCFBF1] bg-teal-50 dark:border-teal-900/80 dark:bg-teal-950/40",
                            )}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="font-medium text-black dark:text-zinc-100">
                                  {formatPayrollMonthLabel(row.month)}
                                </div>
                                <div className="font-mono text-[10.5px] text-black/40 dark:text-zinc-500">
                                  {row.month}
                                  {isCurrent ? " · current" : ""}
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <div className="font-mono text-[13px] font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                                  {formatMoney(pay.payable)}
                                </div>
                                <div className="mt-1">
                                  {monthSettled ? (
                                    <span className="inline-flex rounded-full bg-[#D1F2E1] px-2 py-0.5 text-[10px] font-semibold text-[#059669] dark:bg-emerald-950/80 dark:text-emerald-300">
                                      Paid
                                    </span>
                                  ) : monthPaid > 0 ? (
                                    <span className="inline-flex rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309] dark:bg-amber-950/80 dark:text-amber-300">
                                      Partial
                                    </span>
                                  ) : (
                                    <span className="inline-flex rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[10px] font-semibold text-black/55 dark:bg-zinc-800 dark:text-zinc-400">
                                      Unpaid
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
                              {[
                                ["Present", row.daysPresent],
                                ["Paid", row.paidLeaveDays || 0],
                                ["Unpaid", row.unpaidLeaveDays || 0],
                                ["Working", row.workingDays],
                              ].map(([label, value]) => (
                                <div key={label}>
                                  <dt className="text-[9.5px] font-semibold uppercase tracking-wider text-black/40 dark:text-zinc-500">
                                    {label}
                                  </dt>
                                  <dd className="mt-0.5 font-mono text-[13px] font-semibold text-black dark:text-zinc-100">
                                    {value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                            <div className="mt-3 flex items-center justify-between">
                              <span className="font-mono text-[11px] text-black/50 dark:text-zinc-400">
                                {Math.round(pay.ratio * 100)}% rate
                              </span>
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => loadAttendanceForEdit(row)}
                                  className="grid h-9 w-9 place-items-center rounded-full text-black/45 transition-colors hover:bg-[#0F766E] hover:text-white dark:text-zinc-400"
                                  aria-label={`Edit ${row.month}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteMonth(row.month)}
                                  className="grid h-9 w-9 place-items-center rounded-full text-black/45 transition-colors hover:bg-[#EF4444] hover:text-white dark:text-zinc-400"
                                  aria-label={`Remove ${row.month}`}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </article>
                        ),
                      )}
                    </div>
                    <div className="mt-3 hidden overflow-x-auto rounded-lg border border-slate-100 dark:border-white/10 md:block">
                      <table className="w-full min-w-[620px] text-left text-[12.5px]">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50 dark:border-white/10 dark:bg-zinc-900/70">
                            {[
                              "Month",
                              "Present",
                              "Paid",
                              "Unpaid",
                              "Working",
                              "Rate",
                              "Payable",
                              "",
                            ].map((header) => (
                              <th
                                key={header || "actions"}
                                className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-black/50 dark:text-zinc-400"
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {attendanceHistoryRows.map(
                            ({ row, pay, isCurrent, monthPaid, monthSettled }) => (
                              <tr
                                key={row.month}
                                className={cn(
                                  "border-b border-slate-50 last:border-0 dark:border-white/5",
                                  isCurrent && "bg-teal-50 dark:bg-teal-950/40",
                                )}
                              >
                                <td className="px-3 py-3">
                                  <div className="font-medium text-black dark:text-zinc-100">
                                    {formatPayrollMonthLabel(row.month)}
                                  </div>
                                  <div className="font-mono text-[10.5px] text-black/40 dark:text-zinc-500">
                                    {row.month}
                                    {isCurrent ? " · current" : ""}
                                  </div>
                                </td>
                                <td className="px-3 py-3 font-mono font-semibold text-black dark:text-zinc-100">
                                  {row.daysPresent}
                                </td>
                                <td className="px-3 py-3 font-mono text-black/70 dark:text-zinc-300">
                                  {row.paidLeaveDays || 0}
                                </td>
                                <td className="px-3 py-3 font-mono text-black/70 dark:text-zinc-300">
                                  {row.unpaidLeaveDays || 0}
                                </td>
                                <td className="px-3 py-3 font-mono text-black/70 dark:text-zinc-300">
                                  {row.workingDays}
                                </td>
                                <td className="px-3 py-3 font-mono text-black/70 dark:text-zinc-300">
                                  {Math.round(pay.ratio * 100)}%
                                </td>
                                <td className="px-3 py-3">
                                  <div className="font-mono font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                                    {formatMoney(pay.payable)}
                                  </div>
                                  <div className="mt-1">
                                    {monthSettled ? (
                                      <span className="inline-flex rounded-full bg-[#D1F2E1] px-2 py-0.5 text-[10px] font-semibold text-[#059669] dark:bg-emerald-950/80 dark:text-emerald-300">
                                        Paid
                                      </span>
                                    ) : monthPaid > 0 ? (
                                      <span className="inline-flex rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309] dark:bg-amber-950/80 dark:text-amber-300">
                                        Partial
                                      </span>
                                    ) : (
                                      <span className="inline-flex rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[10px] font-semibold text-black/55 dark:bg-zinc-800 dark:text-zinc-400">
                                        Unpaid
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-3 py-3 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => loadAttendanceForEdit(row)}
                                      className="grid h-8 w-8 place-items-center rounded-full text-black/45 transition-colors hover:bg-[#0F766E] hover:text-white dark:text-zinc-400"
                                      aria-label={`Edit ${row.month}`}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteMonth(row.month)}
                                      className="grid h-8 w-8 place-items-center rounded-full text-black/45 transition-colors hover:bg-[#EF4444] hover:text-white dark:text-zinc-400"
                                      aria-label={`Remove ${row.month}`}
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ),
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </section>
          </div>
        </ProfileTabPanel>

        <ProfileTabPanel value="documents">
          <section className={cn(CARD_FRAME)}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-black">Identity Documents</h2>
                <p className="mt-1 text-[12.5px] text-black/50">
                  Aadhaar, PAN Card, and any other attachments (certificates, contracts, etc.).
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 rounded-lg bg-slate-50 px-4 py-3 dark:bg-zinc-900/70">
                <FileText className="h-4 w-4 text-black/45" />
                <div className="text-right">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                    On File
                  </div>
                  <div className="font-mono text-lg font-bold text-black">
                    {documentsOnFile} / {documents.length}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-black/45">
                    {totalAttachments} attachment{totalAttachments === 1 ? "" : "s"}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {documents.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  doc={doc}
                  onNumberChange={(number) => updateDocument(doc.id, number)}
                  onAttach={(levelId, files) => addAttachments(doc.id, levelId, files)}
                  onRemoveAttachment={(attachmentId) => removeAttachment(doc.id, attachmentId)}
                />
              ))}
            </div>
          </section>
        </ProfileTabPanel>

        <ProfileTabPanel value="payments" className="space-y-4 sm:space-y-6">
          <section className={CARD_FRAME}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-black">Salary Overview</h2>
                <p className="mt-1 text-[12.5px] text-black/50">
                  Payroll summary for {staff.name} · {formatPayrollMonthLabel(payrollMonth)}
                </p>
              </div>
              <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 w-full rounded-full text-[12.5px] font-semibold sm:w-auto"
                  onClick={() => void handleDownloadPayrollReport()}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download payroll report
                </Button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <PayrollStatBox
                label="Total Payable"
                value={`${formatMoney(payrollStatement.totalPayable)}`}
                hint={`${monthlyPayrollLedger.length} payroll month${monthlyPayrollLedger.length === 1 ? "" : "s"} on record`}
              />
              <PayrollStatBox
                label="Total Paid"
                value={`${formatMoney(payrollStatement.totalPaid)}`}
                valueClassName="text-[#059669]"
                hint={`${salaryHistory.length} payment${salaryHistory.length === 1 ? "" : "s"} recorded`}
              />
              <PayrollDueBox
                totalDue={payrollStatement.totalDue}
                overdue={payrollStatement.overdue}
                hint={
                  currentMonthSettled
                    ? "Settled for this payroll month"
                    : currentMonthOutstanding > 0
                      ? `${formatMoney(currentMonthOutstanding)} due this month`
                      : "No outstanding balance"
                }
              />
            </div>

            {lastSalaryPayment && (
              <div className="mt-4 rounded-lg border border-slate-100 bg-[#FAFAFA] px-4 py-3 dark:border-white/10 dark:bg-zinc-900/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-500">
                      Last payment
                    </div>
                    <p className="mt-0.5 text-[13px] font-medium text-black dark:text-zinc-100">
                      {lastSalaryPayment.description}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[14px] font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                      {formatMoney(lastSalaryPayment.amount)}
                    </div>
                    <div className="font-mono text-[11px] text-black/45 dark:text-zinc-500">
                      {formatEventDateTime(lastSalaryPayment.paidAt)} · {lastSalaryPayment.mode}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className={CARD_FRAME}>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-black dark:text-zinc-100">
                  Monthly Payroll Ledger
                </h2>
                <p className="mt-1 text-[12.5px] text-black/50 dark:text-zinc-400">
                  Month-by-month payable vs paid · attendance drives the amount due.
                </p>
              </div>
              <span className="font-mono text-[11px] text-black/40 dark:text-zinc-500">
                {monthlyPayrollLedger.length} month
                {monthlyPayrollLedger.length === 1 ? "" : "s"}
              </span>
            </div>

            {monthlyPayrollLedger.length === 0 ? (
              <div className="mt-5 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-[13px] text-black/50 dark:border-white/15 dark:bg-zinc-900/60 dark:text-zinc-400">
                No payroll months yet. Record attendance or confirm a salary payment to start the
                ledger.
              </div>
            ) : (
              <>
                <div className="mt-5 space-y-2.5 sm:hidden">
                  {monthlyPayrollLedger.map((row) => (
                    <article
                      key={row.month}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-zinc-900/60"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[13px] font-semibold text-black dark:text-zinc-100">
                            {row.monthLabel}
                          </div>
                          <div className="mt-0.5 font-mono text-[10.5px] text-black/40 dark:text-zinc-500">
                            {row.month}
                            {row.month === payrollMonth ? " · current" : ""}
                          </div>
                        </div>
                        <SalaryStatusBadge status={row.status} />
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200/70 pt-3 text-center dark:border-white/10">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-black/40 dark:text-zinc-500">
                            Payable
                          </div>
                          <div className="mt-0.5 font-mono text-[12.5px] font-semibold text-black dark:text-zinc-100">
                            {formatMoney(row.payable)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-black/40 dark:text-zinc-500">
                            Paid
                          </div>
                          <div className="mt-0.5 font-mono text-[12.5px] font-semibold text-[#059669] dark:text-emerald-400">
                            {formatMoney(row.paid)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-black/40 dark:text-zinc-500">
                            Due
                          </div>
                          <div className="mt-0.5 font-mono text-[12.5px] font-semibold text-black dark:text-zinc-100">
                            {formatMoney(row.outstanding)}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="mt-5 hidden overflow-x-auto rounded-lg border border-slate-100 dark:border-white/10 sm:block">
                  <table className="w-full min-w-[640px] text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50 dark:border-white/10 dark:bg-zinc-900/70">
                        {["Month", "Attendance", "Payable", "Paid", "Outstanding", "Status"].map(
                          (header) => (
                          <th
                            key={header}
                            className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-black/50 dark:text-zinc-400"
                          >
                            {header}
                          </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {monthlyPayrollLedger.map((row) => (
                        <tr
                          key={row.month}
                          className={cn(
                            "border-b border-slate-50 last:border-0 dark:border-white/5",
                            row.month === payrollMonth && "bg-[#F0FDFA]/70 dark:bg-teal-950/45",
                          )}
                        >
                          <td className="px-3 py-3">
                            <div className="font-medium text-black dark:text-zinc-100">
                              {row.monthLabel}
                            </div>
                            <div className="font-mono text-[10.5px] text-black/40 dark:text-zinc-500">
                              {row.month}
                              {row.month === payrollMonth ? " · current" : ""}
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono text-black/70 dark:text-zinc-300">
                            {row.attendanceLabel}
                          </td>
                          <td className="px-3 py-3 font-mono font-semibold text-black dark:text-zinc-100">
                            {formatMoney(row.payable)}
                          </td>
                          <td className="px-3 py-3 font-mono font-semibold text-[#059669] dark:text-emerald-400">
                            {formatMoney(row.paid)}
                          </td>
                          <td className="px-3 py-3 font-mono font-semibold text-black dark:text-zinc-100">
                            {formatMoney(row.outstanding)}
                          </td>
                          <td className="px-3 py-3">
                            <SalaryStatusBadge status={row.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <section className={CARD_FRAME}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-black dark:text-zinc-100">
                  Payment History
                </h2>
                <p className="mt-1 text-[12.5px] text-black/50 dark:text-zinc-400">
                  Individual salary disbursements for {staff.name}.
                </p>
              </div>
              <div className="inline-flex shrink-0 items-center gap-2.5 rounded-lg bg-slate-50 px-3.5 py-2.5 dark:bg-zinc-900/70">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-white text-black/45 shadow-sm dark:bg-zinc-800 dark:text-zinc-400">
                  <Wallet className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="font-mono text-lg font-bold leading-none tabular-nums text-black dark:text-zinc-100">
                    {salaryHistory.length}
                  </div>
                  <div className="mt-1 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-500">
                    Transactions
                  </div>
                </div>
              </div>
            </div>

            {salaryHistory.length === 0 ? (
              <div className="mt-5 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-[13px] text-black/50 dark:border-white/15 dark:bg-zinc-900/60 dark:text-zinc-400">
                {isOwnStaffView
                  ? "No salary payments recorded yet. Payments appear here once payroll is processed."
                  : "No salary payments recorded yet. Confirm a salary payment from Finance → Make Payment to see it here."}
              </div>
            ) : (
              <>
                <div className="mt-5 space-y-2.5 sm:hidden">
                  {salaryHistory.map((row) => (
                    <SalaryPaymentCard key={row.id} row={row} />
                  ))}
                </div>

                <div className="mt-5 hidden overflow-x-auto rounded-lg border border-slate-100 dark:border-white/10 sm:block">
                  <table className="w-full min-w-[640px] text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50 dark:border-white/10 dark:bg-zinc-900/70">
                        {["Date", "Payroll month", "Description", "Mode", "Amount", "Status"].map(
                          (header) => (
                            <th
                              key={header}
                              className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-black/50 dark:text-zinc-400"
                            >
                              {header}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {salaryHistory.map((row) => {
                        const month = salaryHistoryPayrollMonth(row);
                        return (
                          <tr
                            key={row.id}
                            className="border-b border-slate-50 last:border-0 dark:border-white/5"
                          >
                            <td className="px-3 py-3 font-mono text-[11px] text-black/60 dark:text-zinc-400">
                              {formatEventDateTime(row.paidAt)}
                            </td>
                            <td className="px-3 py-3 text-black/70 dark:text-zinc-300">
                              {month ? formatPayrollMonthLabel(month) : "—"}
                            </td>
                            <td className="px-3 py-3 font-medium text-black dark:text-zinc-100">
                              {row.description}
                            </td>
                            <td className="px-3 py-3 text-black/65 dark:text-zinc-300">
                              {row.mode}
                            </td>
                            <td className="px-3 py-3 font-mono font-semibold text-black dark:text-zinc-100">
                              {formatMoney(row.amount)}
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={cn(
                                  "inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold",
                                  row.status === "Cleared" || row.status === "Paid"
                                    ? "bg-[#D1F2E1] text-[#059669] dark:bg-emerald-950/80 dark:text-emerald-300"
                                    : "bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/80 dark:text-amber-300",
                                )}
                              >
                                {row.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </ProfileTabPanel>
      </ProfileDetailTabs>

      <Dialog
        open={pendingDeleteMonth !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteMonth(null);
        }}
      >
        <DialogContent className="max-w-sm rounded-xl border border-[#E5E5E5] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-[22px] font-semibold text-black">
              Remove attendance
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] leading-relaxed text-black/60 dark:text-zinc-400">
              Remove{" "}
              {pendingDeleteMonth ? formatPayrollMonthLabel(pendingDeleteMonth) : "this month"}
              &apos;s attendance for {staff.name}? Payroll will use full gross until a new record is
              saved.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-5 flex-row justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPendingDeleteMonth(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              className="rounded-full bg-[#EF4444] text-white hover:bg-[#DC2626]"
              onClick={() => {
                if (pendingDeleteMonth) void removeAttendanceMonth(pendingDeleteMonth);
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DocumentCard({
  doc,
  onNumberChange,
  onAttach,
  onRemoveAttachment,
}: {
  doc: StaffDocument;
  onNumberChange: (number: string) => void;
  onAttach: (levelId: string, files: FileList | null) => void;
  onRemoveAttachment: (attachmentId: string) => void;
}) {
  const isOther = doc.id === "doc-other";
  const isAadhaar = doc.id === "doc-aadhaar";
  const isPan = doc.id === "doc-pan";
  const aadhaarError = isAadhaar ? aadhaarValidationMessage(doc.number) : null;
  const panError = isPan ? panValidationMessage(doc.number) : null;
  const numberError = aadhaarError ?? panError;
  const complete = isDocumentComplete(doc);
  const levels = useMemo(() => {
    if (doc.levels?.length) return doc.levels;
    if (doc.id === "doc-other") return [{ id: "files", label: "Files" }];
    return [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
    ];
  }, [doc.id, doc.levels]);
  const showLevelTabs = !isOther && levels.length > 1;
  const [activeLevelId, setActiveLevelId] = useState(() => levels[0]?.id ?? "front");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!levels.some((l) => l.id === activeLevelId)) {
      setActiveLevelId(levels[0]?.id ?? "front");
    }
  }, [levels, activeLevelId]);

  const levelFiles = showLevelTabs
    ? doc.attachments.filter((a) => a.levelId === activeLevelId)
    : doc.attachments;
  const activeLevel = levels.find((l) => l.id === activeLevelId) ?? levels[0];
  const attachLevelId = showLevelTabs ? activeLevelId : (levels[0]?.id ?? "files");

  const numberPlaceholder = isAadhaar
    ? "12-digit Aadhaar"
    : doc.id === "doc-pan"
      ? "ABCDE1234F"
      : "Optional reference";

  return (
    <div className="min-w-0 rounded-lg border border-slate-100 bg-slate-50/50 p-4 dark:border-white/10 dark:bg-zinc-900/70">
      <div className="flex items-start justify-between gap-2">
        <div className={cn(META_LABEL, "min-w-0 flex-1 leading-snug")}>{doc.label}</div>
        <span
          className={cn(
            "inline-flex max-w-[45%] shrink-0 rounded-full px-2 py-0.5 text-center text-[10px] font-semibold leading-tight",
            complete
              ? "bg-[#CCFBF1] text-black dark:bg-[#0F766E]/35 dark:text-[#5EEAD4]"
              : "bg-slate-200/80 font-medium text-black/50 dark:bg-white/10 dark:text-zinc-400",
          )}
        >
          {complete ? "On file" : "Not provided"}
        </span>
      </div>

      {!isOther && (
        <>
          <Input
            value={doc.number}
            onChange={(e) => {
              const raw = e.target.value;
              if (isAadhaar) onNumberChange(normalizeAadhaar(raw));
              else if (isPan) onNumberChange(normalizePan(raw));
              else onNumberChange(raw);
            }}
            placeholder={numberPlaceholder}
            inputMode={isAadhaar ? "numeric" : isPan ? "text" : undefined}
            autoComplete="off"
            spellCheck={false}
            maxLength={isAadhaar ? 12 : isPan ? 10 : undefined}
            aria-invalid={Boolean(numberError)}
            className={cn(
              "mt-1.5 block h-10 min-w-0 w-full border-slate-200 bg-white py-2 font-mono text-sm leading-normal dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100",
              isAadhaar && "tabular-nums tracking-normal",
              isPan && "uppercase tracking-wide",
              numberError &&
                "border-[#FECACA] focus-visible:border-[#EF4444] focus-visible:ring-[#EF4444]/20",
            )}
          />
          {numberError ? (
            <p className="mt-1 text-[11px] leading-snug text-red-600 dark:text-red-400" role="alert">
              {numberError}
            </p>
          ) : null}
        </>
      )}

      {isOther && (
        <p className="mt-1.5 text-[12px] leading-snug text-black/50 dark:text-zinc-400">
          Certificates, contracts, offer letters, or any other staff files.
        </p>
      )}

      <div
        className={cn(
          "border-t border-slate-200/80 pt-4 dark:border-white/10",
          isOther ? "mt-3" : "mt-4",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-400">
            <Paperclip className="h-3.5 w-3.5" />
            {showLevelTabs ? "Attachments" : "Files"}
          </div>
          <span className="font-mono text-[10px] text-black/45 dark:text-zinc-500">
            {doc.attachments.length} / {MAX_FILES_PER_DOC}
          </span>
        </div>

        {showLevelTabs && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {levels.map((level) => {
              const count = doc.attachments.filter((a) => a.levelId === level.id).length;
              const active = level.id === activeLevelId;
              return (
                <button
                  key={level.id}
                  type="button"
                  onClick={() => setActiveLevelId(level.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    active
                      ? "bg-[#0F766E] text-white dark:bg-[#14B8A6]"
                      : "bg-white text-black/65 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-zinc-950 dark:text-zinc-300 dark:ring-white/15 dark:hover:bg-white/10",
                  )}
                >
                  {level.label}
                  <span
                    className={cn(
                      "font-mono text-[10px]",
                      active ? "text-white/70" : "text-black/40 dark:text-zinc-500",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-zinc-950/80">
          {showLevelTabs && (
            <div className="mb-2 text-[11px] font-semibold text-black/55 dark:text-zinc-400">
              {activeLevel?.label ?? "Side"} scan
            </div>
          )}
          {levelFiles.length > 0 ? (
            <ul className="space-y-1.5">
              {levelFiles.map((file) => (
                <li
                  key={file.id}
                  className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-2 dark:border-white/10 dark:bg-zinc-900/80"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-black/40 dark:text-zinc-500" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-black dark:text-zinc-100">
                      {file.name}
                    </div>
                    <div className="font-mono text-[10px] text-black/45 dark:text-zinc-500">
                      {formatFileSize(file.size)}
                    </div>
                  </div>
                  <a
                    href={file.dataUrl}
                    download={file.name}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-black/60 transition-colors hover:bg-white dark:border-white/15 dark:text-zinc-400 dark:hover:bg-white/10"
                    aria-label={`Open ${file.name}`}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(file.id)}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-red-200 text-red-600 transition-colors hover:bg-red-50 dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-950/50"
                    aria-label={`Remove ${file.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[12px] text-black/45 dark:text-zinc-500">
              {showLevelTabs
                ? `No ${activeLevel?.label?.toLowerCase() ?? ""} file yet.`
                : "No files attached yet."}
            </p>
          )}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => {
              onAttach(attachLevelId, e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={doc.attachments.length >= MAX_FILES_PER_DOC}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white text-[12px] font-medium text-black/70 transition-colors hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/20 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-white/35 dark:hover:bg-white/5"
          >
            <Upload className="h-3.5 w-3.5" />
            {showLevelTabs ? `Attach ${activeLevel?.label ?? "file"}` : "Add files"}
          </button>
        </div>

        <p className="mt-1.5 text-[10px] text-black/40 dark:text-zinc-500">
          PDF or images · up to {formatFileSize(MAX_FILE_BYTES)} each
          {showLevelTabs ? " · Front and Back" : ""}
        </p>
      </div>
    </div>
  );
}

function PayrollStructureCard({
  staff,
  onSave,
}: {
  staff: Staff;
  onSave: (patch: Partial<Pick<Staff, "basicSalary" | "additionalAllowances">>) => void;
}) {
  const currency = useOrgCurrency();
  const [basicDraft, setBasicDraft] = useState(() => formatAmount(staff.basicSalary));
  const [allowanceDraft, setAllowanceDraft] = useState(() =>
    formatAmount(staff.additionalAllowances),
  );
  const [basicError, setBasicError] = useState<string | null>(null);
  const [allowanceError, setAllowanceError] = useState<string | null>(null);
  const [pendingHigh, setPendingHigh] = useState<{
    field: "basicSalary" | "additionalAllowances";
    amount: number;
    label: string;
  } | null>(null);
  const skipHighSalaryRevert = useRef(false);

  useEffect(() => {
    setBasicDraft(formatAmount(staff.basicSalary));
    setAllowanceDraft(formatAmount(staff.additionalAllowances));
    setBasicError(null);
    setAllowanceError(null);
    setPendingHigh(null);
  }, [staff.id, staff.basicSalary, staff.additionalAllowances]);

  const overflowMessage = staffSalaryOverflowMessage(staff, currency);
  const draftTotal = parseSalaryInput(basicDraft) + parseSalaryInput(allowanceDraft);

  const revertField = (field: "basicSalary" | "additionalAllowances") => {
    if (field === "basicSalary") {
      setBasicDraft(formatAmount(staff.basicSalary));
      setBasicError(null);
      return;
    }
    setAllowanceDraft(formatAmount(staff.additionalAllowances));
    setAllowanceError(null);
  };

  const commitField = (
    field: "basicSalary" | "additionalAllowances",
    raw: string,
    label: string,
  ) => {
    const saved = field === "basicSalary" ? staff.basicSalary : staff.additionalAllowances;
    const amount = parseSalaryInput(raw);
    const setError = field === "basicSalary" ? setBasicError : setAllowanceError;
    const setDraft = field === "basicSalary" ? setBasicDraft : setAllowanceDraft;

    if (amount === saved) {
      setDraft(formatAmount(saved));
      setError(null);
      return;
    }

    const result = validateStaffSalaryAmount(amount, { currency, fieldLabel: label });
    if (!result.ok) {
      setError(result.message);
      toast.error(result.message);
      setDraft(formatAmount(saved));
      return;
    }

    setError(null);
    if (result.unusuallyHigh) {
      setPendingHigh({ field, amount: result.amount, label });
      return;
    }

    onSave({ [field]: result.amount });
  };

  return (
    <section className={cn(CARD_FRAME, "min-w-0")}>
      <h2 className="text-base font-semibold text-black">Payroll Structure</h2>
      <p className="mt-1 text-[12.5px] text-black/50">
        Salary components used for make-payment runs.
      </p>
      {overflowMessage && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100">
          {overflowMessage}
        </p>
      )}
      <div className="mt-5 space-y-4">
        <div>
          <label className={META_LABEL} htmlFor="basic-salary">
            {moneyColumnLabel("Basic Salary")}
          </label>
          <Input
            id="basic-salary"
            type="text"
            inputMode="numeric"
            value={basicDraft}
            aria-invalid={Boolean(basicError)}
            onChange={(e) => {
              setBasicDraft(e.target.value);
              if (basicError) setBasicError(null);
            }}
            onBlur={(e) => commitField("basicSalary", e.target.value, "Basic salary")}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className="mt-1.5 h-10 tabular-nums text-[14px]"
          />
          {basicError && (
            <p className="mt-1.5 text-[12px] text-red-600 dark:text-rose-300">{basicError}</p>
          )}
        </div>
        <div>
          <label className={META_LABEL} htmlFor="additional-allowances">
            {moneyColumnLabel("Bonus / Additional Allowances")}
          </label>
          <Input
            id="additional-allowances"
            type="text"
            inputMode="numeric"
            value={allowanceDraft}
            aria-invalid={Boolean(allowanceError)}
            onChange={(e) => {
              setAllowanceDraft(e.target.value);
              if (allowanceError) setAllowanceError(null);
            }}
            onBlur={(e) =>
              commitField("additionalAllowances", e.target.value, "Bonus / additional allowances")
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className="mt-1.5 h-10 tabular-nums text-[14px]"
          />
          {allowanceError && (
            <p className="mt-1.5 text-[12px] text-red-600 dark:text-rose-300">{allowanceError}</p>
          )}
        </div>

        <div className="min-w-0 rounded-lg bg-slate-50 p-4 sm:p-5 dark:bg-zinc-900/70">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-400">
            Total Salary
          </div>
          <div className="mt-2 flex min-w-0 items-baseline gap-1.5 overflow-x-auto">
            <span className="shrink-0 text-base font-bold text-black sm:text-lg">
              {moneySymbol()}
            </span>
            <span
              className={cn(
                "min-w-0 shrink-0 whitespace-nowrap font-bold tabular-nums tracking-tight text-black",
                totalSalarySizeClass(formatAmount(draftTotal)),
              )}
            >
              {formatAmount(draftTotal)}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-black/45">
            Pro-rata payable is calculated on the Attendance tab from days present.
          </p>
        </div>
      </div>

      <Dialog
        open={Boolean(pendingHigh)}
        onOpenChange={(open) => {
          if (open) return;
          if (skipHighSalaryRevert.current) {
            skipHighSalaryRevert.current = false;
            setPendingHigh(null);
            return;
          }
          if (pendingHigh) revertField(pendingHigh.field);
          setPendingHigh(null);
        }}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Confirm unusually high salary</DialogTitle>
            <DialogDescription>
              {pendingHigh
                ? `${pendingHigh.label} of ${formatMoney(pendingHigh.amount, currency)} is unusually high for a monthly school salary. Save this amount anyway?`
                : "This monthly salary is unusually high. Save it anyway?"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => {
                if (pendingHigh) revertField(pendingHigh.field);
                setPendingHigh(null);
              }}
            >
              Go back
            </Button>
            <Button
              type="button"
              className="rounded-full"
              onClick={() => {
                if (!pendingHigh) return;
                skipHighSalaryRevert.current = true;
                onSave({ [pendingHigh.field]: pendingHigh.amount });
                setPendingHigh(null);
              }}
            >
              Save amount
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function MetaRow({
  label,
  mono,
  children,
}: {
  label: string;
  mono?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <div className={META_LABEL}>{label}</div>
      <div className={cn("mt-1.5 text-[14px] font-medium text-black", mono && "font-mono")}>
        {children}
      </div>
    </div>
  );
}

function PayrollStatBox({
  label,
  value,
  hint,
  valueClassName,
}: {
  label: string;
  value: string;
  hint?: string;
  valueClassName?: string;
}) {
  return (
    <div className="rounded-lg bg-slate-50 p-4 dark:bg-zinc-900/70">
      <div className={META_LABEL}>{label}</div>
      <div
        className={cn(
          "mt-2 font-mono text-xl font-semibold tracking-tight text-black dark:text-zinc-100",
          valueClassName,
        )}
      >
        {value}
      </div>
      {hint ? <p className="mt-1 text-[11px] text-black/45">{hint}</p> : null}
    </div>
  );
}

function PayrollDueBox({
  totalDue,
  overdue,
  hint,
}: {
  totalDue: number;
  overdue: boolean;
  hint?: string;
}) {
  const cleared = totalDue <= 0;
  // Salary overview — not student fee collection; avoid Pay/OVERDUE chrome.
  return (
    <div className="rounded-lg bg-slate-50 p-4 dark:bg-zinc-900/70">
      <div className="flex items-start justify-between text-black/55 dark:text-zinc-400">
        <div className="text-[11px] font-semibold uppercase tracking-wider">Outstanding</div>
        {cleared ? (
          <CheckCircle2 className="h-4 w-4 text-black dark:text-zinc-400" />
        ) : (
          <Wallet className="h-4 w-4 text-black/45 dark:text-zinc-500" />
        )}
      </div>
      <div className="mt-2 font-mono text-xl font-semibold tracking-tight text-black dark:text-zinc-100">
        {formatMoney(totalDue)}
      </div>
      <span
        className={cn(
          "mt-2 inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
          cleared
            ? "bg-[#0F172A] text-[#10B981]"
            : overdue
              ? "bg-[#0F172A] text-[#F59E0B]"
              : "bg-[#0F172A] text-[#94A3B8]",
        )}
      >
        {cleared ? "[ SETTLED ]" : overdue ? "[ OUTSTANDING ]" : "[ PENDING ]"}
      </span>
      {hint ? <p className="mt-2 text-[11px] text-black/45 dark:text-zinc-500">{hint}</p> : null}
    </div>
  );
}

function SalaryStatusBadge({
  status,
}: {
  status: "Paid" | "Queued" | "Partial" | "Due" | "No due";
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold",
        status === "Paid" &&
          "bg-[#D1F2E1] text-[#059669] dark:bg-emerald-950/80 dark:text-emerald-300",
        status === "Queued" &&
          "bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/80 dark:text-amber-300",
        status === "Partial" &&
          "bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/80 dark:text-amber-300",
        status === "Due" && "bg-[#FEE2E2] text-[#EF4444] dark:bg-red-950/80 dark:text-red-300",
        status === "No due" && "bg-[#F4F4F5] text-black/55 dark:bg-zinc-800 dark:text-zinc-400",
      )}
    >
      {status}
    </span>
  );
}

function SalaryPaymentCard({ row }: { row: StaffSalaryHistoryEntry }) {
  const month = salaryHistoryPayrollMonth(row);
  return (
    <article className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-zinc-900/60">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-[11px] text-black/50 dark:text-zinc-400">
            {formatEventDateTime(row.paidAt)}
            {month ? ` · ${formatPayrollMonthLabel(month)}` : ""}
          </div>
          <p className="mt-1 text-[13px] font-medium leading-snug text-black dark:text-zinc-100">
            {row.description}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold",
            row.status === "Cleared" || row.status === "Paid"
              ? "bg-[#D1F2E1] text-[#059669] dark:bg-emerald-950/80 dark:text-emerald-300"
              : "bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/80 dark:text-amber-300",
          )}
        >
          {row.status}
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3 dark:border-white/10">
        <span className="text-[12px] text-black/55 dark:text-zinc-400">{row.mode}</span>
        <span className="font-mono text-[14px] font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
          {formatMoney(row.amount)}
        </span>
      </div>
    </article>
  );
}
