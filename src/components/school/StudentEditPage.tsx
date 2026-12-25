import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";
import { ClipboardList, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FieldSelect } from "@/components/school/SchoolAdminWorkspace";
import { classSelectOptions } from "@/lib/class-options";
import { financeViewNav } from "@/lib/finance-tabs";
import { FeePeriodChecklist } from "@/components/school/FeePeriodChecklist";
import {
  StudentConcessionSection,
  concessionStateFromStudent,
  emptyConcessionState,
  type StudentConcessionState,
} from "@/components/school/StudentConcessionSection";
import {
  BLOOD_GROUPS,
  DEFAULT_STUDENT_DOCUMENTS,
  GUARDIAN_RELATIONS,
  STUDENT_CATEGORIES,
  STUDENT_RELIGIONS,
  composeClassName,
  normalizeGradeLabel,
  resolveTransportFeeForStudent,
  splitClassName,
  studentNeedsTransport,
  transportBusPointOptions,
  withCurrentBusPointOption,
  upsertStudentInSnapshot,
  useTenantStore,
  yearScopedId,
  type GuardianRelation,
  type Student,
  type StudentFeeBreak,
} from "@/lib/tenant-store";
import { apiCreateFeeBreak, apiDeleteFeeBreak, apiUpsertStudent } from "@/lib/api/records";
import { apiUpsertClass } from "@/lib/api/settings";
import { getApiToken } from "@/lib/api/client";
import { buildClassFromLabel, matchExistingClass, nextPrefixedId } from "@/lib/student-csv";
import { toDobIso } from "@/lib/dates";
import { cn, glassCardClass } from "@/lib/utils";
import { isFullConcessionTier, validateConcessionFees } from "@/lib/student-concession-fees";
import {
  isPeriodOnBreak,
  studentFeeBreaksForYear,
  studentSchedulePeriodOptions,
  unpaidAmountCoveredByBreak,
} from "@/lib/student-fees";
import { formatMoney } from "@/lib/money";
import { EMAIL_RE } from "@/lib/signup-content";

type StudentDraft = {
  name: string;
  gender: "" | "M" | "F";
  cls: string;
  guardian: string;
  phone: string;
  dob: string;
  email: string;
  address: string;
  motherName: string;
  fatherOccupation: string;
  guardianRelation: "" | GuardianRelation;
  guardianOccupation: string;
  aadhaar: string;
  admissionNumber: string;
  placeOfBirth: string;
  nationality: string;
  religion: string;
  studentCategory: string;
  bloodGroup: string;
  needsBus: boolean;
  vehicleId: string;
  transportShift: "" | "morning" | "evening" | "both";
  busPoint1: string;
  busPoint2: string;
};

function draftFromStudent(student: Student): StudentDraft {
  return {
    name: student.name,
    gender: student.gender ?? "",
    cls: student.cls,
    guardian: student.guardian,
    phone: student.phone ?? "",
    dob: student.dob ?? "",
    email: student.email ?? "",
    address: student.address ?? "",
    motherName: student.motherName ?? "",
    fatherOccupation: student.fatherOccupation ?? "",
    guardianRelation: student.guardianRelation ?? "",
    guardianOccupation: student.guardianOccupation ?? "",
    aadhaar: student.aadhaar ?? "",
    admissionNumber: student.admissionNumber ?? "",
    placeOfBirth: student.placeOfBirth ?? "",
    nationality: student.nationality ?? "",
    religion: student.religion ?? "",
    studentCategory: student.studentCategory ?? "",
    bloodGroup: student.bloodGroup ?? "",
    needsBus:
      student.needsBus === true ||
      Boolean(student.vehicleId) ||
      Boolean(student.busPoint1 || student.busPoint2),
    vehicleId: student.vehicleId ?? "",
    transportShift: student.transportShift ?? "",
    busPoint1: student.busPoint1 ?? "",
    busPoint2: student.busPoint2 ?? "",
  };
}

function emptyToUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function FormField({
  label,
  children,
  error,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  error?: string | null;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] font-semibold uppercase tracking-wider text-black/55 dark:text-zinc-400">
        {label}
      </Label>
      {children}
      {error ? (
        <p className="text-[11px] font-medium text-[#EF4444]">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-black/45">{hint}</p>
      ) : null}
    </div>
  );
}

function studentEmailError(raw: string): string | null {
  const email = raw.trim();
  if (!email) return null;
  if (!EMAIL_RE.test(email)) return "Enter a valid email (e.g. guardian@email.com)";
  return null;
}

function sameFeePeriodSets(a: string[], b: string[]): boolean {
  const norm = (periods: string[]) =>
    [...periods].map((p) => p.trim().toLowerCase()).sort().join("|");
  return norm(a) === norm(b);
}

function studentProfileFingerprint(
  draft: StudentDraft,
  concession: StudentConcessionState,
  billableVehiclePeriods: string[],
): string {
  return JSON.stringify({
    draft: {
      ...draft,
      name: draft.name.trim(),
      guardian: draft.guardian.trim(),
      phone: draft.phone.trim(),
      dob: draft.dob.trim(),
      email: draft.email.trim().toLowerCase(),
      address: draft.address.trim(),
      motherName: draft.motherName.trim(),
      fatherOccupation: draft.fatherOccupation.trim(),
      guardianOccupation: draft.guardianOccupation.trim(),
      aadhaar: draft.aadhaar.trim(),
      admissionNumber: draft.admissionNumber.trim(),
      placeOfBirth: draft.placeOfBirth.trim(),
      nationality: draft.nationality.trim(),
      religion: draft.religion.trim(),
      studentCategory: draft.studentCategory.trim(),
      bloodGroup: draft.bloodGroup.trim(),
      vehicleId: draft.vehicleId.trim(),
      busPoint1: draft.busPoint1.trim(),
      busPoint2: draft.busPoint2.trim(),
    },
    concession: {
      hasConcession: concession.hasConcession,
      concessionReason: concession.concessionReason.trim(),
      concessionFees: concession.concessionFees,
    },
    billableVehiclePeriods: [...billableVehiclePeriods].sort(),
  });
}

