import {
  useEffect,
  useMemo,
  useRef,
  useState,
  startTransition,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  CalendarOff,
  Camera,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  MessageCircle,
  Paperclip,
  Pencil,
  Phone,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Send,
  ClipboardList,
  Upload,
  Wallet,
  X,
  Trash2,
} from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ProfileAvatar } from "@/components/ui/profile-avatar";
import { ImageCropDialog } from "@/components/ui/image-crop-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildStudentFeeStatement,
  studentFeeBreaksForYear,
  studentSchedulePeriodOptions,
  unpaidAmountCoveredByBreak,
  type StudentLedgerRow as LedgerRow,
  type StudentLedgerStatus as LedgerStatus,
  type StudentReceipt as Receipt,
} from "@/lib/student-fees";
import {
  concessionReasonText,
  concessionSummaryLines,
  isMissingConcessionReason,
} from "@/lib/student-concession-fees";
import { financeViewNav } from "@/lib/finance-tabs";
import { FeePeriodChecklist } from "@/components/school/FeePeriodChecklist";
import { ShareParentLinkDialog } from "@/components/school/ShareParentLinkDialog";
import {
  buildReceiptPdfBlob,
  downloadBlobFile,
  downloadReceiptPdf,
  downloadStudentFeeReportPdf,
  receiptBrandingFromSchool,
} from "@/lib/finance-export";
import {
  buildWhatsAppShareUrl,
  openWhatsAppShare,
  sendWhatsAppNotify,
  sharePdfViaWhatsApp,
  toNotifyWhatsAppNumber,
} from "@/lib/whatsapp-notify";
import {
  buildBulkFeeReminderWhatsApp,
  buildFeeReceiptWhatsApp,
  buildFeeReminderWhatsApp,
} from "@/lib/whatsapp-messages";
import { shareFeePayLinkWhatsApp } from "@/lib/fee-pay-link-share";
import {
  apiCreateFeeBreak,
  apiDeleteFeeBreak,
  apiDeleteStudent,
  apiGetStudent,
  apiSetStudentShareToken,
  apiUpsertStudent,
} from "@/lib/api/records";
import { getApiToken } from "@/lib/api/client";
import { sessionCanAccessSettingsTab, sessionHasAnyFinance, useAuth } from "@/lib/auth";
import {
  createStudentShareToken,
  DEFAULT_STUDENT_DOCUMENTS,
  normalizeStudent,
  transportBusPointOptions,
  withCurrentBusPointOption,
  resolveTransportFeeForStudent,
  studentNeedsTransport,
  upsertStudentInSnapshot,
  useTenantStore,
  withStudentStatusChange,
  type StaffDocument,
  type StaffDocumentAttachment,
  type Student,
  type StudentFeeBreak,
  type StudentFeeBreakAppliesTo,
} from "@/lib/tenant-store";
import {
  EnrollmentStatusBadge,
  isRecordActive,
  ProfileAccountActions,
} from "@/components/school/ProfileAccountActions";
import {
  analyzeStudentRecordLinks,
  describeStudentProtectedHistory,
  studentHasProtectedHistory,
} from "@/lib/student-lifecycle";
import {
  ProfileDetailTabs,
  ProfileTabPanel,
  STUDENT_PROFILE_TABS,
  isStudentProfileTab,
  type ProfileDetailTabId,
  type StudentProfileTabId,
} from "@/components/school/ProfileDetailTabs";
import { StudentAttendanceTab } from "@/components/school/attendance/StudentAttendanceTab";
import { StudentYearPlacement } from "@/components/school/StudentYearPlacement";
import { StudentParentsAppPanel } from "@/components/school/StudentParentsAppPanel";
import { ApiError } from "@/lib/api/client";
import {
  schoolParentAction,
  schoolParentPay,
  schoolParents,
  type SchoolParent,
} from "@/lib/api/school-family";
import { clearFamilyPreviewHandoff, stageFamilyPreview } from "@/lib/api/family";
import { isEmbeddedWebView } from "@/lib/native-download";
import { planAllowsStudentAttendance } from "@/lib/permissions";
import {
  aadhaarForStorage,
  aadhaarValidationMessage,
  isValidAadhaar,
  normalizeAadhaar,
} from "@/lib/aadhaar";
import { cn, glassCardClass } from "@/lib/utils";
import { formatDobDisplay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  formatPhoneDisplay,
  openExternalHref,
  telHrefFromPhone,
  toWhatsAppDigits,
} from "@/lib/phone";

function emptyToUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

const META_LABEL =
  "text-[11px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-400";

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const CARD_FRAME =
  "rounded-xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6 dark:border-white/10 dark:bg-[#171717] dark:text-zinc-100 dark:shadow-black/40";

/** Four KPI tiles stay one row — compact type on phones, taller glass tiles from sm up. */
const feeStatCardClass = cn(
  glassCardClass,
  "flex h-full min-h-0 min-w-0 w-full flex-col justify-between gap-1.5 overflow-hidden rounded-xl p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:min-h-[108px] sm:gap-3 sm:rounded-2xl sm:p-5 sm:shadow-sm md:p-6",
);
const feeStatLabelClass =
  "min-w-0 truncate text-[8px] font-semibold uppercase leading-tight tracking-wider text-slate-500 dark:text-zinc-400 min-[400px]:text-[9px] sm:text-[10px]";
const feeStatValueClass =
  "min-w-0 max-w-full truncate font-mono text-[13px] font-semibold leading-none tracking-tight tabular-nums text-black dark:text-zinc-50 min-[400px]:text-[15px] sm:text-[22px] md:text-[28px] lg:text-[32px]";
const feeStatBadgeClass =
  "mt-1 inline-flex max-w-full truncate items-center rounded-full px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider min-[400px]:text-[9px] sm:mt-2 sm:px-2 sm:text-[10px]";

const profileBottomPad = "pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-0";
const MAX_FILES_PER_DOC = 8;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const EMPTY = <span className="font-normal text-black/40 dark:text-zinc-500">—</span>;

type ProfileTableRow = {
  label: string;
  value: ReactNode;
  mono?: boolean;
};

