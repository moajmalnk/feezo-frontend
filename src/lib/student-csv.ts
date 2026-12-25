import {
  composeClassName,
  normalizeGradeLabel,
  splitClassName,
  sumFeeSchedule,
  type ClassConfig,
  type Student,
} from "@/lib/tenant-store";
import { sanitizeStoredStudentDue } from "@/lib/student-due";

export type StudentCsvRow = {
  name: string;
  grade: string;
  division: string;
  /** Resolved class tier label used for enrollment (e.g. "Grade 1", "TLC - A"). */
  classLabel: string;
  guardian: string;
  phone: string;
  due: number;
  line: number;
  motherName?: string;
  /** ISO YYYY-MM-DD */
  dob?: string;
  gender?: "M" | "F";
  address?: string;
  email?: string;
  admissionNumber?: string;
};

export type StudentImportIssue = {
  line: number;
  rowLabel: string;
  message: string;
};

export type StudentImportParse = {
  rows: StudentCsvRow[];
  issues: StudentImportIssue[];
  /** True when the first row was recognised as a header row. */
  hasHeader: boolean;
};

const NAME_ALIASES = ["name", "student", "student name", "student_name", "full name"];
const MOTHER_ALIASES = ["mother name", "mother's name", "mothers name", "mother"];
const DOB_ALIASES = ["date of birth", "data of birth", "dob", "birth date", "birthdate", "d.o.b"];
const GENDER_ALIASES = ["gender", "sex"];
const ADDRESS_ALIASES = ["address", "home address", "residential address"];
const PIN_ALIASES = ["pin code", "pincode", "pin", "postal code", "zip", "zip code"];
const EMAIL_ALIASES = ["email", "e-mail", "email id", "mail"];
const ADMISSION_ALIASES = [
  "admission number",
  "admission no",
  "admission no.",
  "adm no",
  "adm no.",
  "admission",
];

const MAX_CLASS_LABEL = 40;
const MAX_DIVISION_LABEL = 12;
const MAX_NAME = 120;

/** Letters (any script), digits and common class punctuation — rejects binary garbage. */
const CLASS_LABEL_RE = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,:#_\-–—/()&+']*$/u;
const DIVISION_RE = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ]*$/u;
const PERSON_NAME_RE = /^[\p{L}\p{M}\p{N} .,'’()\-/&@]+$/u;

export function isPlausibleClassLabel(label: string): boolean {
  const t = label.trim();
  return t.length > 0 && t.length <= MAX_CLASS_LABEL && CLASS_LABEL_RE.test(t);
}

export function isPlausibleDivision(division: string): boolean {
  const t = division.trim();
  return !t || (t.length <= MAX_DIVISION_LABEL && DIVISION_RE.test(t));
}

function isPlausiblePersonName(name: string): boolean {
  const t = name.trim();
  return t.length > 0 && t.length <= MAX_NAME && PERSON_NAME_RE.test(t);
}
const CLASS_GRADE_ALIASES = ["class", "grade", "class/grade", "class name", "cls"];
const DIVISION_ALIASES = ["division", "div", "section", "sec"];
const GUARDIAN_ALIASES = [
  "guardian",
  "guardian name",
  "parent",
  "parent name",
  "father name",
  "father's name",
  "fathers name",
  "father",
  "mother name",
  "mother's name",
  "mothers name",
  "mother",
];
const PHONE_ALIASES = [
  "phone",
  "mobile",
  "contact",
  "whatsapp",
  "phone number",
  "mobile number",
  "contact number",
  "phone no",
  "phone no.",
  "mobile no",
  "father number",
  "father phone",
  "father mobile",
  "father's number",
  "parent number",
  "parent phone",
  "guardian phone",
  "guardian number",
];
const DUE_ALIASES = ["balance", "due", "fees", "outstanding", "fee due"];

export const STUDENT_CSV_HEADERS = [
  "Name",
  "Class",
  "Division",
  "Guardian",
  "Phone",
  "Balance",
] as const;

export function splitStudentClassForCsv(className: string): { grade: string; division: string } {
  const parts = splitClassName(className.trim());
  return {
    grade: parts.grade,
    division: parts.section,
  };
}

/** Build the enrolled class label from separate CSV columns (or legacy combined class cell). */
export function resolveStudentCsvClass(grade: string, division: string): string {
  const gradeLabel = grade.trim();
  const divisionLabel = division.trim().toUpperCase();
  if (gradeLabel && divisionLabel) {
    return composeClassName(gradeLabel, divisionLabel);
  }
  if (gradeLabel) {
    return parseClassLabel(gradeLabel).className;
  }
  return "";
}

function detectDelimiter(headerLine: string): string {
  const counts = [
    [",", (headerLine.match(/,/g) ?? []).length],
    [";", (headerLine.match(/;/g) ?? []).length],
    ["\t", (headerLine.match(/\t/g) ?? []).length],
  ] as const;
  return counts.reduce((best, cur) => (cur[1] > best[1] ? cur : best))[0];
}

/** RFC 4180-style CSV/TSV split that keeps quoted commas. */
export function parseCsvText(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  if (!src.trim()) return [];
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = detectDelimiter(firstLine);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
      continue;
    }
    if (ch === "\n" || (ch === "\r" && next === "\n")) {
      if (ch === "\r") i += 1;
      row.push(cell.trim());
      if (row.some((c) => c)) rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    if (ch !== "\r") cell += ch;
  }
  row.push(cell.trim());
  if (row.some((c) => c)) rows.push(row);
  return rows;
}

