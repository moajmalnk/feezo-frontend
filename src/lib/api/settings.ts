import { ApiError, apiRequest, getApiToken } from "@/lib/api/client";
import { type CurrencyCode, normalizeCurrency } from "@/lib/locale/currencies";
import { normalizeTimezone, setOrgTimezone, type TimezoneCode } from "@/lib/locale/timezones";
import { setOrgCurrency } from "@/lib/money";
import type {
  ClassConfig,
  Department,
  LeaveType,
  PaymentCategory,
  Role,
  SchoolDetails,
  ThemeSettings,
  TransportRoute,
  TransportVehicle,
} from "@/lib/tenant-store";

function hasToken() {
  return Boolean(getApiToken());
}

function isDuplicateKeyError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.status === 409) return true;
  return /duplicate entry|integrity constraint/i.test(err.message);
}

/** POST again without id so the server can mint a free public_id. */
async function postWithoutClientId<T extends { id?: string }>(
  path: string,
  body: T,
): Promise<T> {
  const { id: _ignored, ...rest } = body;
  return apiRequest<T>(path, {
    method: "POST",
    body: { ...rest, id: "" },
  });
}

function isDataUrl(value?: string | null): boolean {
  return typeof value === "string" && value.startsWith("data:");
}

export async function apiUploadDataUrl(
  dataUrl: string,
  kind: "logo" | "letterhead" | "photo" | "document" | "seal" | "signature",
  fileName?: string,
): Promise<string> {
  const data = await apiRequest<{ url: string; path?: string }>("/api/upload.php", {
    method: "POST",
    body: { dataUrl, kind, fileName },
  });
  // Prefer relative /api/media.php path — works via Vite proxy locally and
  // resolveMediaUrl() in production. Absolute api.feezo.app URLs break logos on localhost.
  if (typeof data.path === "string" && data.path.startsWith("/api/media.php")) {
    return data.path;
  }
  return data.url;
}

/**
 * Persist school identity for the active campus (`X-Branch-Id`).
 * Branding (logo/letterhead/seal/signature/name) is campus-scoped; theme/years
 * extras remain organization-wide when the API stores them at tenant level.
 */
export async function apiSaveSchoolDetails(
  schoolDetails: SchoolDetails,
  extras?: {
    themeSettings?: ThemeSettings;
    academicYear?: string;
    academicYears?: string[];
    currency?: CurrencyCode;
  },
): Promise<SchoolDetails> {
  if (!hasToken()) return schoolDetails;

  let next = { ...schoolDetails };
  if (isDataUrl(next.logoUrl)) {
    next.logoUrl = await apiUploadDataUrl(next.logoUrl!, "logo", "logo.png");
  }
  if (isDataUrl(next.letterheadUrl)) {
    next.letterheadUrl = await apiUploadDataUrl(
      next.letterheadUrl!,
      "letterhead",
      "letterhead.png",
    );
  }
  if (isDataUrl(next.sealUrl)) {
    next.sealUrl = await apiUploadDataUrl(next.sealUrl!, "seal", "seal.png");
  }
  if (isDataUrl(next.signatureUrl)) {
    next.signatureUrl = await apiUploadDataUrl(next.signatureUrl!, "signature", "signature.png");
  }

  const data = await apiRequest<{
    schoolDetails: SchoolDetails;
    currency?: string;
  }>("/api/settings/school.php", {
    method: "PUT",
    body: {
      schoolDetails: {
        ...next,
        logoUrl: next.logoUrl ?? null,
        letterheadUrl: next.letterheadUrl ?? null,
        sealUrl: next.sealUrl ?? null,
        signatureUrl: next.signatureUrl ?? null,
      },
      themeSettings: extras?.themeSettings,
      academicYear: extras?.academicYear,
      academicYears: extras?.academicYears,
      currency: extras?.currency,
    },
  });
  if (data.currency) setOrgCurrency(data.currency);
  if ((data as { timezone?: unknown }).timezone) {
    setOrgTimezone((data as { timezone?: unknown }).timezone);
  }
  return data.schoolDetails;
}