/** Responsive field/value table — stacks on mobile, two columns from sm up. */
function ProfileDataTable({
  title,
  description,
  rows,
  className,
}: {
  title: string;
  description?: string;
  rows: ProfileTableRow[];
  className?: string;
}) {
  return (
    <section className={cn(CARD_FRAME, className)}>
      <h2 className="text-base font-semibold text-black dark:text-zinc-50">{title}</h2>
      {description ? (
        <p className="mt-1 text-[12.5px] text-black/50 dark:text-zinc-400">{description}</p>
      ) : null}
      <div className="mt-4 -mx-1 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-0 border-collapse text-left">
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.label}
                className="flex flex-col gap-1 border-b border-slate-100 py-3 last:border-b-0 last:pb-0 first:pt-0 sm:table-row sm:border-slate-100/90 dark:border-white/10"
              >
                <th
                  scope="row"
                  className={cn(
                    META_LABEL,
                    "whitespace-nowrap text-left font-semibold sm:w-[38%] sm:max-w-[14rem] sm:py-3 sm:pr-4 sm:align-top",
                  )}
                >
                  {row.label}
                </th>
                <td
                  className={cn(
                    "min-w-0 break-words text-[14px] font-medium text-black dark:text-zinc-100 sm:py-3 sm:align-top",
                    row.mono && "font-mono",
                  )}
                >
                  {row.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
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
  return true;
}

function ensureStudentDocuments(student: Student): StaffDocument[] {
  if (Array.isArray(student.documents) && student.documents.length > 0) {
    const byId = new Map(student.documents.map((d) => [d.id, d]));
    return DEFAULT_STUDENT_DOCUMENTS.map((def) => {
      const existing = byId.get(def.id);
      if (!existing) {
        return {
          ...def,
          number: def.id === "doc-aadhaar" ? (student.aadhaar ?? "") : "",
          levels: def.levels.map((l) => ({ ...l })),
          attachments: [],
        };
      }
      return {
        ...def,
        number:
          existing.number?.trim() || (def.id === "doc-aadhaar" ? (student.aadhaar ?? "") : ""),
        levels: existing.levels?.length ? existing.levels : def.levels.map((l) => ({ ...l })),
        attachments: Array.isArray(existing.attachments) ? existing.attachments : [],
      };
    });
  }
  return DEFAULT_STUDENT_DOCUMENTS.map((def) => ({
    ...def,
    number: def.id === "doc-aadhaar" ? (student.aadhaar ?? "") : "",
    levels: def.levels.map((l) => ({ ...l })),
    attachments: [],
  }));
}

function formatPhone(raw?: string) {
  return formatPhoneDisplay(raw);
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function StudentPhotoAvatar({
  student,
  onPhotoChange,
  size = "md",
}: {
  student: Student;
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

  useEffect(() => {
    if (
      localPreview &&
      student.photoUrl &&
      !student.photoUrl.startsWith("data:") &&
      student.photoUrl !== localPreview
    ) {
      setLocalPreview(undefined);
    }
  }, [student.photoUrl, localPreview]);

  const displayUrl = localPreview ?? student.photoUrl;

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
          name={student.name}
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
          aria-label={`Change photo for ${student.name}`}
          title="Change photo"
          className={cn(
            "absolute -bottom-1 -right-1 grid place-items-center rounded-full border-2 border-white bg-[#0F766E] text-white shadow-sm transition-colors hover:bg-slate-900 disabled:opacity-60",
            cam,
          )}
        >
          <Camera className={camIcon} />
        </button>
        {(displayUrl || student.photoUrl) && !uploading && (
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            aria-label={`Remove photo for ${student.name}`}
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
              Remove {student.name}&apos;s profile photo? You can upload a new one anytime.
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

export function StudentProfileDetail({
  student,
  onBack,
}: {
  student: Student;
  onBack: () => void;
}) {
  const navigate = useNavigate();
  const search = useSearch({ from: "/tenant/students" });
  const {
    setStudents,
    academicYear,
    schoolDetails,
    classes: classConfigs,
    activePayments,
    activeFeeTerms,
    transportRoutes,
    transportVehicles,
    studentFeeBreaks,
    setStudentFeeBreaks,
  } = useTenantStore();
  const { session } = useAuth();
  const schoolName = schoolDetails.name || session?.tenantName || "Silver Hills Global";
  /** Teachers / staff without Finance modules cannot open Fee Collection. */
  const canCollectFees = sessionHasAnyFinance(session);
  const studentTabs = useMemo(
    () =>
      STUDENT_PROFILE_TABS.filter(
        (t) => t.id !== "attendance" || planAllowsStudentAttendance(session?.planFlags),
      ),
    [session?.planFlags],
  );
  const [shareOpen, setShareOpen] = useState(false);
  const [shareToken, setShareToken] = useState(student.shareToken ?? "");
  const [loginAsBusy, setLoginAsBusy] = useState(false);
  const activeTab: StudentProfileTabId =
    isStudentProfileTab(search.tab) &&
    (search.tab !== "attendance" || planAllowsStudentAttendance(session?.planFlags))
      ? search.tab
      : "profile";
  const setActiveTab = (tab: ProfileDetailTabId) => {
    if (!isStudentProfileTab(tab)) return;
    if (tab === "attendance" && !planAllowsStudentAttendance(session?.planFlags)) return;
    navigate({
      to: "/tenant/students",
      search: {
        id: student.id,
        ...(tab !== "profile" ? { tab } : {}),
      },
      replace: true,
    });
  };
  const [feeBreaksOpen, setFeeBreaksOpen] = useState(false);
  const [parentPayStatus, setParentPayStatus] = useState<ParentPayCheckoutStatus>("loading");
  const canOpenParentPaySettings = sessionCanAccessSettingsTab(session, "fees");
  const payLinkBlocked = parentPayBlocksLinks(parentPayStatus);
  const payLinkBlockedReason = parentPayBlockedReason(parentPayStatus);

  useEffect(() => {
    if (activeTab !== "payments") return;
    let cancelled = false;
    setParentPayStatus("loading");
    schoolParentPay()
      .then((data) => {
        if (cancelled) return;
        const configured = data.configured !== false;
        if (!configured) setParentPayStatus("unconfigured");
        else if (!data.enabled) setParentPayStatus("off");
        else setParentPayStatus("available");
      })
      .catch(() => {
        if (!cancelled) setParentPayStatus("unknown");
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, student.id]);

  const activeVehicles = useMemo(
    () => transportVehicles.filter((v) => v.active !== false),
    [transportVehicles],
  );

  const assignedVehicle = useMemo(
    () =>
      student.vehicleId
        ? (transportVehicles.find((v) => v.id === student.vehicleId) ?? null)
        : null,
    [student.vehicleId, transportVehicles],
  );

  const busPointOptions = useMemo(() => {
    const scopedRoutes =
      assignedVehicle && assignedVehicle.routeIds.length > 0
        ? transportRoutes.filter((r) => assignedVehicle.routeIds.includes(r.id))
        : transportRoutes;
    const pool = scopedRoutes.length > 0 ? scopedRoutes : transportRoutes;
    const { pickups, drops } = transportBusPointOptions(pool);
    const dropPool = drops.length > 0 ? drops : pickups;
    const point1 = withCurrentBusPointOption(student.busPoint1, pickups);
    const point2 = withCurrentBusPointOption(student.busPoint2, dropPool);
    return {
      point1: point1.options,
      point2: point2.options,
      orphanPickup: point1.orphan,
      orphanDrop: point2.orphan,
    };
  }, [student.busPoint1, student.busPoint2, transportRoutes, assignedVehicle]);

  const matchedClass = useMemo(
    () => classConfigs.find((c) => c.className === student.cls),
    [classConfigs, student.cls],
  );

  const studentTransportFee = useMemo(
    () =>
      resolveTransportFeeForStudent(
        student,
        transportRoutes,
        matchedClass,
        undefined,
        activeFeeTerms,
        transportVehicles,
      ),
    [student, transportRoutes, matchedClass, activeFeeTerms, transportVehicles],
  );

  const openCollectVehicleFee = (target: Student) => {
    navigate(financeViewNav("receive", { search: { studentId: target.id } }));
  };

  const studentNeedsBus =
    student.needsBus === true ||
    Boolean(student.vehicleId) ||
    Boolean(student.busPoint1 || student.busPoint2);

  useEffect(() => {
    setShareToken(student.shareToken ?? "");
  }, [student]);

  // Always pull the latest row from the API so parent Collect updates show even when
  // the school browser still has an older local cache.
  useEffect(() => {
    if (!getApiToken()) return;
    let cancelled = false;
    void apiGetStudent(student.id)
      .then((remote) => {
        if (cancelled) return;
        const merged = normalizeStudent({
          ...student,
          ...remote,
          id: student.id,
        });
        setStudents((prev) => prev.map((s) => (s.id === student.id ? merged : s)));
        upsertStudentInSnapshot(merged);
        setShareToken(merged.shareToken ?? "");
      })
      .catch(() => {
        /* keep cached profile */
      });
    return () => {
      cancelled = true;
    };
    // Re-fetch when opening a different student profile.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only refetch on id change
  }, [student.id, setStudents]);

  const feeStatement = useMemo(
    () =>
      buildStudentFeeStatement({
        student,
        payments: activePayments,
        classes: classConfigs,
        feeTerms: activeFeeTerms,
        transportRoutes,
        transportVehicles,
        academicYear,
        feeBreaks: studentFeeBreaks,
      }),
    [
      student,
      activePayments,
      classConfigs,
      activeFeeTerms,
      transportRoutes,
      transportVehicles,
      academicYear,
      studentFeeBreaks,
    ],
  );
  const studentBreaks = useMemo(
    () => studentFeeBreaksForYear(studentFeeBreaks, student.id, academicYear),
    [studentFeeBreaks, student.id, academicYear],
  );
  const concessionSummary = useMemo(() => concessionSummaryLines(student), [student]);
  const fees = feeStatement;
  const ledger = feeStatement.tuition.ledger;
  const vehicleFees = feeStatement.vehicle;
  const receipts = feeStatement.receipts;
  const documents = useMemo(() => ensureStudentDocuments(student), [student]);
  const docsNormalizedForId = useRef<string | null>(null);

  useEffect(() => {
    if (docsNormalizedForId.current === student.id) return;
    const needsNormalize =
      !Array.isArray(student.documents) ||
      student.documents.length === 0 ||
      DEFAULT_STUDENT_DOCUMENTS.some((def) => !student.documents?.some((d) => d.id === def.id));
    docsNormalizedForId.current = student.id;
    if (!needsNormalize) return;
    const next = { ...student, documents: ensureStudentDocuments(student) };
    // Defer so the profile can paint once before store rewrite.
    startTransition(() => {
      setStudents((prev) => prev.map((s) => (s.id === student.id ? next : s)));
      upsertStudentInSnapshot(next);
    });
  }, [student, setStudents]);

  const handleDownloadParentFeeReport = async () => {
    try {
      await downloadStudentFeeReportPdf({
        student,
        guardian: student.guardian,
        schoolName,
        academicYear,
        statement: feeStatement,
        branding: receiptBrandingFromSchool(schoolDetails, student),
      });
      toast.success("Fee report downloaded", {
        description: "PDF ready to share with parents",
      });
    } catch (err) {
      toast.error("Could not generate fee report", {
        description: err instanceof Error ? err.message : "Download failed",
      });
    }
  };

  const syncStudent = async (updated: Student) => {
    setStudents((prev) => prev.map((s) => (s.id === student.id ? updated : s)));
    upsertStudentInSnapshot(updated);
    try {
      const saved = await apiUpsertStudent(updated);
      const merged = { ...updated, ...saved };
      setStudents((prev) => prev.map((s) => (s.id === student.id ? merged : s)));
      upsertStudentInSnapshot(merged);
      return merged;
    } catch (err) {
      toast.error("Could not save student to server", {
        description: err instanceof Error ? err.message : "Save failed",
      });
      throw err;
    }
  };

  const updateTransport = (patch: {
    needsBus: boolean;
    vehicleId?: string;
    busPoint1?: string;
    busPoint2?: string;
    transportShift?: "morning" | "evening" | "both";
  }) => {
    const updated: Student = {
      ...student,
      needsBus: patch.needsBus,
      vehicleId: patch.needsBus ? emptyToUndefined(patch.vehicleId ?? "") : undefined,
      busPoint1: patch.needsBus ? emptyToUndefined(patch.busPoint1 ?? "") : undefined,
      busPoint2: patch.needsBus ? emptyToUndefined(patch.busPoint2 ?? "") : undefined,
      transportShift: patch.needsBus ? patch.transportShift : undefined,
    };
    if (updated.vehicleId) updated.needsBus = true;
    const fee = resolveTransportFeeForStudent(
      updated,
      transportRoutes,
      matchedClass,
      undefined,
      activeFeeTerms,
      transportVehicles,
    );
    void syncStudent(updated);
    const vehicleName = updated.vehicleId
      ? transportVehicles.find((v) => v.id === updated.vehicleId)?.name
      : undefined;
    const points = [updated.busPoint1, updated.busPoint2].filter(Boolean).join(" · ");
    const canCollect =
      canCollectFees &&
      studentNeedsTransport(updated) &&
      Boolean(fee.amount && fee.amount > 0);
    toast.success("Transport updated", {
      description: canCollect
        ? `Vehicle fee ${formatMoney(fee.amount!)}${vehicleName ? ` · ${vehicleName}` : ""}${points ? ` · ${points}` : ""}`
        : patch.needsBus
          ? [vehicleName, points].filter(Boolean).join(" · ") ||
            "School bus required · pick vehicle and stops"
          : "School bus not required",
      ...(canCollect
        ? {
            action: {
              label: "Collect fee",
              onClick: () => openCollectVehicleFee(updated),
            },
          }
        : {}),
    });
  };

  const persistDocuments = (nextDocs: StaffDocument[], aadhaarOverride?: string) => {
    const aadhaarDoc = nextDocs.find((d) => d.id === "doc-aadhaar");
    const rawAadhaar =
      aadhaarOverride !== undefined ? aadhaarOverride : (aadhaarDoc?.number ?? "");
    const nextAadhaar = aadhaarForStorage(rawAadhaar, student.aadhaar);
    const updated: Student = {
      ...student,
      aadhaar: nextAadhaar,
      documents: nextDocs,
    };
    syncStudent(updated);
  };

  const updateDocumentNumber = (docId: string, number: string) => {
    const nextDocs = documents.map((d) => (d.id === docId ? { ...d, number } : d));
    persistDocuments(nextDocs, docId === "doc-aadhaar" ? number : undefined);
  };

  const updateDocumentAttachments = (docId: string, attachments: StaffDocumentAttachment[]) => {
    const nextDocs = documents.map((d) => (d.id === docId ? { ...d, attachments } : d));
    persistDocuments(nextDocs);
  };

  const attachFiles = async (docId: string, levelId: string, fileList: FileList | null) => {
    if (!fileList?.length) return;
    const doc = documents.find((d) => d.id === docId);
    if (!doc) return;
    const currentCount = doc.attachments?.length ?? 0;
    if (currentCount >= MAX_FILES_PER_DOC) {
      toast.error(`Maximum ${MAX_FILES_PER_DOC} files per document`);
      return;
    }

    const next: StaffDocumentAttachment[] = [...(doc.attachments ?? [])];
    for (const file of Array.from(fileList)) {
      if (next.length >= MAX_FILES_PER_DOC) break;
      if (file.size > MAX_FILE_BYTES) {
        toast.error(`${file.name} is larger than 5 MB`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        if (!dataUrl) {
          toast.error(`Could not read ${file.name}`);
          continue;
        }
        next.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          dataUrl,
          uploadedAt: new Date().toISOString(),
          levelId,
        });
      } catch {
        toast.error(`Could not read ${file.name}`);
      }
    }

    if (next.length === currentCount) return;
    updateDocumentAttachments(docId, next);
    const added = next.length - currentCount;
    toast.success(
      added === 1 ? `${next[next.length - 1].name} attached` : `${added} files attached`,
    );
  };

  const removeAttachment = (docId: string, attachmentId: string) => {
    const doc = documents.find((d) => d.id === docId);
    if (!doc) return;
    updateDocumentAttachments(
      docId,
      doc.attachments.filter((a) => a.id !== attachmentId),
    );
  };

  const docsOnFile = documents.filter((d) => isDocumentComplete(d)).length;
  const docsTotal = documents.length;

  const phoneDigits = (student.phone || "").replace(/[^0-9]/g, "");
  const waDigits = toWhatsAppDigits(student.phone);
  const waHref = waDigits ? `https://wa.me/${waDigits}` : undefined;

  const openBalanceLines = useMemo(() => {
    const fromTuition = ledger
      .filter((row) => row.balance > 0)
      .map((row) => ({
        label: row.periodLabel || row.desc,
        balance: row.balance,
        dueDate: row.due,
        status: row.status,
        charge: row.charge,
        paid: row.paid,
        kind: "academic" as const,
      }));
    const fromVehicle = vehicleFees.applicable
      ? vehicleFees.ledger
          .filter((row) => row.balance > 0)
          .map((row) => ({
            label: row.periodLabel || row.desc,
            balance: row.balance,
            dueDate: row.due,
            status: row.status,
            charge: row.charge,
            paid: row.paid,
            kind: "transport" as const,
          }))
      : [];
    return [...fromTuition, ...fromVehicle];
  }, [ledger, vehicleFees]);

  const whatsAppDueSplit = useMemo(() => {
    const academic = openBalanceLines.filter((line) => line.kind === "academic");
    const transport = openBalanceLines.filter((line) => line.kind === "transport");
    const academicCount = academic.length;
    const transportCount = transport.length;
    const academicDue = academic.reduce((sum, line) => sum + line.balance, 0);
    const transportDue = transport.reduce((sum, line) => sum + line.balance, 0);
    const totalDue = academicDue + transportDue;
    const showTransport = vehicleFees.applicable || transportCount > 0;
    const academicPart = `${academicCount} academic${
      academicCount === 0 ? " (cleared)" : ` · ${formatMoney(academicDue)}`
    }`;
    const transportPart = `${transportCount} transport${
      transportCount === 0 ? " (cleared)" : ` · ${formatMoney(transportDue)}`
    }`;
    const split = showTransport ? `${academicPart} · ${transportPart}` : academicPart;
    const caption = showTransport
      ? `WhatsApp all due: ${academicCount} Academic · ${transportCount} Transport`
      : `WhatsApp all due: ${academicCount} Academic`;
    const title =
      openBalanceLines.length === 0
        ? "No open fee lines to remind"
        : `Remind ${openBalanceLines.length} open line${
            openBalanceLines.length === 1 ? "" : "s"
          }: ${split} · total ${formatMoney(totalDue)}`;
    return {
      academicCount,
      transportCount,
      academicDue,
      transportDue,
      totalDue,
      showTransport,
      caption,
      title,
    };
  }, [openBalanceLines, vehicleFees.applicable]);

  const openCollectAll = () => {
    navigate(financeViewNav("receive", { search: { studentId: student.id } }));
  };

  /** Same pattern as staff Login as / Parents app — open the family app for this student. */
  const openStudentLoginAs = async () => {
    if (loginAsBusy) return;
    setLoginAsBusy(true);
    const returnPath = `${window.location.pathname}${window.location.search}`;
    const sameWindow = isEmbeddedWebView();
    const tab = sameWindow ? null : window.open("", "_blank");
    if (!sameWindow && !tab) {
      toast.message("Opening in this screen", {
        description: "Pop-ups are blocked on this device.",
      });
    }
    try {
      const data = await schoolParents("", student.id);
      const parents = (data.parents ?? []).filter((parent: SchoolParent) =>
        parent.students.some((item) => item.id === student.id),
      );
      const parent = parents.find((p) => p.active) ?? parents[0];
      if (!parent) {
        tab?.close();
        toast.message("No parent account yet", {
          description: "Set one up on the Parents app tab, then use Login as.",
        });
        setActiveTab("parents-app");
        return;
      }
      if (!parent.active) {
        tab?.close();
        toast.error("Parent account is inactive", {
          description: "Activate it on the Parents app tab first.",
        });
        setActiveTab("parents-app");
        return;
      }
      const result = await schoolParentAction({ action: "impersonate", id: parent.id });
      if (!result.token) throw new Error("Could not open the parent app");
      const useSameWindow = sameWindow || !tab;
      stageFamilyPreview({
        token: result.token,
        refreshToken: result.refreshToken,
        name: parent.name || student.guardian || "Parent",
        returnPath: returnPath.startsWith("/tenant") ? returnPath : "/tenant/students",
        sameWindow: useSameWindow,
      });
      if (useSameWindow) {
        toast.success(`Opening ${parent.name || "the parent"}'s family app`);
        window.location.assign("/family");
        return;
      }
      tab.location.replace("/family");
      try {
        tab.opener = null;
      } catch {
        // Exit preview still returns to the school workspace.
      }
      toast.success(`Opening ${parent.name || "the parent"}'s family app`, {
        description: "New tab · your school login stays here",
      });
    } catch (err) {
      clearFamilyPreviewHandoff();
      tab?.close();
      toast.error(err instanceof ApiError ? err.message : "Could not open Login as");
    } finally {
      setLoginAsBusy(false);
    }
  };

  const openBulkWhatsApp = () => {
    if (openBalanceLines.length === 0) {
      toast.error("Nothing due to remind", {
        description: "All fee lines for this year are cleared.",
      });
      return;
    }
    const message = buildBulkFeeReminderWhatsApp({
      guardian: student.guardian,
      studentName: student.name,
      className: student.cls,
      studentId: student.id,
      school: schoolName,
      academicYear,
      lines: openBalanceLines,
    });
    if (!message) {
      toast.error("Could not build WhatsApp message");
      return;
    }
    if (!openWhatsAppShare(message, student.phone)) {
      toast.error("Could not open WhatsApp", {
        description: "Add a guardian phone number or allow pop-ups.",
      });
      return;
    }
    toast.success("Opening WhatsApp", {
      description: `${whatsAppDueSplit.caption.replace("WhatsApp all due: ", "")} · ${formatMoney(
        whatsAppDueSplit.totalDue,
      )}`,
    });
  };

  const openShare = () => {
    void (async () => {
      let token = (student.shareToken ?? shareToken).trim();
      if (!token) token = createStudentShareToken();
      try {
        // Token-only write — a full upsert from a stale cache would wipe parent Collect fields.
        const saved = await apiSetStudentShareToken(student.id, token);
        token = (saved.shareToken ?? token).trim();
        const merged = normalizeStudent({ ...student, ...saved, id: student.id, shareToken: token });
        setStudents((prev) => prev.map((s) => (s.id === student.id ? merged : s)));
        upsertStudentInSnapshot(merged);
      } catch (err) {
        toast.error("Could not save the parent link", {
          description: err instanceof Error ? err.message : "Save failed",
        });
        return;
      }
      if (!token) {
        toast.error("Could not save the parent link");
        return;
      }
      setShareToken(token);
      setShareOpen(true);
    })();
  };

  const updatePhoto = async (photoUrl: string | undefined) => {
    try {
      await syncStudent({ ...student, photoUrl });
      toast.success(
        photoUrl ? `${student.name}'s photo updated` : `${student.name}'s photo removed`,
      );
    } catch {
      // Error toast already shown by syncStudent
    }
  };

  const isActive = isRecordActive(student.active);

  const recordLinks = useMemo(
    () => analyzeStudentRecordLinks(student, activePayments, studentFeeBreaks),
    [student, activePayments, studentFeeBreaks],
  );
  const deleteBlocked = studentHasProtectedHistory(recordLinks);
  const deleteBlockedReason = deleteBlocked
    ? `Cannot move to Recycle Bin — this student has ${describeStudentProtectedHistory(recordLinks)}. Deactivate instead to keep the ledger intact.`
    : undefined;

  const toggleActive = (nextActive: boolean, reason?: string) => {
    const updated = withStudentStatusChange(student, nextActive, reason);
    syncStudent(updated);
    toast.success(nextActive ? `${student.name} reactivated` : `${student.name} deactivated`, {
      description: nextActive
        ? student.id
        : reason?.trim()
          ? `${student.id} · ${reason.trim()}`
          : student.id,
    });
  };

  const deleteStudent = () => {
    if (deleteBlocked) {
      toast.error("Recycle Bin unavailable", {
        description: deleteBlockedReason,
      });
      return;
    }
    const updated = { ...student, deletedAt: new Date().toISOString() };
    setStudents((prev) => prev.map((s) => (s.id === student.id ? updated : s)));
    void apiDeleteStudent(student.id).catch((err) => {
      // Roll back optimistic soft-delete when the server refuses (payments, etc.).
      setStudents((prev) =>
        prev.map((s) => (s.id === student.id ? { ...s, deletedAt: undefined } : s)),
      );
      toast.error("Could not move student to recycle bin", {
        description: err instanceof Error ? err.message : "Delete failed",
      });
    });
    toast.error(`${student.name} moved to recycle bin`, { description: student.id });
    onBack();
  };

  return (
    <div className={cn("flex flex-col gap-4 sm:gap-6", profileBottomPad)}>
      <ShareParentLinkDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        token={shareToken}
        studentName={student.name}
        schoolName={schoolName}
        guardianPhone={student.phone}
        guardianName={student.guardian}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-[#171717] dark:shadow-black/40">
        <div className="h-1 bg-gradient-to-r from-[#0F766E] via-[#115E59] to-[#99F6E4]" />
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-6">
          <div className="flex min-w-0 flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
            <StudentPhotoAvatar student={student} onPhotoChange={updatePhoto} size="lg" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Student profile
              </p>
              <h1 className="mt-1 truncate text-[1.65rem] font-semibold tracking-tight text-slate-950 dark:text-zinc-50 sm:text-[1.85rem]">
                {student.name}
              </h1>
              <p className="mt-1 text-[14px] font-medium text-slate-500">{student.cls}</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600">
                  {student.id}
                </span>
                {student.gender && (
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold",
                      student.gender === "F"
                        ? "bg-[#F0FDFA] text-[#0F766E]"
                        : "bg-slate-900 text-white",
                    )}
                  >
                    {student.gender === "F"
                      ? "Female"
                      : student.gender === "M"
                        ? "Male"
                        : student.gender}
                  </span>
                )}
                <EnrollmentStatusBadge active={isActive} />
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 sm:justify-end">
            <button
              type="button"
              onClick={openShare}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700 shadow-sm transition-colors hover:border-[#99F6E4] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
            >
              <ClipboardList className="h-4 w-4" />
              Collect
            </button>
            <button
              type="button"
              onClick={() => void openStudentLoginAs()}
              disabled={loginAsBusy}
              aria-label={`Login as parent for ${student.name}`}
              title="Open this student's parent family app in a new tab"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-4 text-[13px] font-semibold text-[#0F766E] shadow-sm transition-colors hover:border-[#5EEAD4] hover:bg-[#CCFBF1] disabled:opacity-60"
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
              onClick={() => navigate({ to: "/tenant/students/edit", search: { id: student.id } })}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0F766E] px-4 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#0D9488]"
            >
              <Pencil className="h-4 w-4" />
              Edit Profile
            </button>
          </div>
        </div>
      </section>

      <ProfileDetailTabs tabs={studentTabs} value={activeTab} onValueChange={setActiveTab}>
        <ProfileTabPanel value="profile">
          <div className="grid grid-cols-1 gap-4 sm:gap-5">
            <ProfileDataTable
              title="Personal Information"
              description={`Core identity, contact, and personal details for ${student.name}.`}
              rows={[
                { label: "Guardian", value: student.guardian || EMPTY },
                {
                  label: "Contact Phone",
                  mono: true,
                  value: student.phone ? (
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      <span>{formatPhone(student.phone)}</span>
                      {phoneDigits.length > 0 && (
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const href = telHrefFromPhone(student.phone);
                              if (href) openExternalHref(href);
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm transition-colors hover:border-[#0F766E]/40 hover:bg-[#CCFBF1] hover:text-[#0F766E] dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-200"
                          >
                            <Phone className="h-3 w-3" /> Call
                          </button>
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1 rounded-full bg-[#10B981] px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#059669]"
                            >
                              <MessageCircle className="h-3 w-3" /> WhatsApp
                            </a>
                          )}
                        </span>
                      )}
                    </div>
                  ) : (
                    EMPTY
                  ),
                },
                {
                  label: "Date of Birth",
                  mono: true,
                  value: formatDobDisplay(student.dob) || EMPTY,
                },
                { label: "Email Address", mono: true, value: student.email || EMPTY },
                {
                  label: "Residential Mailing Address",
                  value: student.address ? (
                    <span className="whitespace-pre-line leading-snug text-black/85 dark:text-zinc-200">
                      {student.address}
                    </span>
                  ) : (
                    EMPTY
                  ),
                },
                { label: "Nationality", value: student.nationality || EMPTY },
                { label: "Religion", value: student.religion || EMPTY },
                { label: "Place of Birth", value: student.placeOfBirth || EMPTY },
                { label: "Blood Group", value: student.bloodGroup || EMPTY },
              ]}
            />

            <ProfileDataTable
              title="Family Details"
              description="Parent and guardian information on file."
              rows={[
                { label: "Mother Name", value: student.motherName || EMPTY },
                { label: "Father Occupation", value: student.fatherOccupation || EMPTY },
                { label: "If Guardian Is", value: student.guardianRelation || EMPTY },
                { label: "Guardian Occupation", value: student.guardianOccupation || EMPTY },
              ]}
            />
          </div>
        </ProfileTabPanel>

        <ProfileTabPanel value="academic" forceMount>
          <div className="grid grid-cols-1 gap-4 sm:gap-5">
            <ProfileDataTable
              title="Academic Placement"
              description="Class assignment and school category details."
              rows={[
                {
                  label: "Admission Number",
                  mono: true,
                  value: student.admissionNumber || EMPTY,
                },
                {
                  label: "Class",
                  value: (
                    <span className="inline-flex rounded-full bg-[#CCFBF1] px-3 py-1.5 text-[12px] font-semibold text-black dark:bg-[#0F766E]/35 dark:text-[#5EEAD4]">
                      {student.cls}
                    </span>
                  ),
                },
                { label: "Student Category", value: student.studentCategory || EMPTY },
              ]}
            />

            <StudentYearPlacement student={student} />

            <section className={CARD_FRAME}>
              <h2 className="text-base font-semibold text-black dark:text-zinc-50">Transport</h2>
              <p className="mt-1 text-[12.5px] text-black/50 dark:text-zinc-400">
                Assign a bus, boarding and dropping stops, and shift. Changes save immediately.
              </p>

              <div className="mt-4 space-y-3">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2.5 text-[13px] font-medium text-black dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-100">
                  <Checkbox
                    checked={studentNeedsBus}
                    onCheckedChange={(checked) => {
                      const needsBus = checked === true;
                      updateTransport({
                        needsBus,
                        vehicleId: needsBus ? (student.vehicleId ?? "") : "",
                        busPoint1: needsBus ? (student.busPoint1 ?? "") : "",
                        busPoint2: needsBus ? (student.busPoint2 ?? "") : "",
                        transportShift: needsBus
                          ? student.transportShift || studentTransportFee.shift
                          : undefined,
                      });
                    }}
                  />
                  Requires school bus transport
                </label>

                {studentNeedsBus ? (
                  <div className="space-y-3">
                    <MetaSelect
                      label="Vehicle"
                      value={student.vehicleId ?? ""}
                      editing
                      onChange={(v) =>
                        updateTransport({
                          needsBus: true,
                          vehicleId: v === "__none__" ? "" : v,
                          busPoint1: student.busPoint1 ?? "",
                          busPoint2: student.busPoint2 ?? "",
                          transportShift:
                            student.transportShift || studentTransportFee.shift || "both",
                        })
                      }
                      options={activeVehicles.map((v) => v.name)}
                      optionValues={activeVehicles.map((v) => v.id)}
                      orphanValues={
                        student.vehicleId &&
                        !activeVehicles.some((v) => v.id === student.vehicleId)
                          ? new Set([student.vehicleId])
                          : undefined
                      }
                      placeholder="Select bus"
                      allowNone
                      noneLabel="No vehicle assigned"
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <MetaSelect
                        label="Boarding stop"
                        value={student.busPoint1 ?? ""}
                        editing
                        onChange={(v) =>
                          updateTransport({
                            needsBus: true,
                            vehicleId: student.vehicleId ?? "",
                            busPoint1: v === "__none__" ? "" : v,
                            busPoint2: student.busPoint2 ?? "",
                            transportShift:
                              student.transportShift || studentTransportFee.shift || "both",
                          })
                        }
                        options={busPointOptions.point1}
                        orphanValues={
                          busPointOptions.orphanPickup
                            ? new Set([busPointOptions.orphanPickup])
                            : undefined
                        }
                        placeholder="Select boarding stop"
                        allowNone
                        noneLabel="No boarding stop"
                      />
                      <MetaSelect
                        label="Dropping stop"
                        value={student.busPoint2 ?? ""}
                        editing
                        onChange={(v) =>
                          updateTransport({
                            needsBus: true,
                            vehicleId: student.vehicleId ?? "",
                            busPoint1: student.busPoint1 ?? "",
                            busPoint2: v === "__none__" ? "" : v,
                            transportShift:
                              student.transportShift || studentTransportFee.shift || "both",
                          })
                        }
                        options={busPointOptions.point2}
                        orphanValues={
                          busPointOptions.orphanDrop
                            ? new Set([busPointOptions.orphanDrop])
                            : undefined
                        }
                        placeholder="Select dropping stop"
                        allowNone
                        noneLabel="No dropping stop"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-black/45">
                        Shift
                      </div>
                      <div className="inline-flex w-full items-center rounded-full border border-black/10 bg-white p-1">
                        {(
                          [
                            { key: "morning" as const, label: "Morning" },
                            { key: "evening" as const, label: "Evening" },
                            { key: "both" as const, label: "Both" },
                          ] as const
                        ).map((opt) => {
                          const selected =
                            (student.transportShift || studentTransportFee.shift) === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() =>
                                updateTransport({
                                  needsBus: true,
                                  vehicleId: student.vehicleId ?? "",
                                  busPoint1: student.busPoint1 ?? "",
                                  busPoint2: student.busPoint2 ?? "",
                                  transportShift: opt.key,
                                })
                              }
                              className={cn(
                                "min-h-9 flex-1 rounded-full text-[12px] font-semibold transition-colors",
                                selected
                                  ? "bg-[#0F766E] text-white"
                                  : "text-black/55 hover:bg-black/5",
                              )}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {busPointOptions.orphanPickup || busPointOptions.orphanDrop ? (
                      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-snug text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                        {[busPointOptions.orphanPickup, busPointOptions.orphanDrop]
                          .filter(Boolean)
                          .map((p) => `“${p}”`)
                          .join(" and ")}{" "}
                        {busPointOptions.orphanPickup && busPointOptions.orphanDrop ? "are" : "is"}{" "}
                        saved on this student but{" "}
                        <span className="font-semibold">not on this vehicle&apos;s routes</span>.
                        Pick a stop from the list or attach routes on the vehicle in Settings → Bus
                        Point.
                      </p>
                    ) : null}
                    {student.hasConcession && student.concessionFees?.vehicle?.fullConcession ? (
                      <div className="rounded-xl border border-[#CCFBF1] bg-[#F0FDFA]/70 px-3.5 py-3 text-[12px] leading-relaxed text-[#115E59] dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-100">
                        Bus fee is fully waived. Nothing is collected for transport.
                      </div>
                    ) : studentTransportFee.amount && studentTransportFee.amount > 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA]/70 px-3.5 py-3 dark:border-teal-500/30 dark:bg-teal-950/40">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-black/45 dark:text-teal-200/80">
                            Vehicle fee
                          </div>
                          <div className="mt-0.5 font-mono text-[15px] font-bold text-black dark:text-teal-50">
                            {formatMoney(studentTransportFee.amount)}
                          </div>
                          <div className="mt-0.5 text-[12px] text-black/50 dark:text-zinc-400">
                            {assignedVehicle
                              ? `${assignedVehicle.name} · ${studentTransportFee.shift}`
                              : "Based on assigned pickup / drop route"}
                          </div>
                        </div>
                        {canCollectFees ? (
                          <Button
                            type="button"
                            size="sm"
                            className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
                            onClick={() => openCollectVehicleFee(student)}
                          >
                            Collect fee
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-[12.5px] text-black/50 dark:text-zinc-400">
                    No transport assigned for this student.
                  </p>
                )}
              </div>
            </section>
          </div>
        </ProfileTabPanel>

        <ProfileTabPanel value="attendance">
          <section className={CARD_FRAME}>
            <StudentAttendanceTab student={student} />
          </section>
        </ProfileTabPanel>

        <ProfileTabPanel value="documents">
          <section className={CARD_FRAME}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-black">Identity Documents</h2>
                <p className="mt-1 text-[12.5px] text-black/50">
                  Government ID and supporting records for {student.name}. Attach PDF or image scans
                  directly here.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 rounded-lg bg-slate-50 px-4 py-3 dark:bg-zinc-900/70">
                <FileText className="h-4 w-4 text-black/45" />
                <div className="text-right">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                    On File
                  </div>
                  <div className="font-mono text-lg font-bold text-black">
                    {docsOnFile} / {docsTotal}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {documents.map((doc) => (
                <StudentDocumentCard
                  key={doc.id}
                  doc={doc}
                  onNumberChange={(number) => updateDocumentNumber(doc.id, number)}
                  onAttach={(levelId, files) => {
                    void attachFiles(doc.id, levelId, files);
                  }}
                  onRemoveAttachment={(attachmentId) => removeAttachment(doc.id, attachmentId)}
                />
              ))}
            </div>
          </section>
        </ProfileTabPanel>

        <ProfileTabPanel value="payments" className="space-y-4 sm:space-y-6">
          {parentPayStatus === "off" || parentPayStatus === "unconfigured" ? (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-950/40"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-200" />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-amber-950 dark:text-amber-50">
                    {parentPayStatus === "unconfigured"
                      ? "Online payment is not configured"
                      : "Parent Pay is off"}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-amber-900 dark:text-amber-100">
                    {parentPayStatus === "unconfigured"
                      ? "Pay links stay unavailable until Feezo connects Cashfree for this school."
                      : "Turn on Parent Pay now in Settings → Fee Category to share Pay links."}
                  </p>
                </div>
              </div>
              {parentPayStatus === "off" && canOpenParentPaySettings ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 shrink-0 rounded-full border-amber-300 bg-white px-3 text-[12px] font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-zinc-900 dark:text-amber-50"
                  onClick={() => navigate({ to: "/tenant/settings", search: { tab: "fees" } })}
                >
                  Open Settings
                </Button>
              ) : null}
            </div>
          ) : null}

          <section className={CARD_FRAME}>
            <div>
              <h2 className="text-base font-semibold text-black">Fees Overview</h2>
              {student.hasConcession ? (
                <div className="mt-2 space-y-1">
                  <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                    Fee concession
                  </span>
                  {concessionSummary.length > 0 ? (
                    <p className="text-[12px] leading-relaxed text-slate-600">
                      {concessionSummary.join(" · ")}
                    </p>
                  ) : null}
                  <p
                    className={
                      isMissingConcessionReason(student.concessionReason)
                        ? "text-[12px] font-semibold text-amber-700"
                        : "text-[12px] text-slate-500"
                    }
                  >
                    {concessionReasonText(student.concessionReason)}
                  </p>
                </div>
              ) : null}
            </div>

            {/* 12-col equal split: 3 buttons → col-span-4 each; 4 → col-span-3 each. */}
            <div className="mt-3 grid w-full min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-12 sm:gap-3">
              <Button
                type="button"
                variant="outline"
                className={cn(
                  "h-10 w-full min-w-0 justify-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold sm:text-[13px]",
                  canCollectFees ? "sm:col-span-3" : "sm:col-span-4",
                )}
                onClick={() => setFeeBreaksOpen(true)}
              >
                <CalendarOff className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Manage fee breaks</span>
                {studentBreaks.length > 0 ? (
                  <span className="shrink-0 rounded-full bg-[#CCFBF1] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F766E]">
                    {studentBreaks.length}
                  </span>
                ) : null}
              </Button>
              <Button
                type="button"
                variant="outline"
                className={cn(
                  "h-10 w-full min-w-0 justify-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold sm:text-[13px]",
                  canCollectFees ? "sm:col-span-3" : "sm:col-span-4",
                )}
                onClick={() => void handleDownloadParentFeeReport()}
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Download report</span>
              </Button>
              <span
                title={whatsAppDueSplit.title}
                className={cn(
                  "inline-flex w-full min-w-0",
                  canCollectFees ? "sm:col-span-3" : "sm:col-span-4",
                )}
              >
                <button
                  type="button"
                  disabled={openBalanceLines.length === 0}
                  onClick={openBulkWhatsApp}
                  aria-label={whatsAppDueSplit.title}
                  className="inline-flex h-10 w-full min-w-0 items-center justify-center gap-1.5 rounded-full border border-[#25D366]/40 bg-[#25D366]/10 px-2.5 text-[12px] font-semibold text-[#128C7E] transition-colors hover:bg-[#25D366]/18 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[13px]"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">WhatsApp all due</span>
                  {openBalanceLines.length > 0 ? (
                    <span className="shrink-0 rounded-full bg-[#128C7E]/12 px-1.5 py-px font-mono text-[10px] font-bold tabular-nums">
                      {openBalanceLines.length}
                    </span>
                  ) : null}
                </button>
              </span>
              {canCollectFees ? (
                <Button
                  type="button"
                  className="h-10 w-full min-w-0 justify-center gap-1.5 rounded-full bg-[#0F766E] px-2.5 text-[12px] font-semibold text-white hover:bg-[#0D9488] sm:col-span-3 sm:text-[13px]"
                  onClick={openCollectAll}
                >
                  <Wallet className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Collect now</span>
                </Button>
              ) : null}
            </div>
            {openBalanceLines.length > 0 ? (
              <p
                className="mt-2 text-[11px] leading-snug text-black/55"
                title={whatsAppDueSplit.title}
              >
                {whatsAppDueSplit.caption}
                {whatsAppDueSplit.showTransport && whatsAppDueSplit.academicCount === 0
                  ? " · Academic fees are cleared"
                  : ""}
                {` · ${formatMoney(whatsAppDueSplit.totalDue)}`}
              </p>
            ) : null}

            <div className="mt-4 grid w-full min-w-0 grid-cols-4 items-stretch gap-1.5 sm:mt-5 sm:gap-3">
              <FeeStatBox
                label="Total Fee"
                value={formatMoney(fees.totalFee)}
                icon={Wallet}
                iconClass="text-[#0F766E]"
              />
              <FeeStatBox
                label="Total Paid"
                value={formatMoney(fees.totalPaid)}
                valueClassName="text-[#10B981]"
                icon={CheckCircle2}
                iconClass="text-[#10B981]"
                accentClass="bg-[#CCFBF1]/40"
              />
              <FeeDueBox totalDue={Math.max(0, fees.totalDue - fees.overdueDue)} overdue={false} />
              <FeeOverdueBox overdueDue={fees.overdueDue} />
            </div>
            {vehicleFees.applicable ? (
              <div className="mt-4 rounded-lg border border-[#D1FAE5] bg-[#F0FDFA] px-4 py-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                      Vehicle / Transport
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-black">
                      {vehicleFees.routeLabel ||
                        [vehicleFees.pickup, vehicleFees.drop].filter(Boolean).join(" → ") ||
                        "School bus assigned"}
                    </p>
                    <p className="mt-0.5 text-[12px] text-black/55">
                      {vehicleFees.shift === "morning"
                        ? "Morning shift"
                        : vehicleFees.shift === "evening"
                          ? "Evening shift"
                          : "Both shifts"}
                      {vehicleFees.pickup ? ` · Pickup: ${vehicleFees.pickup}` : ""}
                      {vehicleFees.drop ? ` · Drop: ${vehicleFees.drop}` : ""}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:min-w-[320px]">
                    <div className="rounded-lg bg-white/80 px-3 py-2 text-center dark:bg-zinc-900/50">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                        Payable
                      </div>
                      <div className="mt-0.5 font-mono text-[13px] font-semibold text-black">
                        {formatMoney(vehicleFees.totalFee)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/80 px-3 py-2 text-center dark:bg-zinc-900/50">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                        Paid
                      </div>
                      <div className="mt-0.5 font-mono text-[13px] font-semibold text-[#10B981]">
                        {formatMoney(vehicleFees.totalPaid)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/80 px-3 py-2 text-center dark:bg-zinc-900/50">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                        Due
                      </div>
                      <div className="mt-0.5 font-mono text-[13px] font-semibold text-black">
                        {formatMoney(vehicleFees.totalDue)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          <section className={CARD_FRAME}>
            <FeesTable
              title="Academic Fees"
              subtitle="Tuition and school fee schedule"
              feeKind="tuition"
              ledger={ledger}
              student={student}
              guardian={student.guardian}
              phone={student.phone ?? ""}
              schoolName={schoolName}
              academicYear={academicYear}
              canCollectFees={canCollectFees}
              payLinkBlocked={payLinkBlocked}
              payLinkBlockedReason={payLinkBlockedReason}
            />
          </section>

          {vehicleFees.applicable ? (
            <section className={CARD_FRAME}>
              <FeesTable
                title="Vehicle / Transport Fees"
                subtitle={
                  vehicleFees.routeLabel
                    ? `Route ${vehicleFees.routeLabel} · attendance-based transport charges`
                    : "Transport fee schedule for this student"
                }
                feeKind="vehicle"
                ledger={vehicleFees.ledger}
                student={student}
                guardian={student.guardian}
                phone={student.phone ?? ""}
                schoolName={schoolName}
                academicYear={academicYear}
                canCollectFees={canCollectFees}
                payLinkBlocked={payLinkBlocked}
                payLinkBlockedReason={payLinkBlockedReason}
              />
            </section>
          ) : null}

          <section className={CARD_FRAME}>
            <ReceiptsList
              receipts={receipts}
              student={student}
              guardian={student.guardian}
              phone={student.phone}
              schoolName={schoolName}
              academicYear={academicYear}
            />
          </section>
        </ProfileTabPanel>

        <ProfileTabPanel value="parents-app">
          <StudentParentsAppPanel student={student} />
        </ProfileTabPanel>
      </ProfileDetailTabs>

      <FeeBreaksManageDialog
        open={feeBreaksOpen}
        onOpenChange={setFeeBreaksOpen}
        student={student}
        academicYear={academicYear}
        breaks={studentBreaks}
        allBreaks={studentFeeBreaks}
        setStudentFeeBreaks={setStudentFeeBreaks}
        setStudents={setStudents}
        classes={classConfigs}
        feeTerms={activeFeeTerms}
        transportRoutes={transportRoutes}
        payments={activePayments}
      />

      <ProfileAccountActions
        name={student.name}
        recordId={student.id}
        active={isActive}
        entityLabel="student"
        onToggleActive={toggleActive}
        onDelete={deleteStudent}
        canDelete={!deleteBlocked}
        deleteBlockedReason={deleteBlockedReason}
        requireDeactivateReason
        lastDeactivationReason={student.deactivationReason}
        statusHistory={student.statusHistory}
      />
    </div>
  );
}

function FeeBreaksManageDialog({
  open,
  onOpenChange,
  student,
  academicYear,
  breaks,
  allBreaks,
  setStudentFeeBreaks,
  setStudents,
  classes,
  feeTerms,
  transportRoutes,
  payments,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: Student;
  academicYear: string;
  breaks: StudentFeeBreak[];
  allBreaks: StudentFeeBreak[];
  setStudentFeeBreaks: Dispatch<SetStateAction<StudentFeeBreak[]>>;
  setStudents: Dispatch<SetStateAction<Student[]>>;
  classes: import("@/lib/tenant-store").ClassConfig[];
  feeTerms: import("@/lib/tenant-store").FeeTerm[];
  transportRoutes: import("@/lib/tenant-store").TransportRoute[];
  payments: import("@/lib/tenant-store").Payment[];
}) {
  const [appliesTo, setAppliesTo] = useState<StudentFeeBreakAppliesTo>("both");
  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const periodOptions = useMemo(() => {
    const raw = studentSchedulePeriodOptions({
      student,
      classes,
      feeTerms,
      transportRoutes,
      academicYear,
      kind: appliesTo,
    });
    // When applies-to is both, tuition + vehicle share labels — show each period once.
    const seen = new Set<string>();
    return raw.filter((o) => {
      const key = o.label.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [student, classes, feeTerms, transportRoutes, academicYear, appliesTo]);

  const periodLabels = useMemo(() => periodOptions.map((o) => o.label), [periodOptions]);

  useEffect(() => {
    if (!open) return;
    setAppliesTo("both");
    setSelectedPeriods([]);
    setReason("");
  }, [open, student.id]);

  useEffect(() => {
    setSelectedPeriods((prev) => prev.filter((p) => periodLabels.includes(p)));
  }, [periodLabels]);

  const applyDueToStudent = (nextDue: number) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === student.id ? { ...s, due: Math.max(0, nextDue) } : s)),
    );
  };

  const handleSave = async () => {
    if (selectedPeriods.length === 0) {
      toast.error("Select at least one fee period");
      return;
    }
    const dueAdjustment = -unpaidAmountCoveredByBreak({
      student,
      payments,
      classes,
      feeTerms,
      transportRoutes,
      academicYear,
      appliesTo,
      periods: selectedPeriods,
      feeBreaks: allBreaks,
    });
    setSaving(true);
    try {
      if (getApiToken()) {
        const saved = await apiCreateFeeBreak({
          studentId: student.id,
          academicYear,
          appliesTo,
          periods: selectedPeriods,
          reason: reason.trim() || null,
          dueAdjustment,
        });
        const mapped: StudentFeeBreak = {
          id: saved.id,
          studentId: saved.studentId || student.id,
          academicYear: saved.academicYear || academicYear,
          appliesTo: saved.appliesTo || appliesTo,
          periods:
            Array.isArray(saved.periods) && saved.periods.length ? saved.periods : selectedPeriods,
          reason: saved.reason,
          createdAt: saved.createdAt,
          updatedAt: saved.updatedAt,
        };
        setStudentFeeBreaks((prev) => [mapped, ...prev.filter((b) => b.id !== mapped.id)]);
        if (typeof saved.studentDue === "number") {
          applyDueToStudent(saved.studentDue);
        } else if (dueAdjustment !== 0) {
          applyDueToStudent(student.due + dueAdjustment);
        }
      } else {
        const local: StudentFeeBreak = {
          id: `sfb_${Date.now().toString(36)}`,
          studentId: student.id,
          academicYear,
          appliesTo,
          periods: selectedPeriods,
          reason: reason.trim() || null,
          createdAt: new Date().toISOString(),
        };
        setStudentFeeBreaks((prev) => [local, ...prev]);
        if (dueAdjustment !== 0) {
          applyDueToStudent(student.due + dueAdjustment);
        }
      }
      toast.success("Fee break saved", {
        description: `${selectedPeriods.join(", ")} · ${appliesTo === "both" ? "Tuition & vehicle" : appliesTo === "tuition" ? "Tuition" : "Vehicle"}`,
      });
      setSelectedPeriods([]);
      setReason("");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save fee break");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (breakRow: StudentFeeBreak) => {
    const restoreAmount = unpaidAmountCoveredByBreak({
      student,
      payments,
      classes,
      feeTerms,
      transportRoutes,
      academicYear,
      appliesTo: breakRow.appliesTo,
      periods: breakRow.periods,
      feeBreaks: allBreaks.filter((b) => b.id !== breakRow.id),
    });
    setRemovingId(breakRow.id);
    try {
      if (getApiToken()) {
        const result = await apiDeleteFeeBreak(breakRow.id, {
          dueAdjustment: restoreAmount,
        });
        setStudentFeeBreaks((prev) => prev.filter((b) => b.id !== breakRow.id));
        if (typeof result.studentDue === "number") {
          applyDueToStudent(result.studentDue);
        } else if (restoreAmount !== 0) {
          applyDueToStudent(student.due + restoreAmount);
        }
      } else {
        setStudentFeeBreaks((prev) => prev.filter((b) => b.id !== breakRow.id));
        if (restoreAmount !== 0) {
          applyDueToStudent(student.due + restoreAmount);
        }
      }
      toast.success("Fee break removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove fee break");
    } finally {
      setRemovingId(null);
    }
  };

  const appliesLabel = (v: StudentFeeBreakAppliesTo) =>
    v === "both" ? "Tuition & vehicle" : v === "tuition" ? "Tuition" : "Vehicle";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-xl border border-[#E5E5E5] bg-white p-0 dark:border-white/10 dark:bg-[#171717]">
        <DialogHeader className="border-b border-[#EFEFEF] px-5 py-4 dark:border-white/10">
          <DialogTitle className="text-[18px] font-semibold text-black dark:text-zinc-50">
            Fee breaks
          </DialogTitle>
          <DialogDescription className="mt-1 text-[13px] leading-relaxed text-black/60 dark:text-zinc-400">
            Pause tuition or vehicle fees for selected periods. Broken periods are not collectible
            and never show as overdue for {student.name}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 px-5 py-4">
          {breaks.length > 0 ? (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-black/45">
                Active breaks · {academicYear}
              </div>
              {breaks.map((row) => (
                <div
                  key={row.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2.5 dark:border-white/10 dark:bg-zinc-900/50"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-black dark:text-zinc-100">
                      {row.periods.join(", ")}
                    </div>
                    <div className="mt-0.5 text-[12px] text-black/55 dark:text-zinc-400">
                      {appliesLabel(row.appliesTo)}
                      {row.reason ? ` · ${row.reason}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={removingId === row.id}
                    onClick={() => void handleRemove(row)}
                    aria-label="Remove fee break"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#FECACA] bg-[#FEF2F2] text-[#EF4444] transition-colors hover:bg-[#FEE2E2] disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-[#E5E5E5] bg-[#FAFAFA] px-3 py-4 text-center text-[13px] text-black/55 dark:border-white/10 dark:bg-zinc-900/40 dark:text-zinc-400">
              No fee breaks yet for this year.
            </p>
          )}

          <div className="space-y-3 border-t border-[#EFEFEF] pt-4 dark:border-white/10">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-black/45">
              Add break
            </div>
            <div>
              <div className={META_LABEL}>Applies to</div>
              <Select
                value={appliesTo}
                onValueChange={(v) => setAppliesTo(v as StudentFeeBreakAppliesTo)}
              >
                <SelectTrigger className="mt-1.5 h-10 w-full rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[250] rounded-lg border border-[#E5E5E5] bg-white">
                  <SelectItem value="both">Tuition &amp; vehicle</SelectItem>
                  <SelectItem value="tuition">Tuition only</SelectItem>
                  <SelectItem value="vehicle">Vehicle only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <div className={META_LABEL}>Fee period(s)</div>
              <p className="mt-1 mb-2 text-[12px] text-black/50 dark:text-zinc-400">
                Choose terms and/or months to pause. They will not appear in Fee Collection or
                overdue.
              </p>
              <FeePeriodChecklist
                options={periodOptions}
                selected={selectedPeriods}
                onChange={setSelectedPeriods}
                mode="select"
                disabled={saving}
              />
            </div>

            <div>
              <div className={META_LABEL}>Reason (optional)</div>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Summer break · family travel"
                className="mt-1.5 h-10 rounded-lg border-[#E5E5E5] text-[13px]"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="border-t border-[#EFEFEF] px-5 py-4 dark:border-white/10">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            type="button"
            disabled={saving || selectedPeriods.length === 0}
            className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
            onClick={() => void handleSave()}
          >
            {saving ? "Saving…" : "Save break"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FeeStatBox({
  label,
  value,
  valueClassName,
  icon: Icon = Wallet,
  iconClass = "text-slate-400",
  accentClass,
}: {
  label: string;
  value: string;
  valueClassName?: string;
  icon?: typeof CheckCircle2;
  iconClass?: string;
  accentClass?: string;
}) {
  return (
    <div className={cn(feeStatCardClass, accentClass)}>
      <div className="flex min-w-0 items-start justify-between gap-1 sm:gap-2">
        <div className={feeStatLabelClass} title={label}>
          {label}
        </div>
        <Icon
          className={cn("h-3 w-3 shrink-0 sm:h-4 sm:w-4", iconClass)}
          strokeWidth={2.25}
          aria-hidden
        />
      </div>
      <div className={cn(feeStatValueClass, valueClassName)} title={value}>
        {value}
      </div>
    </div>
  );
}

function FeeDueBox({ totalDue, overdue }: { totalDue: number; overdue: boolean }) {
  const cleared = totalDue <= 0;
  const amount = formatMoney(totalDue);
  const status = cleared ? "[ CLEARED ]" : overdue ? "[ OVERDUE ]" : "[ PENDING ]";
  return (
    <div className={feeStatCardClass}>
      <div className="flex min-w-0 items-start justify-between gap-1 sm:gap-2">
        <div className={feeStatLabelClass}>Total Due</div>
        {cleared ? (
          <CheckCircle2 className="h-3 w-3 shrink-0 text-[#10B981] sm:h-4 sm:w-4" aria-hidden />
        ) : (
          <AlertTriangle className="h-3 w-3 shrink-0 text-[#F59E0B] sm:h-4 sm:w-4" aria-hidden />
        )}
      </div>
      <div className="min-w-0">
        <div className={feeStatValueClass} title={amount}>
          {amount}
        </div>
        <span
          className={cn(
            feeStatBadgeClass,
            cleared
              ? "bg-[#0F172A] text-[#10B981]"
              : overdue
                ? "bg-[#0F172A] text-[#EF4444]"
                : "bg-[#0F172A] text-[#F59E0B]",
          )}
          title={status}
        >
          {status}
        </span>
      </div>
    </div>
  );
}

function FeeOverdueBox({ overdueDue }: { overdueDue: number }) {
  const active = overdueDue > 0;
  const amount = formatMoney(overdueDue);
  const status = active ? "[ OVERDUE ]" : "[ NONE ]";
  return (
    <div
      className={cn(
        feeStatCardClass,
        active
          ? "border-transparent bg-[#EF4444] text-white shadow-[0_10px_30px_-12px_rgba(239,68,68,0.38)] dark:bg-[#EF4444]"
          : undefined,
      )}
    >
      <div className="flex min-w-0 items-start justify-between gap-1 sm:gap-2">
        <div className={cn(feeStatLabelClass, active && "text-white/80 dark:text-white/80")}>
          Over Due
        </div>
        <AlertTriangle
          className={cn("h-3 w-3 shrink-0 sm:h-4 sm:w-4", active ? "text-white" : "text-[#EF4444]")}
          aria-hidden
        />
      </div>
      <div className="min-w-0">
        <div className={cn(feeStatValueClass, active && "text-white dark:text-white")} title={amount}>
          {amount}
        </div>
        <span
          className={cn(
            feeStatBadgeClass,
            active ? "bg-[#0F172A] text-[#EF4444]" : "bg-[#0F172A] text-[#10B981]",
          )}
          title={status}
        >
          {status}
        </span>
      </div>
    </div>
  );
}

function MetaSelect({
  label,
  value,
  editing,
  onChange,
  options,
  optionValues,
  orphanValues,
  placeholder,
  allowNone = false,
  noneLabel = "None",
}: {
  label: string;
  value: string;
  editing: boolean;
  onChange: (value: string) => void;
  options: string[];
  /** When set, paired 1:1 with options as SelectItem values (e.g. vehicle ids). */
  optionValues?: string[];
  /** Values kept only because they are saved on the student — not route endpoints. */
  orphanValues?: Set<string>;
  placeholder?: string;
  allowNone?: boolean;
  noneLabel?: string;
}) {
  const values = optionValues ?? options;
  const labelFor = (id: string) => {
    if (!optionValues) return id;
    const idx = optionValues.indexOf(id);
    return idx >= 0 ? options[idx] ?? id : id;
  };
  const known = values.includes(value) || Boolean(value && orphanValues?.has(value));
  const resolved =
    value && known
      ? value
      : allowNone && !value
        ? "__none__"
        : value || undefined;

  return (
    <div>
      <div className={META_LABEL}>{label}</div>
      <div className="mt-1.5">
        {editing ? (
          <Select value={resolved} onValueChange={onChange}>
            <SelectTrigger className="h-9 w-full rounded-lg border-[#E5E5E5] bg-white text-[13px]">
              <SelectValue placeholder={placeholder ?? "Select…"} />
            </SelectTrigger>
            <SelectContent
              position="popper"
              className="z-[250] rounded-lg border border-[#E5E5E5] bg-white"
            >
              {allowNone && (
                <SelectItem value="__none__" className="text-slate-500">
                  {noneLabel}
                </SelectItem>
              )}
              {values.map((itemValue, index) => {
                const optionLabel = options[index] ?? itemValue;
                return (
                  <SelectItem key={itemValue} value={itemValue}>
                    {orphanValues?.has(itemValue) ? (
                      <span>
                        {optionLabel}
                        <span className="ml-1 text-[11px] font-medium text-amber-700">
                          · not in fleet
                        </span>
                      </span>
                    ) : (
                      optionLabel
                    )}
                  </SelectItem>
                );
              })}
              {value && !values.includes(value) && orphanValues?.has(value) ? (
                <SelectItem value={value}>
                  {labelFor(value)}
                  <span className="ml-1 text-[11px] font-medium text-amber-700">· not in fleet</span>
                </SelectItem>
              ) : null}
            </SelectContent>
          </Select>
        ) : (
          <div className="text-[14px] font-medium text-black">
            {value?.trim() ? labelFor(value) : "—"}
          </div>
        )}
      </div>
    </div>
  );
}

function MetaField({
  label,
  value,
  editing,
  onChange,
  placeholder,
  mono,
  multiline,
  date,
}: {
  label: string;
  value: string;
  editing: boolean;
  onChange: (v: string) => void;
  placeholder?: string;
  mono?: boolean;
  multiline?: boolean;
  date?: boolean;
}) {
  return (
    <div>
      <div className={META_LABEL}>{label}</div>
      <div className="mt-1.5">
        {editing ? (
          date ? (
            <DatePicker
              value={value}
              onChange={onChange}
              placeholder={placeholder ?? "Pick a date"}
              valueFormat="iso"
              variant="pill"
              purpose="birth"
              max={todayISO()}
              className="h-9 bg-white"
            />
          ) : multiline ? (
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              rows={3}
              className="min-h-[72px] w-full resize-y rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-[13px] text-black shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
            />
          ) : (
            <Input
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              className={cn("h-9 bg-white text-[13px]", mono && "font-mono")}
            />
          )
        ) : (
          <div
            className={cn(
              "text-[14px] font-medium",
              mono && "font-mono",
              multiline
                ? "whitespace-pre-line leading-snug text-black/85 dark:text-zinc-200"
                : "text-black dark:text-zinc-100",
            )}
          >
            {value || <span className="font-normal text-black/40 dark:text-zinc-500">—</span>}
          </div>
        )}
      </div>
    </div>
  );
}

function buildOverdueWhatsAppHref({
  phone,
  guardian,
  studentName,
  studentId,
  studentClass,
  schoolName,
  academicYear,
  row,
}: {
  phone: string;
  guardian: string;
  studentName: string;
  studentId: string;
  studentClass?: string;
  schoolName: string;
  academicYear: string;
  row: LedgerRow;
}) {
  const digits = toWhatsAppDigits(phone);
  if (!digits) return null;
  const message = buildFeeReminderWhatsApp({
    guardian,
    studentName,
    studentId,
    className: studentClass,
    school: schoolName,
    amount: row.balance,
    dueDate: row.due,
    feesStatus: row.status,
    academicYear,
    feeLabel: row.desc,
    charge: row.charge,
    paid: row.paid,
  });
  if (!message) return null;
  return buildWhatsAppShareUrl(message, digits);
}

function OverdueWhatsAppButton({
  href,
  compact,
  label = "Remind",
}: {
  href: string | null;
  compact?: boolean;
  label?: string;
}) {
  if (!href) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toast.error("No contact phone on file", {
            description: "Add a guardian phone number to send WhatsApp reminders.",
          });
        }}
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-[#25D366]/35 bg-[#25D366]/10 font-semibold text-[#128C7E] transition-colors hover:bg-[#25D366]/18",
          compact ? "px-2 py-1 text-[10px]" : "px-2.5 py-1 text-[11px]",
        )}
      >
        <MessageCircle className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
        {label}
      </button>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-[#25D366]/35 bg-[#25D366]/10 font-semibold text-[#128C7E] transition-colors hover:bg-[#25D366]/18",
        compact ? "px-2 py-1 text-[10px]" : "px-2.5 py-1 text-[11px]",
      )}
    >
      <MessageCircle className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {label}
    </a>
  );
}

type ParentPayCheckoutStatus = "loading" | "available" | "off" | "unconfigured" | "unknown";

function parentPayBlocksLinks(status: ParentPayCheckoutStatus): boolean {
  return status === "loading" || status === "off" || status === "unconfigured";
}

function parentPayBlockedReason(status: ParentPayCheckoutStatus): string {
  if (status === "loading") return "Checking online payment…";
  if (status === "unconfigured") {
    return "Online payment is not configured. Ask Feezo support to connect Cashfree.";
  }
  if (status === "off") {
    return "Parent Pay is off. Turn it on in Settings → Fee Category to share Pay links.";
  }
  return "";
}

function FeePayLinkButton({
  busy,
  compact,
  disabled,
  title,
  onClick,
}: {
  busy?: boolean;
  compact?: boolean;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
}) {
  const blocked = Boolean(disabled) && !busy;
  return (
    <span title={blocked ? title : undefined} className="inline-flex">
      <button
        type="button"
        disabled={busy || disabled}
        title={!blocked ? title : undefined}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-[#99F6E4] bg-[#F0FDFA] font-semibold text-[#0F766E] transition-colors hover:bg-[#CCFBF1] disabled:cursor-not-allowed disabled:opacity-50",
          compact ? "px-2 py-1 text-[10px]" : "px-2.5 py-1 text-[11px]",
        )}
      >
        {busy ? (
          <Loader2 className={cn("animate-spin", compact ? "h-3 w-3" : "h-3.5 w-3.5")} />
        ) : (
          <Link2 className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
        )}
        Pay link
      </button>
    </span>
  );
}

function feeLineKey(row: LedgerRow, index: number): string {
  return `${row.periodLabel || row.desc}|${row.due}|${row.charge}|${index}`;
}

function FeesTable({
  ledger,
  student,
  guardian,
  phone,
  schoolName,
  academicYear,
  feeKind = "tuition",
  title = "Fees Details",
  subtitle,
  canCollectFees = true,
  payLinkBlocked = false,
  payLinkBlockedReason = "",
}: {
  ledger: LedgerRow[];
  student: Student;
  guardian: string;
  phone: string;
  schoolName: string;
  academicYear: string;
  feeKind?: "tuition" | "vehicle";
  title?: string;
  subtitle?: string;
  /** False for teachers / staff without Finance — hide Collect actions. */
  canCollectFees?: boolean;
  /** True while checkout status is loading, or Parent Pay / Cashfree is unavailable. */
  payLinkBlocked?: boolean;
  payLinkBlockedReason?: string;
}) {
  const navigate = useNavigate();
  const [selectedRow, setSelectedRow] = useState<LedgerRow | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [openScope, setOpenScope] = useState<"overdue" | "due" | "all">("all");
  const [payLinkBusyKey, setPayLinkBusyKey] = useState<string | null>(null);
  const paidPct =
    selectedRow && selectedRow.charge > 0
      ? Math.round((selectedRow.paid / selectedRow.charge) * 100)
      : 0;

  const openRows = useMemo(
    () =>
      ledger
        .map((row, index) => ({ row, index, key: feeLineKey(row, index) }))
        .filter(({ row }) => row.balance > 0),
    [ledger],
  );

  const overdueRows = useMemo(
    () => openRows.filter(({ row }) => row.status === "Overdue"),
    [openRows],
  );
  const dueRows = useMemo(
    () => openRows.filter(({ row }) => row.status !== "Overdue"),
    [openRows],
  );
  const scopedRows = openScope === "overdue" ? overdueRows : openScope === "due" ? dueRows : openRows;

  useEffect(() => {
    const valid = new Set(openRows.map(({ key }) => key));
    setSelectedKeys((prev) => {
      const next = new Set([...prev].filter((key) => valid.has(key)));
      return next.size === prev.size ? prev : next;
    });
  }, [openRows]);

  useEffect(() => {
    if (openScope === "overdue" && overdueRows.length === 0 && dueRows.length > 0) {
      setOpenScope("due");
    } else if (openScope === "due" && dueRows.length === 0 && overdueRows.length > 0) {
      setOpenScope("overdue");
    }
  }, [openScope, overdueRows.length, dueRows.length]);

  const overdueHref = (row: LedgerRow) =>
    buildOverdueWhatsAppHref({
      phone,
      guardian,
      studentName: student.name,
      studentId: student.id,
      studentClass: student.cls,
      schoolName,
      academicYear,
      row,
    });

  /** Reminders / collect for any open balance — Due, Partially Paid, Overdue (not Paid). */
  const showFeeReminder = (row: LedgerRow) => row.balance > 0;

  const openCollectRows = (rows: LedgerRow[]) => {
    const targets = rows.filter((row) => row.balance > 0);
    if (targets.length === 0) {
      toast.error("Nothing to collect", {
        description: "No open balance in this group.",
      });
      return;
    }
    const periods = targets
      .map((row) => (row.periodLabel || row.desc).trim())
      .filter(Boolean);
    navigate(
      financeViewNav("receive", {
        search: {
          studentId: student.id,
          feeKind,
          ...(periods.length ? { periods: periods.join(",") } : {}),
        },
      }),
    );
  };

  const openCollectNow = (row: LedgerRow) => openCollectRows([row]);

  const toggleKey = (key: string, on: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const scopedSelected =
    scopedRows.length > 0 && scopedRows.every(({ key }) => selectedKeys.has(key));

  const toggleScoped = (on: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const { key } of scopedRows) {
        if (on) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  };

  const sendBulkWhatsApp = (rows: LedgerRow[], label?: string) => {
    const lines = rows
      .filter((row) => row.balance > 0)
      .map((row) => ({
        label: row.periodLabel || row.desc,
        balance: row.balance,
        dueDate: row.due,
        status: row.status,
        charge: row.charge,
        paid: row.paid,
      }));
    if (lines.length === 0) {
      toast.error("No fee lines to remind", {
        description: label ? `Nothing in ${label}.` : "Select lines with a balance.",
      });
      return;
    }
    const message = buildBulkFeeReminderWhatsApp({
      guardian,
      studentName: student.name,
      className: student.cls,
      studentId: student.id,
      school: schoolName,
      academicYear,
      lines,
    });
    if (!message) {
      toast.error("Could not build WhatsApp message");
      return;
    }
    if (!openWhatsAppShare(message, phone)) {
      toast.error("Could not open WhatsApp", {
        description: "Add a guardian phone number or allow pop-ups.",
      });
      return;
    }
    toast.success("Opening WhatsApp reminder", {
      description: `${lines.length} ${label ?? "fee line"}${lines.length === 1 ? "" : "s"} · no payment link`,
    });
  };

  const sharePayLink = async (rows: LedgerRow[], busyKey: string, label?: string) => {
    if (payLinkBusyKey) return;
    if (payLinkBlocked) {
      toast.error(payLinkBlockedReason || "Online payment is unavailable");
      return;
    }
    const lines = rows
      .filter((row) => row.balance > 0)
      .map((row) => ({
        label: (row.periodLabel || row.desc).trim() || "Fee",
        balance: row.balance,
      }));
    if (lines.length === 0) {
      toast.error("Nothing to share", {
        description: label ? `No open balance in ${label}.` : "Select lines with a balance.",
      });
      return;
    }
    setPayLinkBusyKey(busyKey);
    try {
      const result = await shareFeePayLinkWhatsApp({
        studentId: student.id,
        studentName: student.name,
        className: student.cls,
        guardian,
        phone,
        schoolName,
        academicYear,
        lines,
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(
        result.via === "whatsapp" ? "Opening WhatsApp payment link" : "Payment message copied",
        {
          description: `${formatMoney(result.amount)} · ${lines.length} line${
            lines.length === 1 ? "" : "s"
          } · Cashfree link`,
        },
      );
    } finally {
      setPayLinkBusyKey(null);
    }
  };

  const selectedScopedRows = scopedRows
    .filter(({ key }) => selectedKeys.has(key))
    .map(({ row }) => row);
  const actionRows = selectedScopedRows.length > 0 ? selectedScopedRows : scopedRows.map(({ row }) => row);
  const actionLabel =
    openScope === "overdue" ? "overdue" : openScope === "due" ? "due" : "open";
  const actionSuffix = selectedScopedRows.length > 0 ? "selected" : actionLabel;
  const actionTotal = actionRows.reduce((sum, row) => sum + row.balance, 0);
  const scopeTotal = scopedRows.reduce((sum, { row }) => sum + row.balance, 0);
  const bulkBusy = payLinkBusyKey === "bulk";

  return (
    <>
      <div>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-black">{title}</h2>
            <div className="mt-1 text-[12px] text-black/55">
              {subtitle ?? `Statement ledger sheet · ${ledger.length} line items on file`}
            </div>
          </div>
          <span className="w-fit rounded-full border border-[#E5E5E5] bg-[#F4F4F5] px-2.5 py-1 font-mono text-[10.5px] font-medium text-black/65">
            AY {academicYear}
          </span>
        </div>

        {openRows.length > 0 ? (
          <div className="mb-3 space-y-2.5 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "overdue" as const, label: "Overdue", count: overdueRows.length, tone: "danger" },
                  { id: "due" as const, label: "Due", count: dueRows.length, tone: "warn" },
                  { id: "all" as const, label: "All open", count: openRows.length, tone: "neutral" },
                ] as const
              ).map((scope) => {
                const active = openScope === scope.id;
                const disabled = scope.count === 0;
                return (
                  <button
                    key={scope.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setOpenScope(scope.id);
                      setSelectedKeys(new Set());
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-35",
                      active && scope.tone === "danger" && "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
                      active && scope.tone === "warn" && "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
                      active && scope.tone === "neutral" && "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]",
                      !active &&
                        "border-[#E5E5E5] bg-white text-black/60 hover:border-black/20 hover:text-black",
                    )}
                  >
                    {scope.label}
                    <span className="font-mono text-[10px] tabular-nums">{scope.count}</span>
                  </button>
                );
              })}
              <span className="ml-auto font-mono text-[11px] font-semibold tabular-nums text-black/55">
                {formatMoney(scopeTotal)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEFEF] pt-2.5">
              <label className="inline-flex items-center gap-2 text-[12px] font-medium text-black/65">
                <Checkbox
                  checked={scopedSelected}
                  onCheckedChange={(v) => toggleScoped(v === true)}
                  aria-label={`Select ${actionLabel} fee lines`}
                />
                {selectedScopedRows.length > 0
                  ? `${selectedScopedRows.length} selected`
                  : `Select ${actionLabel} (${scopedRows.length})`}
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={actionRows.length === 0 || Boolean(payLinkBusyKey)}
                  onClick={() => sendBulkWhatsApp(actionRows, actionLabel)}
                  title="WhatsApp fee reminder — no payment link"
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[#25D366]/35 bg-[#25D366]/10 px-2.5 text-[11px] font-semibold text-[#128C7E] transition-colors hover:bg-[#25D366]/18 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Remind {actionSuffix}
                </button>
                <span
                  title={
                    payLinkBlocked && payLinkBlockedReason
                      ? payLinkBlockedReason
                      : `Share Cashfree payment link for ${formatMoney(actionTotal)}`
                  }
                  className="inline-flex"
                >
                  <button
                    type="button"
                    disabled={actionRows.length === 0 || Boolean(payLinkBusyKey) || payLinkBlocked}
                    onClick={() => void sharePayLink(actionRows, "bulk", actionLabel)}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2.5 text-[11px] font-semibold text-[#0F766E] transition-colors hover:bg-[#CCFBF1] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {bulkBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    Pay link {actionSuffix}
                  </button>
                </span>
                {canCollectFees ? (
                  <Button
                    type="button"
                    disabled={actionRows.length === 0 || Boolean(payLinkBusyKey)}
                    className="h-8 rounded-full bg-[#0F766E] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0D9488] disabled:opacity-40"
                    onClick={() => openCollectRows(actionRows)}
                    title="Record Bank / Cash / Online in Finance"
                  >
                    <Wallet className="mr-1 h-3.5 w-3.5" />
                    Collect {actionSuffix}
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {ledger.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] px-4 py-10 text-center">
            <p className="text-[13px] font-medium text-black/70">No fee lines for this year</p>
            <p className="mt-1 text-[12px] text-black/45">
              Charges appear from class tier fees and student receipts posted in {academicYear}.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2.5 md:hidden">
              {ledger.map((r, i) => {
                const key = feeLineKey(r, i);
                const canSelect = showFeeReminder(r);
                return (
                <div
                  key={i}
                  className="w-full rounded-lg border border-[#EFEFEF] bg-[#FAFAFA] p-3.5 text-left transition-colors hover:border-black/15 hover:bg-[#F4F4F5]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      {canSelect ? (
                        <div
                          className="pt-0.5"
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <Checkbox
                            checked={selectedKeys.has(key)}
                            onCheckedChange={(v) => toggleKey(key, v === true)}
                            aria-label={`Select ${r.desc}`}
                          />
                        </div>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setSelectedRow(r)}
                        aria-label={`View details for ${r.desc}`}
                        className="min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                      >
                        <div className="truncate text-[14px] font-semibold text-black">{r.desc}</div>
                        <div className="mt-1 font-mono text-[11px] text-black/45">{r.date}</div>
                      </button>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <StatusBadge status={r.status} />
                      {canSelect ? (
                        <div className="flex flex-wrap justify-end gap-1">
                          <OverdueWhatsAppButton href={overdueHref(r)} compact />
                          <FeePayLinkButton
                            compact
                            busy={payLinkBusyKey === key}
                            disabled={payLinkBlocked}
                            title={payLinkBlocked ? payLinkBlockedReason : undefined}
                            onClick={() => void sharePayLink([r], key)}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                        Due Date
                      </div>
                      <div className="mt-0.5 font-mono text-[12px] text-black/70">{r.due}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                        Charge
                      </div>
                      <div className="mt-0.5 font-mono text-[12px] text-black">
                        {formatMoney(r.charge)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                        Paid
                      </div>
                      <div className="mt-0.5 font-mono text-[12px] font-medium text-black">
                        {formatMoney(r.paid)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
                        Balance
                      </div>
                      <div
                        className={`mt-0.5 font-mono text-[12px] ${
                          r.balance === 0 ? "text-black/40" : "font-semibold text-black"
                        }`}
                      >
                        {formatMoney(r.balance)}
                      </div>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr>
                    <th className="border-b border-[#E5E5E5] w-10 pb-4 pl-1 pr-2">
                      <span className="sr-only">Select</span>
                    </th>
                    <th className="border-b border-[#E5E5E5] pb-4 pr-4 text-[11px] font-semibold uppercase tracking-wider text-black/45">
                      Date
                    </th>
                    <th className="border-b border-[#E5E5E5] px-4 pb-4 text-[11px] font-semibold uppercase tracking-wider text-black/45">
                      Description
                    </th>
                    <th className="border-b border-[#E5E5E5] px-4 pb-4 text-[11px] font-semibold uppercase tracking-wider text-black/45">
                      Due Date
                    </th>
                    <th className="border-b border-[#E5E5E5] px-4 pb-4 text-right text-[11px] font-semibold uppercase tracking-wider text-black/45">
                      Charge Amount
                    </th>
                    <th className="border-b border-[#E5E5E5] px-4 pb-4 text-right text-[11px] font-semibold uppercase tracking-wider text-black/45">
                      Paid Amount
                    </th>
                    <th className="border-b border-[#E5E5E5] px-4 pb-4 text-right text-[11px] font-semibold uppercase tracking-wider text-black/45">
                      Balance
                    </th>
                    <th className="border-b border-[#E5E5E5] pb-4 pl-4 pr-1 text-[11px] font-semibold uppercase tracking-wider text-black/45">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((r, i) => {
                    const key = feeLineKey(r, i);
                    const canSelect = showFeeReminder(r);
                    return (
                    <tr
                      key={i}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedRow(r)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedRow(r);
                        }
                      }}
                      aria-label={`View details for ${r.desc}`}
                      className="cursor-pointer border-b border-[#F0F0F0] transition-colors last:border-b-0 hover:bg-[#F4F4F5] focus-visible:bg-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E]"
                    >
                      <td
                        className="py-4 pl-1 pr-2"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        {canSelect ? (
                          <Checkbox
                            checked={selectedKeys.has(key)}
                            onCheckedChange={(v) => toggleKey(key, v === true)}
                            aria-label={`Select ${r.desc}`}
                          />
                        ) : (
                          <span className="inline-block w-4" />
                        )}
                      </td>
                      <td className="py-4 pr-4 font-mono text-[13px] text-black/55">
                        {r.date}
                      </td>
                      <td className="px-4 py-4 text-[13px] font-medium text-black">{r.desc}</td>
                      <td className="px-4 py-4 font-mono text-[13px] text-black/55">{r.due}</td>
                      <td className="px-4 py-4 text-right font-mono text-[13px] text-black/75">
                        {formatMoney(r.charge)}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-[13px] font-medium text-black">
                        {formatMoney(r.paid)}
                      </td>
                      <td
                        className={`px-4 py-4 text-right font-mono text-[13px] ${
                          r.balance === 0 ? "text-black/40" : "text-black"
                        }`}
                      >
                        {formatMoney(r.balance)}
                      </td>
                      <td className="py-4 pl-4 pr-1">
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusBadge status={r.status} />
                          {canSelect ? (
                            <div className="flex flex-wrap gap-1">
                              <OverdueWhatsAppButton href={overdueHref(r)} compact />
                              <FeePayLinkButton
                                compact
                                busy={payLinkBusyKey === key}
                                disabled={payLinkBlocked}
                                title={payLinkBlocked ? payLinkBlockedReason : undefined}
                                onClick={() => void sharePayLink([r], key)}
                              />
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <Dialog open={Boolean(selectedRow)} onOpenChange={(open) => !open && setSelectedRow(null)}>
        <DialogContent className="max-w-md rounded-xl border border-[#E5E5E5] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-[24px] font-semibold text-black">
              Fee Line Detail
            </DialogTitle>
            <DialogDescription className="text-[13px] text-black/55">
              Full statement entry for the selected ledger row.
            </DialogDescription>
          </DialogHeader>

          {selectedRow && (
            <div className="mt-2 space-y-3">
              <div className="rounded-lg bg-[#F4F4F5] p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-black/50">
                  Description
                </div>
                <div className="mt-1 text-[18px] font-semibold text-black">{selectedRow.desc}</div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusBadge status={selectedRow.status} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <DetailField label="Posted Date" value={selectedRow.date} mono />
                <DetailField label="Due Date" value={selectedRow.due} mono />
                <DetailField label="Charge Amount" value={formatMoney(selectedRow.charge)} mono />
                <DetailField label="Paid Amount" value={formatMoney(selectedRow.paid)} mono />
                <DetailField label="Balance Due" value={formatMoney(selectedRow.balance)} mono />
                <DetailField label="Collection" value={`${paidPct}% collected`} />
              </div>

              <div className="rounded-lg border border-[#E5E5E5] p-3">
                <div className="flex items-center justify-between text-[11px] text-black/55">
                  <span>Payment progress</span>
                  <span className="font-mono text-black">{paidPct}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F4F4F5]">
                  <div
                    className="h-full rounded-full bg-[#0F766E] transition-all"
                    style={{ width: `${paidPct}%` }}
                  />
                </div>
              </div>

              {showFeeReminder(selectedRow) ? (
                <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
                  <div className="flex w-full flex-wrap justify-center gap-2">
                    <OverdueWhatsAppButton href={overdueHref(selectedRow)} />
                    <FeePayLinkButton
                      busy={payLinkBusyKey === "detail"}
                      disabled={payLinkBlocked}
                      title={payLinkBlocked ? payLinkBlockedReason : undefined}
                      onClick={() => void sharePayLink([selectedRow], "detail")}
                    />
                  </div>
                  {canCollectFees ? (
                    <Button
                      type="button"
                      className="h-10 w-full rounded-full bg-[#0F766E] px-4 text-[13px] font-semibold text-white hover:bg-[#0D9488] sm:w-auto"
                      onClick={() => openCollectNow(selectedRow)}
                    >
                      <Wallet className="mr-1.5 h-4 w-4" />
                      Collect in Finance
                    </Button>
                  ) : null}
                </DialogFooter>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function DetailField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-[#E5E5E5] p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-black/45">
        {label}
      </div>
      <div className={cn("mt-1 text-[12px] text-black", mono && "font-mono")}>{value}</div>
    </div>
  );
}

function ReceiptsList({
  receipts,
  student,
  guardian,
  phone,
  schoolName,
  academicYear,
}: {
  receipts: Receipt[];
  student: Student;
  guardian: string;
  phone?: string;
  schoolName: string;
  academicYear: string;
}) {
  const { schoolDetails } = useTenantStore();
  const [sendingId, setSendingId] = useState<string | null>(null);

  const handleDownload = async (r: Receipt) => {
    try {
      await downloadReceiptPdf(
        {
          id: r.id,
          name: student.name,
          cat: r.cat || "Fee Payment",
          mode: r.mode,
          amount: r.amount,
          time: r.date,
          className: student.cls,
          feePeriod: r.period,
          payerType: "student",
        },
        schoolName,
        academicYear,
        receiptBrandingFromSchool(schoolDetails, student),
      );
      toast.success(`Receipt ${r.id} downloaded`, {
        description: `PDF saved · ${formatMoney(r.amount)}`,
      });
    } catch {
      toast.error(`Could not download receipt ${r.id}`, {
        description: "Try again or check your browser download settings",
      });
    }
  };

  const handlePrint = async (r: Receipt) => {
    try {
      await downloadReceiptPdf(
        {
          id: r.id,
          name: student.name,
          cat: r.cat || "Fee Payment",
          mode: r.mode,
          amount: r.amount,
          time: r.date,
          className: student.cls,
          feePeriod: r.period,
          payerType: "student",
        },
        schoolName,
        academicYear,
        receiptBrandingFromSchool(schoolDetails, student),
        "print",
      );
      toast.success("Print dialog opened");
    } catch {
      toast.error(`Could not print receipt ${r.id}`, {
        description: "Try again or check your browser print settings",
      });
    }
  };

  const handleSend = async (r: Receipt) => {
    const number = toNotifyWhatsAppNumber(phone);
    const message = buildFeeReceiptWhatsApp({
      school: schoolName,
      guardian,
      studentName: student.name,
      className: student.cls,
      studentId: student.id,
      receiptNo: r.id,
      amount: r.amount,
      mode: r.mode,
      date: r.date,
      academicYear,
      category: r.cat,
    });

    const payment = {
      id: r.id,
      name: student.name,
      cat: r.cat || "Fee Payment",
      mode: r.mode,
      amount: r.amount,
      time: r.date,
      className: student.cls,
      feePeriod: r.period,
      payerType: "student" as const,
    };

    setSendingId(r.id);
    try {
      const { blob, filename } = await buildReceiptPdfBlob(
        payment,
        schoolName,
        academicYear,
        receiptBrandingFromSchool(schoolDetails, student),
      );
      const result = await sharePdfViaWhatsApp({
        blob,
        filename,
        message,
        phone,
        downloadFallback: downloadBlobFile,
      });
      if (result === "shared") {
        toast.success(`Receipt ${r.id} shared`, {
          description: number ? `WhatsApp · ${phone}` : "Pick a chat",
        });
      } else if (result === "whatsapp") {
        toast.success("Opening WhatsApp", {
          description: "Receipt PDF downloaded — attach it in the chat",
        });
      } else if (result === "copied") {
        toast.success("PDF downloaded · message copied", {
          description: "Paste into WhatsApp and attach the PDF",
        });
      } else if (result !== "aborted") {
        // Last resort: API text send when share/open failed but phone exists
        if (number) {
          const apiResult = await sendWhatsAppNotify({ numbers: [number], message });
          if (!apiResult.ok) {
            toast.error(`Could not send receipt ${r.id}`, {
              description: apiResult.body.slice(0, 180) || `HTTP ${apiResult.status}`,
            });
            return;
          }
          toast.success(`Receipt ${r.id} sent`, {
            description: `WhatsApp · ${phone} · PDF downloaded separately`,
          });
        } else {
          toast.error(`Could not share receipt ${r.id}`);
        }
      }
    } catch (err) {
      toast.error(`Could not send receipt ${r.id}`, {
        description: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-black">Receipts</h2>
          <div className="mt-1 text-[12px] text-black/55">
            {receipts.length === 0
              ? `No receipts posted for ${academicYear}`
              : `${receipts.length} digital receipt${receipts.length === 1 ? "" : "s"} · ${academicYear}`}
          </div>
        </div>
        {receipts.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0F766E] px-2.5 py-1 text-[10.5px] font-semibold text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-black" />
            On file
          </span>
        )}
      </div>
      {receipts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] px-4 py-10 text-center">
          <p className="text-[13px] font-medium text-black/70">No receipts yet</p>
          <p className="mt-1 text-[12px] text-black/45">
            Post a payment under Finance → Receive Payment to attach receipts to this student.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#F0F0F0]">
          {receipts.map((r, index) => {
            const isSending = sendingId === r.id;
            return (
              <li
                key={`${r.id}::${r.date}::${index}`}
                className="-mx-2 flex items-center gap-3 rounded-lg px-3 py-3.5 transition-colors hover:bg-[#F4F4F5] sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[13px] font-semibold text-black">{r.id}</span>
                    <span className="rounded-full bg-[#F4F4F5] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-black/65">
                      {r.mode}
                    </span>
                    {r.cat ? (
                      <span className="truncate text-[11px] text-black/45">{r.cat}</span>
                    ) : null}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-black/55">
                    {r.date}
                    {r.period ? ` · ${r.period}` : ""}
                  </div>
                </div>
                <div className="shrink-0 font-mono text-base font-semibold text-black">
                  {formatMoney(r.amount)}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleSend(r)}
                    disabled={isSending || sendingId !== null}
                    aria-label={`Send receipt ${r.id}`}
                    title="Send receipt"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#25D366]/40 bg-[#25D366]/10 px-2.5 text-[11px] font-semibold text-[#128C7E] shadow-sm transition-colors hover:bg-[#25D366]/18 disabled:cursor-not-allowed disabled:opacity-60 sm:px-3"
                  >
                    {isSending ? (
                      <span className="font-mono text-[10px]">…</span>
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">{isSending ? "Sending" : "Send"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(r)}
                    aria-label={`Download receipt ${r.id}`}
                    title="Download receipt"
                    className="grid h-10 w-10 place-items-center rounded-lg border border-[#E5E5E5] bg-white text-black/55 shadow-sm transition-colors hover:bg-[#0F766E] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrint(r)}
                    aria-label={`Print receipt ${r.id}`}
                    title="Print receipt"
                    className="grid h-10 w-10 place-items-center rounded-lg border border-[#E5E5E5] bg-white text-black/55 shadow-sm transition-colors hover:bg-[#0F766E] hover:text-white"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const STATUS_STYLE: Record<LedgerStatus, { wrap: string; dot: string }> = {
  Paid: {
    wrap: "bg-[#F4F4F5] text-black",
    dot: "bg-black",
  },
  "Partially Paid": {
    wrap: "bg-[#CCFBF1] text-black",
    dot: "bg-[#0F766E]",
  },
  Due: {
    wrap: "bg-[#FEF3C7] text-[#92400E]",
    dot: "bg-[#F59E0B]",
  },
  Overdue: {
    wrap: "bg-[#EF4444] text-white",
    dot: "bg-white",
  },
  "On Break": {
    wrap: "bg-[#E0F2FE] text-[#0C4A6E]",
    dot: "bg-[#0284C7]",
  },
};

function StatusBadge({ status }: { status: LedgerStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${s.wrap}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

function StudentDocumentCard({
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
  const aadhaarError = isAadhaar ? aadhaarValidationMessage(doc.number) : null;
  const complete = isDocumentComplete(doc);
  const levels = useMemo(() => {
    if (doc.levels?.length) return doc.levels;
    if (isOther) return [{ id: "files", label: "Files" }];
    return [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
    ];
  }, [doc.levels, isOther]);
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

  return (
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-white/10 dark:bg-zinc-900/70">
      <div className="flex items-start justify-between gap-2">
        <div className={META_LABEL}>{doc.label}</div>
        <span
          className={cn(
            "inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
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
            onChange={(e) =>
              onNumberChange(isAadhaar ? normalizeAadhaar(e.target.value) : e.target.value)
            }
            placeholder={isAadhaar ? "12-digit Aadhaar" : "XXXX XXXX XXXX"}
            inputMode={isAadhaar ? "numeric" : undefined}
            autoComplete={isAadhaar ? "off" : undefined}
            aria-invalid={Boolean(aadhaarError)}
            className={cn(
              "mt-1.5 h-10 border-slate-200 bg-white font-mono text-[13px] dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100",
              aadhaarError &&
                "border-[#FECACA] focus-visible:border-[#EF4444] focus-visible:ring-[#EF4444]/20",
            )}
          />
          {aadhaarError ? (
            <p className="mt-1 text-[11px] text-red-600 dark:text-red-400" role="alert">
              {aadhaarError}
            </p>
          ) : null}
        </>
      )}

      {isOther && (
        <p className="mt-1.5 text-[12px] leading-snug text-black/50 dark:text-zinc-400">
          Birth certificate, transfer certificate, photos, or other supporting files.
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