function headerKey(value: string): string {
  return value.toLowerCase().replace(/[_/]+/g, " ").replace(/\s+/g, " ").trim();
}

function columnIndex(headers: string[], aliases: string[]): number {
  const normalized = headers.map(headerKey);
  for (const alias of aliases) {
    const idx = normalized.indexOf(headerKey(alias));
    if (idx >= 0) return idx;
  }
  return -1;
}

function parseGender(raw: string): "M" | "F" | undefined {
  const v = raw.trim().toLowerCase();
  if (!v) return undefined;
  if (/^(m|male|boy)$/.test(v)) return "M";
  if (/^(f|female|girl)$/.test(v)) return "F";
  return undefined;
}

/** DD-MM-YYYY / DD/MM/YY / YYYY-MM-DD → YYYY-MM-DD (Indian day-first order). */
function parseDobIso(raw: string): string | undefined {
  // Excel cells sometimes wrap as "31-\n10-\n2019".
  const t = raw.replace(/\s+/g, "").trim();
  if (!t) return undefined;
  let y: number, m: number, d: number;
  const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const dmy = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (iso) {
    [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (dmy) {
    d = Number(dmy[1]);
    m = Number(dmy[2]);
    y = Number(dmy[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
  } else {
    return undefined;
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return undefined;
  }
  if (y < 1950 || date.getTime() > Date.now()) return undefined;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function looksLikeHeader(cells: string[]): boolean {
  // Require real Name + Class columns — a title like "Students List" must not win.
  return (
    columnIndex(cells, NAME_ALIASES) >= 0 && columnIndex(cells, CLASS_GRADE_ALIASES) >= 0
  );
}

/** Score how many recognised student columns a candidate header row has. */
function headerRowScore(cells: string[]): number {
  if (!looksLikeHeader(cells)) return 0;
  let score = 2;
  for (const aliases of [
    DIVISION_ALIASES,
    GUARDIAN_ALIASES,
    PHONE_ALIASES,
    DUE_ALIASES,
    DOB_ALIASES,
    GENDER_ALIASES,
    ADMISSION_ALIASES,
    MOTHER_ALIASES,
  ]) {
    if (columnIndex(cells, aliases) >= 0) score += 1;
  }
  return score;
}

/**
 * Find the header row in the first few lines (school exports often put a title above it).
 * Returns -1 when no Name+Class header is found (positional template fallback).
 */
function findHeaderRowIndex(table: string[][]): number {
  const scan = Math.min(table.length, 15);
  let bestIdx = -1;
  let bestScore = 0;
  for (let i = 0; i < scan; i++) {
    const score = headerRowScore(table[i] ?? []);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function parseDue(raw: string): number {
  const n = Number(String(raw).replace(/[^0-9.-]/g, ""));
  return sanitizeStoredStudentDue(n);
}

export function parseStudentCsv(text: string): StudentCsvRow[] {
  return parseStudentTable(parseCsvText(text)).rows;
}

/**
 * Parse a student sheet (CSV or Excel, already split into cells). Rows with an unreadable
 * name or class are reported in `issues` instead of creating garbage class tiers.
 */
export function parseStudentTable(table: string[][]): StudentImportParse {
  if (!table.length) return { rows: [], issues: [], hasHeader: false };

  let hasHeader = false;
  let motherIdx = -1;
  let dobIdx = -1;
  let genderIdx = -1;
  let addressIdx = -1;
  let pinIdx = -1;
  let emailIdx = -1;
  let admissionIdx = -1;
  let start = 0;
  let nameIdx = 0;
  let classIdx = 1;
  let divisionIdx = -1;
  let guardianIdx = 2;
  let phoneIdx = 3;
  let dueIdx = 4;

  const headerRowIdx = findHeaderRowIndex(table);
  if (headerRowIdx >= 0) {
    const headers = table[headerRowIdx] ?? [];
    nameIdx = columnIndex(headers, NAME_ALIASES);
    classIdx = columnIndex(headers, CLASS_GRADE_ALIASES);
    divisionIdx = columnIndex(headers, DIVISION_ALIASES);
    guardianIdx = columnIndex(headers, GUARDIAN_ALIASES);
    phoneIdx = columnIndex(headers, PHONE_ALIASES);
    dueIdx = columnIndex(headers, DUE_ALIASES);
    if (nameIdx < 0) nameIdx = 0;
    if (classIdx < 0) classIdx = 1;
    if (guardianIdx < 0) guardianIdx = divisionIdx >= 0 ? 3 : 2;
    if (phoneIdx < 0) phoneIdx = guardianIdx + 1;
    if (dueIdx < 0) dueIdx = phoneIdx + 1;
    motherIdx = columnIndex(headers, MOTHER_ALIASES);
    dobIdx = columnIndex(headers, DOB_ALIASES);
    genderIdx = columnIndex(headers, GENDER_ALIASES);
    addressIdx = columnIndex(headers, ADDRESS_ALIASES);
    pinIdx = columnIndex(headers, PIN_ALIASES);
    emailIdx = columnIndex(headers, EMAIL_ALIASES);
    admissionIdx = columnIndex(headers, ADMISSION_ALIASES);
    if (guardianIdx === motherIdx) motherIdx = -1;
    start = headerRowIdx + 1;
    hasHeader = true;
  }

  const at = (cells: string[], idx: number) => (idx >= 0 ? (cells[idx] ?? "").trim() : "");
  const rows: StudentCsvRow[] = [];
  const issues: StudentImportIssue[] = [];
  for (let i = start; i < table.length; i++) {
    const cells = table[i] ?? [];
    const line = i + 1;
    const name = at(cells, nameIdx).replace(/\s+/g, " ");
    if (!name) continue;
    const rowLabel = name.length > 32 ? `${name.slice(0, 32)}…` : name;

    if (!isPlausiblePersonName(name)) {
      issues.push({ line, rowLabel: `Row ${line}`, message: "Student name is unreadable" });
      continue;
    }

    const grade = at(cells, classIdx).replace(/\s+/g, " ");
    const division = at(cells, divisionIdx);
    if (grade && !isPlausibleClassLabel(grade)) {
      issues.push({ line, rowLabel, message: `Class "${grade.slice(0, 20)}" is not valid` });
      continue;
    }
    if (!isPlausibleDivision(division)) {
      issues.push({
        line,
        rowLabel,
        message: `Division "${division.slice(0, 12)}" is not valid (use A, B, C…)`,
      });
      continue;
    }

    const classLabel = resolveStudentCsvClass(grade, division);
    const pin = at(cells, pinIdx).replace(/\s+/g, "");
    const addressBase = at(cells, addressIdx).replace(/\s+/g, " ");
    const address =
      addressBase && pin && !addressBase.includes(pin)
        ? `${addressBase}, PIN ${pin}`
        : addressBase || (pin ? `PIN ${pin}` : "");
    const email = at(cells, emailIdx);

    rows.push({
      name,
      grade,
      division,
      classLabel,
      guardian: at(cells, guardianIdx),
      phone: at(cells, phoneIdx),
      due: parseDue(at(cells, dueIdx)),
      line,
      motherName: at(cells, motherIdx) || undefined,
      dob: parseDobIso(at(cells, dobIdx)),
      gender: parseGender(at(cells, genderIdx)),
      address: address || undefined,
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
      admissionNumber: at(cells, admissionIdx) || undefined,
    });
  }
  return { rows, issues, hasHeader };
}

export function parseClassLabel(raw: string): {
  grade: string;
  section: string;
  className: string;
} {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return { grade: "", section: "", className: "" };

  const dashed = cleaned.match(/^(.+?)\s*[-–—]\s*([A-Za-z0-9]{1,6})$/);
  if (dashed) {
    const grade = normalizeGradeLabel(dashed[1].trim());
    const section = dashed[2].trim().toUpperCase();
    return { grade, section, className: composeClassName(grade, section) };
  }

  const spaced = cleaned.match(/^(.+?)\s+([A-Za-z])$/);
  if (spaced) {
    const grade = normalizeGradeLabel(spaced[1].trim());
    const section = spaced[2].trim().toUpperCase();
    return { grade, section, className: composeClassName(grade, section) };
  }

  // Compact labels used in search and imports: "1A", "Grade1A", "Class 10B".
  const compact = cleaned.match(
    /^(?:(?:grade|class|std\.?|standard|g)\s*[.\-]?\s*)?(\d{1,2})\s*([A-Za-z]{1,6})$/i,
  );
  if (compact) {
    const grade = normalizeGradeLabel(compact[1]);
    const section = compact[2].trim().toUpperCase();
    return { grade, section, className: composeClassName(grade, section) };
  }

  const parts = splitClassName(cleaned);
  return {
    grade: parts.grade,
    section: parts.section,
    className: composeClassName(parts.grade, parts.section) || parts.grade || cleaned,
  };
}

/** Compact class key so "Grade 1 - A", "1-A", and "1A" compare equal. */
export function compactClassSearchKey(value: string): string {
  const parsed = parseClassLabel(value);
  const source = (parsed.className || value).trim().toLowerCase();
  return source.replace(/\b(?:grade|class|std\.?|standard)\b/g, "").replace(/[^a-z0-9]+/g, "");
}

/** Canonical class name for reports when enrollment stored an id or alias. */
export function resolveReportClassLabel(
  raw: string,
  classes: ClassConfig[] = [],
): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "—") return trimmed || "—";
  return resolveClassConfigForStudent(classes, trimmed)?.className.trim() || trimmed;
}

/**
 * True when a typed class query matches an enrolled/class label, including aliases
 * such as "1A" for "Grade 1 - A" and class ids resolved through the class catalog.
 */
export function classLabelMatchesQuery(
  classLabel: string,
  query: string,
  classes: ClassConfig[] = [],
): boolean {
  const cls = classLabel.trim();
  const q = query.trim();
  if (!cls || !q) return false;

  const needle = q.toLowerCase();
  const labels = new Set<string>([cls]);
  const resolved = classes.length ? resolveClassConfigForStudent(classes, cls) : undefined;
  if (resolved) {
    labels.add(resolved.className);
    labels.add(resolved.grade);
    labels.add(resolved.section);
    labels.add(resolved.id);
    const composed = composeClassName(resolved.grade || "", resolved.section || "");
    if (composed) labels.add(composed);
  }

  for (const label of labels) {
    if (label && label.toLowerCase().includes(needle)) return true;
  }

  if (classes.length && studentEnrolledInClassLabel(cls, q, classes)) return true;

  const compactNeedle = compactClassSearchKey(q);
  if (compactNeedle.length < 2) return false;
  for (const label of labels) {
    if (!label) continue;
    if (compactClassSearchKey(label) === compactNeedle) return true;
  }
  return false;
}

export function normalizeClassLabelKey(className: string): string {
  const parts = splitClassName(className);
  const canonical = composeClassName(parts.grade, parts.section) || className.trim();
  return canonical
    .trim()
    .toLowerCase()
    .replace(/\s*[-–—]\s*/g, "-")
    .replace(/\s+/g, " ");
}

/** Class tier labels where this staff member is the class teacher. */
export function assignedClassNamesForStaff(
  classes: Array<
    Pick<ClassConfig, "className" | "grade" | "section" | "classTeacherId">
  >,
  staffId: string,
): string[] {
  const id = staffId.trim();
  if (!id) return [];
  const names: string[] = [];
  for (const row of classes) {
    if ((row.classTeacherId ?? "").trim() !== id) continue;
    const name = (row.className || composeClassName(row.grade, row.section)).trim();
    if (name) names.push(name);
  }
  return names;
}

export function studentInAssignedClasses(
  studentCls: string,
  assignedClassNames: string[],
): boolean {
  if (!assignedClassNames.length) return false;
  const key = normalizeClassLabelKey(studentCls);
  if (!key) return false;
  return assignedClassNames.some((name) => normalizeClassLabelKey(name) === key);
}

export function findMissingClassTiers(
  classes: ClassConfig[],
  enrolledClassLabels: string[],
): ClassConfig[] {
  const pool = [...classes];
  const created: ClassConfig[] = [];
  const knownKeys = new Set<string>();
  for (const cls of pool) {
    const identity = classIdentityKey(cls);
    if (identity) knownKeys.add(identity);
    knownKeys.add(normalizeClassLabelKey(cls.className));
  }

  const uniqueLabels = Array.from(
    new Set(enrolledClassLabels.map((label) => label.trim()).filter(Boolean)),
  );

  for (const label of uniqueLabels) {
    const parsed = parseClassLabel(label);
    const canonical = parsed.className || label;
    const key = normalizeClassLabelKey(canonical);
    if (knownKeys.has(key)) continue;

    const existing = matchExistingClass(pool, label);
    if (existing) {
      knownKeys.add(normalizeClassLabelKey(existing.className));
      continue;
    }

    const id = nextPrefixedId("CLS", [...pool.map((c) => c.id), ...created.map((c) => c.id)], 3);
    const createdClass = buildClassFromLabel(id, label);
    pool.push(createdClass);
    created.push(createdClass);
    knownKeys.add(normalizeClassLabelKey(createdClass.className));
  }

  return created;
}

/** Canonical Class↔Grade + division key for dedupe (Class 1 - A ≡ Grade 1 - A). */
export function classIdentityKey(
  cls: Pick<ClassConfig, "className" | "grade" | "section">,
): string {
  const parts = splitClassName(cls.className);
  const grade = normalizeGradeLabel((cls.grade || parts.grade || "").trim());
  const section = (cls.section || parts.section || "").trim();
  const composed = composeClassName(grade, section) || cls.className.trim();
  return normalizeClassLabelKey(composed);
}

function classFeeTotal(c: ClassConfig): number {
  return sumFeeSchedule(c.feeSchedule) || Math.max(0, Math.round(c.tuitionFeeAmount) || 0);
}

function classCycleScore(c: ClassConfig): number {
  return c.billingCycle === "Term" ? 2 : c.billingCycle === "Annually" ? 1 : 0;
}

/**
 * Prefer the funded Term/Annual tier (and assigned teacher) over empty Monthly shells.
 * Never picks a zero-fee shell when a configured twin exists.
 */
export function preferFundedClassConfig(candidates: ClassConfig[]): ClassConfig {
  return candidates.slice().sort((a, b) => {
    const feeDiff = classFeeTotal(b) - classFeeTotal(a);
    if (feeDiff !== 0) return feeDiff;
    const cycleDiff = classCycleScore(b) - classCycleScore(a);
    if (cycleDiff !== 0) return cycleDiff;
    const scheduleDiff = (b.feeSchedule?.length ?? 0) - (a.feeSchedule?.length ?? 0);
    if (scheduleDiff !== 0) return scheduleDiff;
    const teacherA = Boolean(a.classTeacherId?.trim());
    const teacherB = Boolean(b.classTeacherId?.trim());
    if (teacherA !== teacherB) return teacherB ? 1 : -1;
    return a.id.localeCompare(b.id);
  })[0]!;
}

/** Empty Monthly/zero-fee row with no teacher — safe to recycle when a funded twin exists. */
export function isEmptyClassShell(c: ClassConfig): boolean {
  return classFeeTotal(c) <= 0 && !(c.feeSchedule?.length) && !c.classTeacherId?.trim();
}

/**
 * Fold disposable twin fields into the keep row without clobbering fees.
 * Teacher / vehicle fee fill gaps only; schedule & billing stay on the funded keep.
 */
export function mergeClassConfigFields(keep: ClassConfig, twins: ClassConfig[]): ClassConfig {
  let next = { ...keep, feeSchedule: [...(keep.feeSchedule ?? [])] };
  for (const twin of twins) {
    if (!next.classTeacherId?.trim() && twin.classTeacherId?.trim()) {
      next = { ...next, classTeacherId: twin.classTeacherId };
    }
    if ((next.vehicleFeeAmount ?? 0) <= 0 && (twin.vehicleFeeAmount ?? 0) > 0) {
      next = { ...next, vehicleFeeAmount: twin.vehicleFeeAmount };
    }
    if (!next.feeCollectionStartMonth?.trim() && twin.feeCollectionStartMonth?.trim()) {
      next = { ...next, feeCollectionStartMonth: twin.feeCollectionStartMonth };
    }
  }
  return next;
}

export type ClassDuplicateMergePlan = {
  keepIds: string[];
  recycleIds: string[];
  merges: Array<{
    keepId: string;
    recycleIds: string[];
    identityKey: string;
    keepClassName: string;
    mergedKeep: ClassConfig;
  }>;
};

/**
 * Keep one canonical tier per grade+division. Recycle only empty Monthly shells so
 * funded Term schedules and teachers are never discarded.
 */
export function planClassDuplicateMerge(existing: ClassConfig[]): ClassDuplicateMergePlan {
  const groups = new Map<string, ClassConfig[]>();
  for (const cls of existing) {
    const key = classIdentityKey(cls);
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(cls);
    groups.set(key, list);
  }

  const keepIds: string[] = [];
  const recycleIds: string[] = [];
  const merges: ClassDuplicateMergePlan["merges"] = [];

  for (const [identityKey, list] of groups) {
    if (list.length === 1) {
      keepIds.push(list[0]!.id);
      continue;
    }
    const keep = preferFundedClassConfig(list);
    const empties = list.filter((c) => c.id !== keep.id && isEmptyClassShell(c));
    keepIds.push(keep.id);
    if (!empties.length) continue;
    const emptyIds = empties.map((c) => c.id);
    recycleIds.push(...emptyIds);
    merges.push({
      keepId: keep.id,
      recycleIds: emptyIds,
      identityKey,
      keepClassName: keep.className,
      mergedKeep: mergeClassConfigFields(keep, empties),
    });
  }

  const keepSet = new Set(keepIds);
  return {
    keepIds,
    recycleIds: [...new Set(recycleIds)].filter((id) => !keepSet.has(id)),
    merges,
  };
}

/** How many empty Monthly shells sit beside a funded twin. */
export function countClassDuplicateExtras(existing: ClassConfig[]): number {
  return planClassDuplicateMerge(existing).recycleIds.length;
}

export function matchExistingClass(classes: ClassConfig[], label: string): ClassConfig | undefined {
  const matches = matchExistingClasses(classes, label);
  if (!matches.length) return undefined;
  return preferFundedClassConfig(matches);
}

function classIdBase(id: string): string {
  return id.trim().replace(/--[A-Za-z0-9]+$/, "").toLowerCase();
}

/** True when a student/class label is the class public id (including year-cloned ids). */
export function classIdMatchesLabel(classId: string, label: string): boolean {
  const id = classId.trim().toLowerCase();
  const needle = label.trim().toLowerCase();
  if (!id || !needle) return false;
  if (id === needle) return true;
  const idBase = classIdBase(classId);
  const needleBase = classIdBase(label);
  return Boolean(idBase) && (idBase === needle || id === needleBase || idBase === needleBase);
}

function classGradeKey(cls: ClassConfig): string {
  const parts = splitClassName(cls.className);
  return normalizeClassLabelKey((cls.grade || parts.grade || cls.className).trim());
}

/** All class tiers that fuzzy-match a student/class label (Class 1 - A ≡ Grade 1 - A). */
export function matchExistingClasses(classes: ClassConfig[], label: string): ClassConfig[] {
  const trimmed = label.trim();
  if (!trimmed) return [];
  const parsed = parseClassLabel(trimmed);
  const needleKey = normalizeClassLabelKey(parsed.className);
  const matched = new Map<string, ClassConfig>();
  const add = (cls: ClassConfig) => {
    if (!matched.has(cls.id)) matched.set(cls.id, cls);
  };

  const lower = trimmed.toLowerCase();
  for (const cls of classes) {
    if (classIdMatchesLabel(cls.id, trimmed)) add(cls);
    if (cls.className.trim().toLowerCase() === lower) add(cls);
  }
  // Prefer an exact id / class-name hit so a class literally named "1A" is not
  // rewritten to "Grade 1 - A" before catalog lookup.
  if (matched.size > 0) {
    const keys = new Set(
      Array.from(matched.values())
        .map((cls) => classIdentityKey(cls))
        .filter(Boolean),
    );
    for (const cls of classes) {
      if (keys.has(classIdentityKey(cls))) add(cls);
    }
    return Array.from(matched.values());
  }

  if (needleKey) {
    for (const cls of classes) {
      if (classIdentityKey(cls) === needleKey) {
        add(cls);
        continue;
      }
      if (normalizeClassLabelKey(cls.className) === needleKey) {
        add(cls);
        continue;
      }
      const parts = splitClassName(cls.className);
      const grade = (cls.grade || parts.grade || "").trim();
      const section = (cls.section || parts.section || "").trim();
      if (
        normalizeClassLabelKey(grade) === normalizeClassLabelKey(parsed.grade) &&
        normalizeClassLabelKey(section) === normalizeClassLabelKey(parsed.section) &&
        Boolean(parsed.grade)
      ) {
        add(cls);
      }
    }
  }

  // Grade-only enrollment ("LKG", "TT") maps to the single class tier for that grade.
  if (parsed.grade && !parsed.section) {
    const gradeNeedle = normalizeClassLabelKey(parsed.grade);
    const gradeMatches = classes.filter((cls) => classGradeKey(cls) === gradeNeedle);
    const identities = new Set(gradeMatches.map((cls) => classIdentityKey(cls)).filter(Boolean));
    if (identities.size === 1) {
      for (const cls of gradeMatches) add(cls);
    }
  }

  return Array.from(matched.values());
}

/**
 * Resolve the class tier used for fee statements / collection.
 * Prefers the funded Term/Annual schedule when duplicate empty Monthly tiers exist
 * for the same Class/Grade label.
 */
export function resolveClassConfigForStudent(
  classes: ClassConfig[],
  studentCls: string,
): ClassConfig | undefined {
  const trimmed = studentCls.trim();
  if (!trimmed) return undefined;
  const matches = matchExistingClasses(classes, trimmed);
  if (matches.length === 0) {
    return classes.find((c) => c.className === trimmed || classIdMatchesLabel(c.id, trimmed));
  }
  return preferFundedClassConfig(matches);
}

/** Student belongs to the selected Receive Payment class, including id / grade aliases. */
export function studentEnrolledInClassLabel(
  studentCls: string,
  selectedClass: string,
  classes: ClassConfig[],
): boolean {
  const enrolled = studentCls.trim();
  const selected = selectedClass.trim();
  if (!enrolled || !selected) return false;
  if (normalizeClassLabelKey(enrolled) === normalizeClassLabelKey(selected)) return true;
  const studentClass = resolveClassConfigForStudent(classes, enrolled);
  const selectedTier = resolveClassConfigForStudent(classes, selected);
  if (studentClass && selectedTier) {
    return classIdentityKey(studentClass) === classIdentityKey(selectedTier);
  }
  if (
    studentClass &&
    normalizeClassLabelKey(studentClass.className) === normalizeClassLabelKey(selected)
  ) {
    return true;
  }
  if (
    selectedTier &&
    normalizeClassLabelKey(enrolled) === normalizeClassLabelKey(selectedTier.className)
  ) {
    return true;
  }
  return false;
}

export function buildClassFromLabel(id: string, label: string): ClassConfig {
  const parsed = parseClassLabel(label);
  return {
    id,
    className: parsed.className,
    grade: parsed.grade || parsed.className,
    section: parsed.section,
    tuitionFeeAmount: 0,
    vehicleFeeAmount: 0,
    billingCycle: "Monthly",
    feeAmountMode: "fixed",
    feeSchedule: [],
  };
}

export function nextPrefixedId(prefix: string, existing: string[], pad = 4): string {
  let max = 0;
  const re = new RegExp(`^${prefix}-(\\d+)$`, "i");
  for (const id of existing) {
    const match = id.match(re);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${String(max + 1).padStart(pad, "0")}`;
}

function digits(value?: string): string {
  return (value ?? "").replace(/\D/g, "");
}

export function isDuplicateStudent(
  existing: Student[],
  row: Pick<StudentCsvRow, "name" | "phone"> & { className: string },
): boolean {
  const name = row.name.trim().toLowerCase();
  const phone = digits(row.phone);
  return existing.some((student) => {
    if (student.deletedAt) return false;
    if (student.name.trim().toLowerCase() !== name) return false;
    if (phone && digits(student.phone) && digits(student.phone) === phone) return true;
    if (!phone && student.cls.trim().toLowerCase() === row.className.toLowerCase()) {
      return true;
    }
    return false;
  });
}