/** Persist the organization base currency (labels only — stored amounts are never converted). */
export async function apiSaveOrgCurrency(currency: CurrencyCode): Promise<CurrencyCode> {
  if (!hasToken()) {
    setOrgCurrency(currency);
    return currency;
  }
  const data = await apiRequest<{ currency?: string }>("/api/settings/school.php", {
    method: "PUT",
    body: { currency },
  });
  const saved = normalizeCurrency(data.currency, currency);
  setOrgCurrency(saved);
  return saved;
}

/** Persist the organization base timezone (Backup schedule wall clock). */
export async function apiSaveOrgTimezone(timezone: TimezoneCode): Promise<TimezoneCode> {
  if (!hasToken()) {
    setOrgTimezone(timezone);
    return timezone;
  }
  const data = await apiRequest<{ timezone?: string }>("/api/settings/school.php", {
    method: "PUT",
    body: { timezone },
  });
  const saved = normalizeTimezone(data.timezone, timezone);
  setOrgTimezone(saved);
  return saved;
}

/** Persist workspace theme (mode, dock, brand colors) without rewriting school identity. */
export async function apiSyncThemeSettings(themeSettings: ThemeSettings): Promise<ThemeSettings> {
  if (!hasToken()) return themeSettings;
  const data = await apiRequest<{ themeSettings?: ThemeSettings }>("/api/settings/school.php", {
    method: "PUT",
    body: { themeSettings },
  });
  return data.themeSettings ?? themeSettings;
}

/** Persist academic / financial year list + active year to the server. */
export async function apiSyncAcademicYears(input: {
  academicYears: string[];
  academicYear: string;
  closedAcademicYears?: string[];
  renameAcademicYear?: { from: string; to: string };
}): Promise<{
  academicYears: string[];
  academicYear: string;
  closedAcademicYears: string[];
}> {
  if (!hasToken()) {
    return {
      academicYears: input.academicYears,
      academicYear: input.academicYear,
      closedAcademicYears: input.closedAcademicYears ?? [],
    };
  }
  const data = await apiRequest<{
    academicYears: string[];
    academicYear: string;
    closedAcademicYears?: string[];
  }>("/api/settings/school.php", {
    method: "PUT",
    body: {
      academicYears: input.academicYears,
      academicYear: input.academicYear,
      closedAcademicYears: input.closedAcademicYears ?? [],
      renameAcademicYear: input.renameAcademicYear,
    },
  });
  return {
    academicYears: data.academicYears?.length ? data.academicYears : input.academicYears,
    academicYear: data.academicYear || input.academicYear,
    closedAcademicYears: Array.isArray(data.closedAcademicYears)
      ? data.closedAcademicYears
      : (input.closedAcademicYears ?? []),
  };
}

export async function apiUpsertFeeTerm(term: {
  id: string;
  kind: string;
  periodMode?: string;
  label: string;
  academicYear?: string;
  startDate?: string;
  endDate?: string;
  feeAmount?: number | null;
  coverage?: string;
}): Promise<void> {
  if (!hasToken()) return;
  const list = await apiRequest<Array<{ id: string }>>("/api/settings/fees.php");
  const exists = list.some((t) => t.id === term.id);
  await apiRequest("/api/settings/fees.php", {
    method: exists ? "PUT" : "POST",
    body: term,
  });
}

export async function apiDeleteFeeTerm(id: string): Promise<void> {
  if (!hasToken()) return;
  await apiRequest(`/api/settings/fees.php?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function apiUpsertClass(cls: ClassConfig): Promise<ClassConfig> {
  if (!hasToken()) return cls;
  const list = await apiRequest<ClassConfig[]>("/api/settings/classes.php");
  const exists = list.some((c) => c.id === cls.id);
  if (exists) {
    return apiRequest<ClassConfig>("/api/settings/classes.php", {
      method: "PUT",
      body: cls,
    });
  }
  try {
    return await apiRequest<ClassConfig>("/api/settings/classes.php", {
      method: "POST",
      body: cls,
    });
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;
    return postWithoutClientId("/api/settings/classes.php", cls);
  }
}

export async function apiDeleteClass(id: string): Promise<void> {
  if (!hasToken()) return;
  try {
    await apiRequest("/api/settings/classes.php", {
      method: "POST",
      body: { id, _delete: true },
    });
    return;
  } catch (err) {
    // 409 = students still enrolled — never swallow.
    if (!(err instanceof ApiError) || ![404, 405, 422].includes(err.status)) {
      throw err;
    }
  }
  try {
    await apiRequest(`/api/settings/classes.php?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: { id },
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      const list = await apiRequest<ClassConfig[]>("/api/settings/classes.php");
      if (!list.some((c) => c.id === id)) {
        return;
      }
    }
    throw err;
  }
}