function ensureStudentDocuments(student: Student) {
  if (Array.isArray(student.documents) && student.documents.length > 0) {
    return student.documents;
  }
  return DEFAULT_STUDENT_DOCUMENTS.map((def) => ({
    ...def,
    number: def.id === "doc-aadhaar" ? (student.aadhaar ?? "") : "",
    levels: def.levels.map((l) => ({ ...l })),
    attachments: [],
  }));
}

function applyDraftToStudent(
  student: Student,
  draft: StudentDraft,
  concession: StudentConcessionState,
): Student {
  const nextDocs = ensureStudentDocuments(student).map((d) =>
    d.id === "doc-aadhaar" ? { ...d, number: draft.aadhaar.trim() } : d,
  );
  return {
    ...student,
    name: draft.name.trim(),
    gender: draft.gender || undefined,
    cls: draft.cls.trim(),
    guardian: draft.guardian.trim(),
    phone: emptyToUndefined(draft.phone),
    dob: toDobIso(draft.dob),
    email: emptyToUndefined(draft.email),
    address: emptyToUndefined(draft.address),
    motherName: emptyToUndefined(draft.motherName),
    fatherOccupation: emptyToUndefined(draft.fatherOccupation),
    guardianRelation: draft.guardianRelation || undefined,
    guardianOccupation: emptyToUndefined(draft.guardianOccupation),
    aadhaar: emptyToUndefined(draft.aadhaar),
    admissionNumber: emptyToUndefined(draft.admissionNumber),
    placeOfBirth: emptyToUndefined(draft.placeOfBirth),
    nationality: emptyToUndefined(draft.nationality),
    religion: emptyToUndefined(draft.religion),
    studentCategory: emptyToUndefined(draft.studentCategory),
    bloodGroup: emptyToUndefined(draft.bloodGroup),
    needsBus: draft.needsBus || Boolean(draft.vehicleId.trim()),
    vehicleId: draft.needsBus ? emptyToUndefined(draft.vehicleId) : undefined,
    transportShift:
      draft.needsBus &&
      (draft.transportShift === "morning" ||
        draft.transportShift === "evening" ||
        draft.transportShift === "both")
        ? draft.transportShift
        : undefined,
    busPoint1: draft.needsBus ? emptyToUndefined(draft.busPoint1) : undefined,
    busPoint2: draft.needsBus ? emptyToUndefined(draft.busPoint2) : undefined,
    documents: nextDocs,
    hasConcession: concession.hasConcession,
    concessionReason: concession.hasConcession
      ? emptyToUndefined(concession.concessionReason)
      : undefined,
    concessionFees: concession.hasConcession ? concession.concessionFees : undefined,
  };
}