type UpsertHttpMethod = "POST" | "PUT";

async function resolveUpsertMethod(
  listPath: string,
  id: string,
  method?: UpsertHttpMethod,
): Promise<UpsertHttpMethod> {
  if (method) return method;
  const list = await apiRequest<{ id: string }[]>(listPath);
  return list.some((row) => row.id === id) ? "PUT" : "POST";
}

export async function apiUpsertDepartment(
  dept: Department,
  options?: { method?: UpsertHttpMethod },
): Promise<Department> {
  if (!hasToken()) return dept;
  const method = await resolveUpsertMethod(
    "/api/settings/departments.php",
    dept.id,
    options?.method,
  );
  return apiRequest<Department>("/api/settings/departments.php", {
    method,
    body: dept,
  });
}

export async function apiDeleteDepartment(id: string): Promise<void> {
  if (!hasToken()) return;
  await apiRequest(`/api/settings/departments.php?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function apiUpsertLeaveType(leaveType: LeaveType): Promise<LeaveType> {
  if (!hasToken()) return leaveType;
  const list = await apiRequest<LeaveType[]>("/api/settings/leave-types.php");
  const exists = list.some((t) => t.id === leaveType.id);
  return apiRequest<LeaveType>("/api/settings/leave-types.php", {
    method: exists ? "PUT" : "POST",
    body: leaveType,
  });
}

export async function apiDeleteLeaveType(id: string): Promise<void> {
  if (!hasToken()) return;
  await apiRequest(`/api/settings/leave-types.php?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function apiUpsertRole(
  role: Role,
  options?: { method?: UpsertHttpMethod },
): Promise<Role> {
  if (!hasToken()) return role;
  const method = await resolveUpsertMethod("/api/settings/roles.php", role.id, options?.method);
  const raw = await apiRequest<Role[] | Role>("/api/settings/roles.php", {
    method,
    body: role,
  });
  if (Array.isArray(raw)) {
    return (
      raw.find((r) => r.id === role.id) ??
      raw.find((r) => r.title === role.title && r.departmentId === role.departmentId) ??
      role
    );
  }
  return raw;
}

export async function apiDeleteRole(id: string): Promise<void> {
  if (!hasToken()) return;
  await apiRequest(`/api/settings/roles.php?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function apiUpsertPaymentCategory(cat: PaymentCategory): Promise<PaymentCategory> {
  if (!hasToken()) return cat;
  const list = await apiRequest<PaymentCategory[]>("/api/settings/fees.php?resource=categories");
  const exists = list.some((c) => c.id === cat.id);
  if (exists) {
    return apiRequest<PaymentCategory>("/api/settings/fees.php?resource=categories", {
      method: "PUT",
      body: cat,
    });
  }
  return apiRequest<PaymentCategory>("/api/settings/fees.php?resource=categories", {
    method: "POST",
    body: cat,
  });
}

export async function apiDeletePaymentCategory(id: string): Promise<void> {
  if (!hasToken()) return;
  await apiRequest(`/api/settings/fees.php?resource=categories&id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function apiUpsertTransportRoute(route: TransportRoute): Promise<TransportRoute> {
  if (!hasToken()) return route;
  const list = await apiRequest<TransportRoute[]>("/api/settings/transport.php");
  const exists = list.some((r) => r.id === route.id);
  if (exists) {
    return apiRequest<TransportRoute>("/api/settings/transport.php", {
      method: "PUT",
      body: route,
    });
  }
  try {
    return await apiRequest<TransportRoute>("/api/settings/transport.php", {
      method: "POST",
      body: route,
    });
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;
    return postWithoutClientId("/api/settings/transport.php", route);
  }
}

export async function apiDeleteTransportRoute(id: string): Promise<void> {
  if (!hasToken()) return;
  await apiRequest(`/api/settings/transport.php?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function apiUpsertVehicle(vehicle: TransportVehicle): Promise<TransportVehicle> {
  if (!hasToken()) return vehicle;
  const path = "/api/settings/transport.php?type=vehicles";
  const list = await apiRequest<TransportVehicle[]>(path);
  const exists = list.some((v) => v.id === vehicle.id);
  if (exists) {
    try {
      return await apiRequest<TransportVehicle>(path, {
        method: "PUT",
        body: vehicle,
      });
    } catch (err) {
      // Prefer POST upsert when PUT is blocked — transport.php updates by public_id.
      if (!(err instanceof ApiError) || err.status !== 405) throw err;
      return apiRequest<TransportVehicle>(path, {
        method: "POST",
        body: vehicle,
      });
    }
  }
  try {
    return await apiRequest<TransportVehicle>(path, {
      method: "POST",
      body: vehicle,
    });
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;
    return postWithoutClientId(path, vehicle);
  }
}

export async function apiDeleteVehicle(id: string): Promise<void> {
  if (!hasToken()) return;
  await apiRequest(`/api/settings/transport.php?type=vehicles&id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function apiUpsertTenantUser(user: {
  id: string;
  email: string;
  password: string;
  displayName: string;
  roleId?: string;
  staffId?: string;
  permissions: unknown;
  active: boolean;
  branchIds?: string[];
}): Promise<void> {
  if (!hasToken()) return;
  const list = await apiRequest<Array<{ id: string }>>("/api/settings/users.php");
  const exists = list.some((u) => u.id === user.id);
  await apiRequest("/api/settings/users.php", {
    method: exists ? "PUT" : "POST",
    body: user,
  });
}

export async function apiDeleteTenantUser(id: string): Promise<void> {
  if (!hasToken()) return;
  await apiRequest(`/api/settings/users.php?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function apiSyncActiveBranch(activeBranchId: string): Promise<void> {
  if (!hasToken() || !activeBranchId) return;
  await apiRequest("/api/settings/school.php", {
    method: "PUT",
    body: { activeBranchId },
  });
}

export type CampusBranchPayload = {
  id?: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  email?: string;
  lat?: number | null;
  lng?: number | null;
  isActive?: boolean;
  isMain?: boolean;
  /** Lower numbers appear first in the campus switcher. */
  sortOrder?: number;
  /** Seed catalogs + School Details from this campus (students/receipts stay empty). */
  copyFromId?: string;
};

export async function apiListBranches(): Promise<{
  branches: CampusBranchPayload[];
  activeBranchId: string | null;
}> {
  if (!hasToken()) {
    return { branches: [], activeBranchId: null };
  }
  return apiRequest("/api/settings/branches.php");
}

export async function apiUpsertBranch(
  branch: CampusBranchPayload,
  isNew: boolean,
): Promise<CampusBranchPayload> {
  if (!hasToken()) return branch;
  return apiRequest<CampusBranchPayload>("/api/settings/branches.php", {
    method: isNew ? "POST" : "PUT",
    body: branch,
  });
}

export async function apiDeleteBranch(id: string): Promise<void> {
  if (!hasToken()) return;
  await apiRequest(`/api/settings/branches.php?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/** Persist campus switcher order (1-based positions from array index). */
export async function apiReorderBranches(orderedIds: string[]): Promise<void> {
  if (!hasToken() || orderedIds.length === 0) return;
  const ids = orderedIds.map((id) => id.trim()).filter(Boolean);
  if (ids.length === 0) return;
  // `id` keeps older Hostinger builds from 422'ing; newer builds persist `reorder`.
  await apiRequest("/api/settings/branches.php", {
    method: "PUT",
    body: { id: ids[0], reorder: ids },
  });
}