export function StudentEditPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/tenant/students_/edit" }) as { id?: string };
  const {
    activeStudents: students,
    setStudents,
    activeClasses: classes,
    setClasses,
    activeTransportRoutes: transportRoutes,
    transportVehicles,
    academicYear,
    activeFeeTerms,
    activePayments,
    studentFeeBreaks,
    setStudentFeeBreaks,
  } = useTenantStore();

  const activeVehicles = useMemo(
    () => transportVehicles.filter((v) => v.active !== false),
    [transportVehicles],
  );

  const student = useMemo(
    () => (search.id ? (students.find((s) => s.id === search.id) ?? null) : null),
    [search.id, students],
  );

  const [draft, setDraft] = useState<StudentDraft>(() =>
    student ? draftFromStudent(student) : draftFromStudent({} as Student),
  );
  const [concession, setConcession] = useState<StudentConcessionState>(() =>
    student ? concessionStateFromStudent(student) : emptyConcessionState(),
  );
  const [addClassOpen, setAddClassOpen] = useState(false);
  const [newClassGrade, setNewClassGrade] = useState("");
  const [newClassSection, setNewClassSection] = useState("");
  const [savingClass, setSavingClass] = useState(false);

  const resetAddClassFields = () => {
    setNewClassGrade("");
    setNewClassSection("");
  };

  const openAddClassDialog = () => {
    resetAddClassFields();
    setAddClassOpen(true);
  };
  const [saving, setSaving] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [concessionReasonError, setConcessionReasonError] = useState(false);
  /** Periods that remain billable for vehicle fees (unchecked = on break). */
  const [billableVehiclePeriods, setBillableVehiclePeriods] = useState<string[]>([]);
  const [vehiclePeriodsSynced, setVehiclePeriodsSynced] = useState(false);
  const [collectDialogOpen, setCollectDialogOpen] = useState(false);
  const [collectPeriods, setCollectPeriods] = useState<string[]>([]);
  const [pendingCollectStudent, setPendingCollectStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (student) {
      setDraft(draftFromStudent(student));
      setConcession(concessionStateFromStudent(student));
      setEmailError(null);
      setVehiclePeriodsSynced(false);
    }
  }, [student]);

  const matchedClass = useMemo(
    () => classes.find((c) => c.className === draft.cls),
    [classes, draft.cls],
  );

  const busPointOptions = useMemo(() => {
    const vehicle = draft.vehicleId
      ? transportVehicles.find((v) => v.id === draft.vehicleId)
      : undefined;
    const scoped =
      vehicle && vehicle.routeIds.length > 0
        ? transportRoutes.filter((r) => vehicle.routeIds.includes(r.id))
        : transportRoutes;
    const pool = scoped.length > 0 ? scoped : transportRoutes;
    const { pickups, drops } = transportBusPointOptions(pool);
    const dropPool = drops.length > 0 ? drops : pickups;
    const point1 = withCurrentBusPointOption(draft.busPoint1, pickups);
    const point2 = withCurrentBusPointOption(draft.busPoint2, dropPool);
    return {
      point1: point1.options,
      point2: point2.options,
      orphanPickup: point1.orphan,
      orphanDrop: point2.orphan,
    };
  }, [draft.busPoint1, draft.busPoint2, draft.vehicleId, transportRoutes, transportVehicles]);

  const draftTransportFee = useMemo(
    () =>
      resolveTransportFeeForStudent(
        {
          needsBus: draft.needsBus,
          vehicleId: draft.vehicleId || undefined,
          transportShift:
            draft.transportShift === "morning" ||
            draft.transportShift === "evening" ||
            draft.transportShift === "both"
              ? draft.transportShift
              : undefined,
          busPoint1: draft.busPoint1,
          busPoint2: draft.busPoint2,
          cls: draft.cls,
          hasConcession: concession.hasConcession,
          concessionFees: concession.concessionFees,
        },
        transportRoutes,
        matchedClass,
        undefined,
        activeFeeTerms,
        transportVehicles,
      ),
    [
      draft,
      concession.hasConcession,
      concession.concessionFees,
      transportRoutes,
      matchedClass,
      activeFeeTerms,
      transportVehicles,
    ],
  );

  const draftAsStudent = useMemo((): Student | null => {
    if (!student) return null;
    return applyDraftToStudent(student, draft, concession);
  }, [student, draft, concession]);

  const vehiclePeriodOptions = useMemo(() => {
    if (!draftAsStudent || !draft.needsBus) return [];
    return studentSchedulePeriodOptions({
      student: draftAsStudent,
      classes,
      feeTerms: activeFeeTerms,
      transportRoutes,
      academicYear,
      kind: "vehicle",
    });
  }, [draftAsStudent, draft.needsBus, classes, activeFeeTerms, transportRoutes, academicYear]);

  // Sync billable periods when student / schedule changes (not on every break write).
  const vehicleScheduleKey = vehiclePeriodOptions.map((o) => o.label).join("|");
  useEffect(() => {
    if (!student || !draft.needsBus || vehiclePeriodOptions.length === 0) {
      setBillableVehiclePeriods([]);
      setVehiclePeriodsSynced(true);
      return;
    }
    const labels = vehiclePeriodOptions.map((o) => o.label);
    const billable = labels.filter(
      (label) => !isPeriodOnBreak(studentFeeBreaks, student.id, academicYear, "vehicle", label),
    );
    setBillableVehiclePeriods(billable);
    setVehiclePeriodsSynced(true);
    // Intentionally omit studentFeeBreaks so saving breaks does not wipe in-progress edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- schedule + student identity only
  }, [student?.id, draft.needsBus, academicYear, vehicleScheduleKey]);

  const vehiclePeriodsDirty = useMemo(() => {
    if (!student || !vehiclePeriodsSynced) return false;
    const baseDraft = draftFromStudent(student);
    const baseBillable = vehiclePeriodOptions
      .map((option) => option.label)
      .filter(
        (label) =>
          !isPeriodOnBreak(studentFeeBreaks, student.id, academicYear, "vehicle", label),
      );
    const currentPeriods = draft.needsBus ? billableVehiclePeriods : [];
    const baselinePeriods = baseDraft.needsBus ? baseBillable : [];
    return (
      [...currentPeriods].sort().join("|") !== [...baselinePeriods].sort().join("|")
    );
  }, [
    student,
    draft.needsBus,
    billableVehiclePeriods,
    vehiclePeriodOptions,
    studentFeeBreaks,
    academicYear,
    vehiclePeriodsSynced,
  ]);

  const draftProfileDirty = useMemo(() => {
    if (!student) return false;
    const baseDraft = draftFromStudent(student);
    const baseConcession = concessionStateFromStudent(student);
    return (
      studentProfileFingerprint(draft, concession, []) !==
      studentProfileFingerprint(baseDraft, baseConcession, [])
    );
  }, [student, draft, concession]);

  const profileDirty = useMemo(() => {
    if (!student) return false;
    if (!vehiclePeriodsSynced) return draftProfileDirty;
    return draftProfileDirty || vehiclePeriodsDirty;
  }, [student, draftProfileDirty, vehiclePeriodsDirty, vehiclePeriodsSynced]);

  const patchDraft = <K extends keyof StudentDraft>(key: K, value: StudentDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const backToProfile = () => {
    if (student) {
      navigate({ to: "/tenant/students", search: { id: student.id } });
      return;
    }
    navigate({ to: "/tenant/students", search: {} });
  };

  const openCollectVehicleFee = (target: Student, periods?: string[]) => {
    navigate(
      financeViewNav("receive", {
        search: {
          studentId: target.id,
          feeKind: "vehicle",
          ...(periods?.length ? { periods: periods.join(",") } : {}),
        },
      }),
    );
  };

  /** Persist vehicle-only fee breaks so unchecked periods are not billed / overdue. */
  const syncVehicleFeeBreaks = async (target: Student) => {
    const scheduleLabels = vehiclePeriodOptions.map((o) => o.label);
    if (scheduleLabels.length === 0) return;

    const billableSet = new Set(billableVehiclePeriods.map((p) => p.trim().toLowerCase()));
    const breakPeriods = scheduleLabels.filter(
      (label) => !billableSet.has(label.trim().toLowerCase()),
    );

    const existingVehicleBreaks = studentFeeBreaksForYear(
      studentFeeBreaks,
      target.id,
      academicYear,
    ).filter((b) => b.appliesTo === "vehicle");

    const existingBreakPeriods = existingVehicleBreaks.flatMap((b) => b.periods);
    if (
      existingVehicleBreaks.length <= 1 &&
      sameFeePeriodSets(existingBreakPeriods, breakPeriods)
    ) {
      return;
    }

    let workingBreaks = studentFeeBreaks;
    let workingDue = target.due;

    for (const row of existingVehicleBreaks) {
      const restore = unpaidAmountCoveredByBreak({
        student: { ...target, due: workingDue },
        payments: activePayments,
        classes,
        feeTerms: activeFeeTerms,
        transportRoutes,
        academicYear,
        appliesTo: "vehicle",
        periods: row.periods,
        feeBreaks: workingBreaks.filter((b) => b.id !== row.id),
      });
      if (getApiToken()) {
        const result = await apiDeleteFeeBreak(row.id, { dueAdjustment: restore });
        if (typeof result.studentDue === "number") workingDue = result.studentDue;
        else workingDue = Math.max(0, workingDue + restore);
      } else {
        workingDue = Math.max(0, workingDue + restore);
      }
      workingBreaks = workingBreaks.filter((b) => b.id !== row.id);
    }

    if (breakPeriods.length > 0) {
      const dueAdjustment = -unpaidAmountCoveredByBreak({
        student: { ...target, due: workingDue },
        payments: activePayments,
        classes,
        feeTerms: activeFeeTerms,
        transportRoutes,
        academicYear,
        appliesTo: "vehicle",
        periods: breakPeriods,
        feeBreaks: workingBreaks,
      });

      if (getApiToken()) {
        const saved = await apiCreateFeeBreak({
          studentId: target.id,
          academicYear,
          appliesTo: "vehicle",
          periods: breakPeriods,
          reason: "Transport billing periods",
          dueAdjustment,
        });
        const mapped: StudentFeeBreak = {
          id: saved.id,
          studentId: saved.studentId,
          academicYear: saved.academicYear,
          appliesTo: saved.appliesTo,
          periods: saved.periods,
          reason: saved.reason,
          createdAt: saved.createdAt,
          updatedAt: saved.updatedAt,
        };
        workingBreaks = [
          mapped,
          ...workingBreaks.filter(
            (b) =>
              !(
                b.studentId === target.id &&
                b.academicYear === academicYear &&
                b.appliesTo === "vehicle"
              ),
          ),
        ];
        if (typeof saved.studentDue === "number") workingDue = saved.studentDue;
        else workingDue = Math.max(0, workingDue + dueAdjustment);
      } else {
        const local: StudentFeeBreak = {
          id: `sfb_${Date.now().toString(36)}`,
          studentId: target.id,
          academicYear,
          appliesTo: "vehicle",
          periods: breakPeriods,
          reason: "Transport billing periods",
          createdAt: new Date().toISOString(),
        };
        workingBreaks = [local, ...workingBreaks];
        workingDue = Math.max(0, workingDue + dueAdjustment);
      }
    }

    setStudentFeeBreaks(workingBreaks);
    setStudents((prev) => prev.map((s) => (s.id === target.id ? { ...s, due: workingDue } : s)));
  };

  const submitNewClass = async (e: FormEvent) => {
    e.preventDefault();
    const grade = normalizeGradeLabel(newClassGrade.trim());
    const section = newClassSection.trim();
    if (!grade) {
      toast.error("Class name is required");
      return;
    }
    if (!section) {
      toast.error("Division is required");
      return;
    }
    const className = composeClassName(grade, section);
    const existing = matchExistingClass(classes, className);
    if (existing) {
      patchDraft("cls", existing.className);
      setAddClassOpen(false);
      setNewClassGrade("");
      setNewClassSection("");
      toast.message(`Using existing class ${existing.className}`);
      return;
    }
    const created = {
      ...buildClassFromLabel(
        yearScopedId(
          nextPrefixedId(
            "CLS",
            classes.map((c) => c.id),
            3,
          ),
          academicYear,
        ),
        className,
      ),
      academicYear,
    };
    setSavingClass(true);
    try {
      setClasses((prev) => [...prev, created]);
      if (getApiToken()) {
        await apiUpsertClass(created);
      }
      patchDraft("cls", created.className);
      setAddClassOpen(false);
      setNewClassGrade("");
      setNewClassSection("");
      toast.success(`${created.className} added`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add class");
    } finally {
      setSavingClass(false);
    }
  };

  const persistStudent = async (updated: Student) => {
    setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    upsertStudentInSnapshot(updated);
    try {
      const saved = await apiUpsertStudent(updated);
      const merged = { ...updated, ...saved };
      setStudents((prev) => prev.map((s) => (s.id === updated.id ? merged : s)));
      upsertStudentInSnapshot(merged);
      return merged;
    } catch (err) {
      toast.error("Could not save student to server", {
        description: err instanceof Error ? err.message : "Save failed",
      });
      throw err;
    }
  };

  /** Run only the API writes that match unsaved edits (profile vs vehicle periods). */
  const persistPendingEdits = async (updated: Student): Promise<Student> => {
    const needsProfileSave = draftProfileDirty;
    const needsBreakSync = updated.needsBus && vehiclePeriodsDirty;
    if (!needsProfileSave && !needsBreakSync) return updated;

    if (needsProfileSave && needsBreakSync) {
      const [merged] = await Promise.all([
        persistStudent(updated),
        syncVehicleFeeBreaks(updated),
      ]);
      return merged;
    }
    if (needsProfileSave) return persistStudent(updated);
    await syncVehicleFeeBreaks(updated);
    return updated;
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!student) return;
    if (!profileDirty) {
      toast.message("No changes to save");
      return;
    }
    if (!draft.name.trim()) {
      toast.error("Student name is required");
      return;
    }
    if (!draft.guardian.trim()) {
      toast.error("Guardian name is required");
      return;
    }
    if (!draft.cls.trim()) {
      toast.error("Class is required");
      return;
    }
    const nextEmailError = studentEmailError(draft.email);
    if (nextEmailError) {
      setEmailError(nextEmailError);
      toast.error("Invalid email address", { description: nextEmailError });
      return;
    }
    setEmailError(null);
    const concessionError = validateConcessionFees(
      concession.hasConcession,
      concession.concessionFees,
      {
        student: {
          cls: draft.cls,
          needsBus: draft.needsBus,
          vehicleId: draft.vehicleId || undefined,
          transportShift:
            draft.transportShift === "morning" ||
            draft.transportShift === "evening" ||
            draft.transportShift === "both"
              ? draft.transportShift
              : undefined,
          busPoint1: draft.busPoint1,
          busPoint2: draft.busPoint2,
        },
        classes,
        feeTerms: activeFeeTerms,
        transportRoutes,
      },
      concession.concessionReason,
    );
    if (concessionError) {
      setConcessionReasonError(
        concession.hasConcession && !concession.concessionReason.trim(),
      );
      toast.error(concessionError);
      return;
    }
    setConcessionReasonError(false);
    setSaving(true);
    try {
      const updated = applyDraftToStudent(student, draft, concession);
      await persistPendingEdits(updated);
      const fee = resolveTransportFeeForStudent(
        updated,
        transportRoutes,
        matchedClass,
        undefined,
        activeFeeTerms,
        transportVehicles,
      );
      const canCollect = studentNeedsTransport(updated) && Boolean(fee.amount && fee.amount > 0);
      toast.success("Profile updated", {
        description: `${updated.name} · ${updated.id}`,
        ...(canCollect
          ? {
              action: {
                label: "Collect fee",
                onClick: () => {
                  setPendingCollectStudent(updated);
                  setCollectPeriods([...billableVehiclePeriods]);
                  setCollectDialogOpen(true);
                },
              },
            }
          : {}),
      });
      navigate({ to: "/tenant/students", search: { id: updated.id } });
    } catch {
      /* toast already shown */
    } finally {
      setSaving(false);
    }
  };

  const saveAndOpenCollect = async () => {
    if (!student) return;
    if (!draft.name.trim() || !draft.guardian.trim() || !draft.cls.trim()) {
      toast.error("Fill required fields before collecting fee");
      return;
    }
    const nextEmailError = studentEmailError(draft.email);
    if (nextEmailError) {
      setEmailError(nextEmailError);
      toast.error("Invalid email address", { description: nextEmailError });
      return;
    }
    setEmailError(null);
    const concessionError = validateConcessionFees(
      concession.hasConcession,
      concession.concessionFees,
      {
        student: {
          cls: draft.cls,
          needsBus: draft.needsBus,
          vehicleId: draft.vehicleId || undefined,
          transportShift:
            draft.transportShift === "morning" ||
            draft.transportShift === "evening" ||
            draft.transportShift === "both"
              ? draft.transportShift
              : undefined,
          busPoint1: draft.busPoint1,
          busPoint2: draft.busPoint2,
        },
        classes,
        feeTerms: activeFeeTerms,
        transportRoutes,
      },
      concession.concessionReason,
    );
    if (concessionError) {
      setConcessionReasonError(
        concession.hasConcession && !concession.concessionReason.trim(),
      );
      toast.error(concessionError);
      return;
    }
    setConcessionReasonError(false);
    const updated = applyDraftToStudent(student, draft, concession);
    const openCollectDialog = () => {
      setPendingCollectStudent(updated);
      setCollectPeriods(
        billableVehiclePeriods.length
          ? [...billableVehiclePeriods]
          : vehiclePeriodOptions.map((o) => o.label),
      );
      setCollectDialogOpen(true);
    };
    if (!profileDirty) {
      openCollectDialog();
      return;
    }
    setSaving(true);
    try {
      await persistPendingEdits(updated);
      openCollectDialog();
    } catch {
      /* toast already shown */
    } finally {
      setSaving(false);
    }
  };

  if (!student) {
    return (
      <div className={cn(glassCardClass, "mx-auto max-w-lg p-6 text-center")}>
        <h1 className="text-lg font-bold text-slate-900">Student not found</h1>
        <p className="mt-2 text-[13px] text-slate-500">
          This student may have been removed or the link is invalid.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-4 rounded-full"
          onClick={backToProfile}
        >
          Back to students
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      <section className={cn(glassCardClass, "w-full p-5 md:p-6")}>
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <div className="text-[17px] font-bold leading-tight tracking-tight text-slate-900 sm:text-title">
              Edit Student Profile
            </div>
            <p className="mt-1 text-[12px] text-slate-500">
              Update core details for {student.name} · {student.id}
            </p>
          </div>

          <div className="rounded-lg border border-[#CCFBF1] bg-[#F0FDFA]/70 px-3.5 py-3 text-[12px] text-slate-600 dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-zinc-300">
            Update identity, family, contact, and transport details. Vehicle fees are calculated
            from assigned bus routes and can be collected in Finance after saving.
          </div>

          <FormField label="Student Name">
            <Input
              value={draft.name}
              onChange={(e) => patchDraft("name", e.target.value)}
              placeholder="Student full name"
              autoFocus
            />
          </FormField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Class">
              <FieldSelect
                value={draft.cls}
                onValueChange={(cls) => patchDraft("cls", cls)}
                options={classSelectOptions(classes, draft.cls)}
                placeholder="Select class"
                onAddNew={openAddClassDialog}
                addNewLabel="Add new class"
              />
            </FormField>
            <FormField label="Admission Number">
              <Input
                value={draft.admissionNumber}
                onChange={(e) => patchDraft("admissionNumber", e.target.value)}
                placeholder="e.g. ADM-2841"
                className="font-mono"
              />
            </FormField>
          </div>

          <div className="space-y-1.5">
            <Label className="text-[11px] font-semibold uppercase tracking-wider text-black/55">
              Gender
            </Label>
            <div className="inline-flex w-full items-center rounded-full border border-black/10 bg-white p-1">
              {(
                [
                  { key: "M" as const, label: "Male" },
                  { key: "F" as const, label: "Female" },
                ] as const
              ).map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => patchDraft("gender", g.key)}
                  className={cn(
                    "min-h-9 flex-1 rounded-full text-[12px] font-semibold transition-colors",
                    draft.gender === g.key
                      ? "bg-[#0F766E] text-white"
                      : "text-black/55 hover:bg-black/5",
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Mother Name">
              <Input
                value={draft.motherName}
                onChange={(e) => patchDraft("motherName", e.target.value)}
                placeholder="e.g. Anita Verma"
              />
            </FormField>
            <FormField label="Father Occupation">
              <Input
                value={draft.fatherOccupation}
                onChange={(e) => patchDraft("fatherOccupation", e.target.value)}
                placeholder="e.g. Engineer"
              />
            </FormField>
          </div>

          <div className="space-y-1.5">
            <Label className="text-[11px] font-semibold uppercase tracking-wider text-black/55">
              If Guardian Is
            </Label>
            <div className="inline-flex w-full items-center rounded-full border border-black/10 bg-white p-1">
              {GUARDIAN_RELATIONS.map((relation) => (
                <button
                  key={relation}
                  type="button"
                  onClick={() => patchDraft("guardianRelation", relation)}
                  className={cn(
                    "min-h-9 flex-1 rounded-full text-[12px] font-semibold transition-colors",
                    draft.guardianRelation === relation
                      ? "bg-[#0F766E] text-white"
                      : "text-black/55 hover:bg-black/5",
                  )}
                >
                  {relation}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Guardian Name">
              <Input
                value={draft.guardian}
                onChange={(e) => patchDraft("guardian", e.target.value)}
                placeholder="e.g. Anita Verma"
              />
            </FormField>
            <FormField label="Guardian Occupation">
              <Input
                value={draft.guardianOccupation}
                onChange={(e) => patchDraft("guardianOccupation", e.target.value)}
                placeholder="e.g. Teacher"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Guardian Mobile">
              <PhoneInput
                value={draft.phone}
                onChange={(phone) => patchDraft("phone", phone)}
              />
            </FormField>
            <FormField label="Aadhaar">
              <Input
                value={draft.aadhaar}
                onChange={(e) =>
                  patchDraft("aadhaar", e.target.value.replace(/\D/g, "").slice(0, 12))
                }
                placeholder="12-digit Aadhaar"
                className="font-mono"
                inputMode="numeric"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Date of Birth">
              <DatePicker
                value={draft.dob ?? ""}
                onChange={(dob) => patchDraft("dob", dob)}
                placeholder="e.g. 14 Mar 2012"
                valueFormat="iso"
                variant="pill"
                purpose="birth"
                max={todayISO()}
                className="h-9 w-full"
              />
            </FormField>
            <FormField label="Place of Birth">
              <Input
                value={draft.placeOfBirth}
                onChange={(e) => patchDraft("placeOfBirth", e.target.value)}
                placeholder="e.g. Kozhikode"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Nationality">
              <Input
                value={draft.nationality}
                onChange={(e) => patchDraft("nationality", e.target.value)}
                placeholder="e.g. Indian"
              />
            </FormField>
            <FormField label="Religion">
              <Select
                value={draft.religion || undefined}
                onValueChange={(religion) => patchDraft("religion", religion)}
              >
                <SelectTrigger className="h-9 w-full rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                  <SelectValue placeholder="Select religion" />
                </SelectTrigger>
                <SelectContent position="popper" className="z-[250]">
                  {STUDENT_RELIGIONS.map((religion) => (
                    <SelectItem key={religion} value={religion}>
                      {religion}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Student Category">
              <Select
                value={draft.studentCategory || undefined}
                onValueChange={(studentCategory) => patchDraft("studentCategory", studentCategory)}
              >
                <SelectTrigger className="h-9 w-full rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent position="popper" className="z-[250]">
                  {STUDENT_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Blood Group">
              <Select
                value={draft.bloodGroup || undefined}
                onValueChange={(bloodGroup) => patchDraft("bloodGroup", bloodGroup)}
              >
                <SelectTrigger className="h-9 w-full rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                  <SelectValue placeholder="Select blood group" />
                </SelectTrigger>
                <SelectContent position="popper" className="z-[250]">
                  {BLOOD_GROUPS.map((group) => (
                    <SelectItem key={group} value={group}>
                      {group}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <FormField label="Email Address" error={emailError}>
            <Input
              type="email"
              value={draft.email}
              onChange={(e) => {
                setEmailError(null);
                patchDraft("email", e.target.value);
              }}
              onBlur={() => setEmailError(studentEmailError(draft.email))}
              placeholder="guardian@email.com"
              aria-invalid={Boolean(emailError)}
              className={cn(
                "font-mono text-[13px]",
                emailError &&
                  "border-[#FECACA] focus-visible:border-[#EF4444] focus-visible:ring-[#EF4444]/20",
              )}
            />
          </FormField>

          <FormField label="Residential Mailing Address">
            <Textarea
              value={draft.address}
              onChange={(e) => patchDraft("address", e.target.value)}
              placeholder="House / Flat, Street, City, PIN"
              className="min-h-[72px] resize-none rounded-2xl text-[13px]"
            />
          </FormField>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-3">
            <Checkbox
              checked={draft.needsBus === true}
              onCheckedChange={(checked) =>
                setDraft((prev) => ({
                  ...prev,
                  needsBus: checked === true,
                  ...(checked === true
                    ? {}
                    : { vehicleId: "", transportShift: "", busPoint1: "", busPoint2: "" }),
                }))
              }
              className="mt-0.5 h-5 w-5 rounded-md border-slate-300"
            />
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-slate-900">
                Requires school bus
              </span>
              <span className="mt-0.5 block text-[12px] text-slate-500">
                Assign a bus, boarding and dropping stops, and shift
              </span>
            </span>
          </label>

          {draft.needsBus && (
            <div className="space-y-3">
              <FormField label="Vehicle">
                <Select
                  value={draft.vehicleId || "__none__"}
                  onValueChange={(vehicleId) =>
                    patchDraft("vehicleId", vehicleId === "__none__" ? "" : vehicleId)
                  }
                >
                  <SelectTrigger className="h-9 w-full rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                    <SelectValue placeholder="Select bus" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="z-[250]">
                    <SelectItem value="__none__" className="text-slate-500">
                      No vehicle assigned
                    </SelectItem>
                    {activeVehicles.map((vehicle) => (
                      <SelectItem key={vehicle.id} value={vehicle.id}>
                        {vehicle.name}
                        {vehicle.registrationNo ? ` · ${vehicle.registrationNo}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Boarding stop">
                  <Select
                    value={draft.busPoint1 || "__none__"}
                    onValueChange={(busPoint1) =>
                      patchDraft("busPoint1", busPoint1 === "__none__" ? "" : busPoint1)
                    }
                  >
                    <SelectTrigger className="h-9 w-full rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                      <SelectValue placeholder="Select boarding stop" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="z-[250]">
                      <SelectItem value="__none__" className="text-slate-500">
                        No boarding stop
                      </SelectItem>
                      {busPointOptions.point1.map((point) => (
                        <SelectItem key={point} value={point}>
                          {busPointOptions.orphanPickup === point ? (
                            <span>
                              {point}
                              <span className="ml-1 text-[11px] font-medium text-amber-700">
                                · not on vehicle routes
                              </span>
                            </span>
                          ) : (
                            point
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label="Dropping stop">
                  <Select
                    value={draft.busPoint2 || "__none__"}
                    onValueChange={(busPoint2) =>
                      patchDraft("busPoint2", busPoint2 === "__none__" ? "" : busPoint2)
                    }
                  >
                    <SelectTrigger className="h-9 w-full rounded-lg border-[#E5E5E5] bg-white text-[13px]">
                      <SelectValue placeholder="Select dropping stop" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="z-[250]">
                      <SelectItem value="__none__" className="text-slate-500">
                        No dropping stop
                      </SelectItem>
                      {busPointOptions.point2.map((point) => (
                        <SelectItem key={point} value={point}>
                          {busPointOptions.orphanDrop === point ? (
                            <span>
                              {point}
                              <span className="ml-1 text-[11px] font-medium text-amber-700">
                                · not on vehicle routes
                              </span>
                            </span>
                          ) : (
                            point
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
              <FormField label="Shift">
                <div className="inline-flex w-full items-center rounded-full border border-black/10 bg-white p-1">
                  {(
                    [
                      { key: "morning" as const, label: "Morning" },
                      { key: "evening" as const, label: "Evening" },
                      { key: "both" as const, label: "Both" },
                    ] as const
                  ).map((opt) => {
                    const selected =
                      (draft.transportShift || draftTransportFee.shift) === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => patchDraft("transportShift", opt.key)}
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
              </FormField>
              {busPointOptions.orphanPickup || busPointOptions.orphanDrop ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-snug text-amber-900">
                  {[busPointOptions.orphanPickup, busPointOptions.orphanDrop]
                    .filter(Boolean)
                    .map((p) => `“${p}”`)
                    .join(" and ")}{" "}
                  {busPointOptions.orphanPickup && busPointOptions.orphanDrop ? "are" : "is"} saved
                  on this student but not on this vehicle&apos;s routes. Attach routes on the
                  vehicle in Settings → Bus Point, or pick another stop.
                </p>
              ) : null}
            </div>
          )}

          {draft.needsBus &&
          concession.hasConcession &&
          isFullConcessionTier(concession.concessionFees.vehicle) ? (
            <p className="rounded-xl border border-[#CCFBF1] bg-[#F0FDFA]/70 px-3.5 py-3 text-[12px] leading-relaxed text-[#115E59] dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-100">
              Bus fee is fully waived. Nothing is collected for transport.
            </p>
          ) : draft.needsBus && draftTransportFee.amount && draftTransportFee.amount > 0 ? (
            <div className="space-y-3 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA]/70 px-3.5 py-3 dark:border-teal-500/30 dark:bg-teal-950/40">
              <div className="text-[12px] text-slate-600 dark:text-zinc-300">
                Vehicle fee for selected route:{" "}
                <span className="font-mono font-semibold text-slate-900 dark:text-teal-50">
                  {formatMoney(draftTransportFee.amount)}
                </span>
                <span className="text-slate-500 dark:text-zinc-400">
                  {" "}
                  per period · uncheck terms/months that should not be billed
                </span>
              </div>
              {vehiclePeriodOptions.length > 0 ? (
                <div>
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Vehicle billing periods · {academicYear}
                  </div>
                  <FeePeriodChecklist
                    options={vehiclePeriodOptions}
                    selected={billableVehiclePeriods}
                    onChange={setBillableVehiclePeriods}
                    mode="billable"
                    disabled={saving}
                  />
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
                    Unchecked periods are on fee break — not collectible and never overdue.
                  </p>
                </div>
              ) : (
                <p className="text-[12px] text-slate-500 dark:text-zinc-400">
                  Save changes, then collect in Finance. Period schedule appears once the route fee
                  installments are configured.
                </p>
              )}
            </div>
          ) : null}

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-zinc-700/60 dark:bg-zinc-900/30">
            <div className="mb-3 text-[14px] font-semibold text-slate-900 dark:text-zinc-100">
              Fee concession
            </div>
            <StudentConcessionSection
              value={concession}
              onChange={(next) => {
                setConcession(next);
                if (next.concessionReason.trim()) setConcessionReasonError(false);
              }}
              matchedClass={matchedClass}
              feeTerms={activeFeeTerms}
              transportRoutes={transportRoutes}
              needsBus={draft.needsBus}
              busPoint1={draft.busPoint1}
              busPoint2={draft.busPoint2}
              reasonError={concessionReasonError}
            />
          </div>

          <div className="flex flex-nowrap items-center gap-1.5 pt-2 sm:justify-end sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={backToProfile}
              className="h-9 shrink-0 px-2.5 text-[12px] sm:h-10 sm:px-4 sm:text-sm"
            >
              Cancel
            </Button>
            {draftTransportFee.amount && draftTransportFee.amount > 0 && draft.needsBus ? (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => void saveAndOpenCollect()}
                className="h-9 min-w-0 flex-1 rounded-full px-2 text-[11px] sm:h-10 sm:flex-none sm:px-4 sm:text-sm"
              >
                <ClipboardList className="mr-1 h-3.5 w-3.5 shrink-0 sm:mr-1.5" />
                <span className="truncate">Save & Collect</span>
              </Button>
            ) : null}
            <Button
              type="submit"
              disabled={saving || !profileDirty}
              className="h-9 min-w-0 flex-1 rounded-full bg-[#0F766E] px-2 text-[11px] text-white hover:bg-[#0D9488] disabled:opacity-50 sm:h-10 sm:flex-none sm:px-4 sm:text-sm"
            >
              {saving ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      </section>

      <Dialog open={collectDialogOpen} onOpenChange={setCollectDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-xl border border-[#E5E5E5] bg-white p-0 dark:border-white/10 dark:bg-[#171717]">
          <DialogHeader className="border-b border-[#EFEFEF] px-5 py-4 dark:border-white/10">
            <DialogTitle className="text-[18px] font-semibold text-black dark:text-zinc-50">
              Collect vehicle fee
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] leading-relaxed text-black/60 dark:text-zinc-400">
              Choose which terms or months to collect for{" "}
              {pendingCollectStudent?.name ?? "this student"}. Only billable periods are listed.
            </DialogDescription>
          </DialogHeader>
          <div className="px-5 py-4">
            <FeePeriodChecklist
              options={vehiclePeriodOptions.filter((o) =>
                billableVehiclePeriods.some(
                  (p) => p.trim().toLowerCase() === o.label.trim().toLowerCase(),
                ),
              )}
              selected={collectPeriods}
              onChange={setCollectPeriods}
              mode="select"
            />
          </div>
          <DialogFooter className="border-t border-[#EFEFEF] px-5 py-4 dark:border-white/10">
            <Button type="button" variant="outline" onClick={() => setCollectDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={collectPeriods.length === 0 || !pendingCollectStudent}
              className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
              onClick={() => {
                if (!pendingCollectStudent) return;
                setCollectDialogOpen(false);
                openCollectVehicleFee(pendingCollectStudent, collectPeriods);
              }}
            >
              Continue to Fee Collection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={addClassOpen}
        onOpenChange={(open) => {
          setAddClassOpen(open);
          resetAddClassFields();
        }}
      >
        <DialogContent className="max-w-sm rounded-xl">
          <DialogHeader>
            <DialogTitle>Add class</DialogTitle>
            <DialogDescription>
              Creates a class tier for admissions and fee posting.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void submitNewClass(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Class">
                <Input
                  value={newClassGrade}
                  onChange={(e) => setNewClassGrade(e.target.value)}
                  placeholder="e.g. Grade 4, 2025"
                  autoFocus
                />
              </FormField>
              <FormField label="Division">
                <Input
                  value={newClassSection}
                  onChange={(e) => setNewClassSection(e.target.value)}
                  placeholder="e.g. A, B"
                />
              </FormField>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setAddClassOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingClass || !newClassGrade.trim() || !newClassSection.trim()}
                className="rounded-full bg-[#0F766E] hover:bg-[#0D9488]"
              >
                {savingClass ? "Adding…" : "Add class"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
