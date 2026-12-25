import { Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  FeeScheduleEditor,
  draftFromFeeSchedule,
  emptyFeeScheduleDraft,
  feeScheduleFromDraft,
  type FeeScheduleDraft,
} from "@/components/school/FeeScheduleEditor";
import {
  concessionScheduleReducesFee,
  defaultConcessionTierFromClass,
  defaultConcessionTierFromRoute,
  isConcessionTierEnabled,
  resolveVehicleConcessionSeed,
  standardTuitionScheduleTotal,
  standardVehicleScheduleTotal,
} from "@/lib/student-concession-fees";
import {
  findTransportRouteForStudent,
  resolveTransportFeeShift,
  scheduleSummary,
  withClassFeeSchedule,
  type ClassConfig,
  type FeeTerm,
  type StudentConcessionFeeTier,
  type StudentConcessionFees,
  type StudentConcessionOtherFee,
  type TransportRoute,
} from "@/lib/tenant-store";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/money";

export type StudentConcessionState = {
  hasConcession: boolean;
  concessionReason: string;
  concessionFees: StudentConcessionFees;
};

export function emptyConcessionState(): StudentConcessionState {
  return {
    hasConcession: false,
    concessionReason: "",
    concessionFees: {},
  };
}

export function concessionStateFromStudent(student: {
  hasConcession?: boolean;
  concessionReason?: string;
  concessionFees?: StudentConcessionFees;
}): StudentConcessionState {
  return {
    hasConcession: student.hasConcession === true,
    concessionReason: student.concessionReason ?? "",
    concessionFees: student.concessionFees ?? {},
  };
}

function tierToDraft(tier?: StudentConcessionFeeTier): FeeScheduleDraft {
  if (!tier || tier.feeSchedule.length === 0) return emptyFeeScheduleDraft();
  return draftFromFeeSchedule({
    billingCycle: tier.billingCycle === "Term" ? "Term" : "Monthly",
    feeAmountMode: tier.feeAmountMode,
    feeSchedule: tier.feeSchedule,
    feeCollectionStartMonth: tier.feeCollectionStartMonth,
  });
}

function draftToTier(
  draft: FeeScheduleDraft,
  enabled: boolean,
  fullConcession = false,
): StudentConcessionFeeTier {
  return {
    enabled: enabled || fullConcession,
    ...(fullConcession ? { fullConcession: true } : {}),
    billingCycle: draft.billingCycle,
    feeAmountMode: draft.feeAmountMode,
    feeSchedule: feeScheduleFromDraft(draft),
    feeCollectionStartMonth: draft.feeCollectionStartMonth,
  };
}

function otherFeeToDraft(fee: StudentConcessionOtherFee): FeeScheduleDraft {
  if (fee.feeSchedule.length === 0) return emptyFeeScheduleDraft();
  return draftFromFeeSchedule({
    billingCycle: fee.billingCycle,
    feeAmountMode: fee.feeAmountMode,
    feeSchedule: fee.feeSchedule,
    feeCollectionStartMonth: fee.feeCollectionStartMonth,
  });
}

function draftToOtherFee(
  draft: FeeScheduleDraft,
  fee: StudentConcessionOtherFee,
): StudentConcessionOtherFee {
  return {
    ...fee,
    billingCycle: draft.billingCycle,
    feeAmountMode: draft.feeAmountMode,
    feeSchedule: feeScheduleFromDraft(draft),
    feeCollectionStartMonth: draft.feeCollectionStartMonth,
  };
}

function tierSyncKey(tier?: StudentConcessionFeeTier): string {
  if (!tier) return "none";
  return `${tier.billingCycle}|${tier.feeAmountMode}|${tier.feeSchedule.map((line) => `${line.id}:${line.amount}:${line.label}`).join(";")}`;
}

function otherFeeSyncKey(fee: StudentConcessionOtherFee): string {
  return `${fee.billingCycle}|${fee.feeAmountMode}|${fee.feeSchedule.map((line) => `${line.id}:${line.amount}:${line.label}`).join(";")}`;
}

function useSyncedFeeDraft(tier: StudentConcessionFeeTier | undefined) {
  const syncKey = tierSyncKey(tier);
  const [draft, setDraft] = useState(() => tierToDraft(tier));
  const lastSyncKey = useRef(syncKey);

  useEffect(() => {
    if (lastSyncKey.current === syncKey) return;
    lastSyncKey.current = syncKey;
    setDraft(tierToDraft(tier));
  }, [syncKey, tier]);

  return [draft, setDraft] as const;
}

type StudentConcessionSectionProps = {
  value: StudentConcessionState;
  onChange: (next: StudentConcessionState) => void;
  matchedClass?: ClassConfig;
  feeTerms: FeeTerm[];
  transportRoutes?: TransportRoute[];
  needsBus?: boolean;
  busPoint1?: string;
  busPoint2?: string;
  className?: string;
  reasonError?: boolean;
};

function TierBlock({
  title,
  defaultSummary,
  enabled,
  fullConcession,
  onEnabledChange,
  onFullConcessionChange,
  draft,
  onDraftChange,
  onSeedFromDefault,
  noDiscountWarning,
}: {
  title: string;
  defaultSummary?: string;
  enabled: boolean;
  fullConcession: boolean;
  onEnabledChange: (checked: boolean) => void;
  onFullConcessionChange: (next: boolean) => void;
  draft: FeeScheduleDraft;
  onDraftChange: (draft: FeeScheduleDraft) => void;
  onSeedFromDefault?: () => void;
  noDiscountWarning?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/60 p-4 dark:border-zinc-700/60 dark:bg-zinc-900/40">
      <div className="flex items-start justify-between gap-3">
        <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
          <Checkbox
            checked={enabled || fullConcession}
            onCheckedChange={(checked) => onEnabledChange(checked === true)}
            className="mt-0.5"
          />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
              {title}
            </span>
            {defaultSummary ? (
              <span className="mt-0.5 block text-[12px] text-slate-500 dark:text-zinc-400">
                Class / route default: {defaultSummary}
              </span>
            ) : null}
          </span>
        </label>
        <button
          type="button"
          aria-pressed={fullConcession}
          onClick={() => onFullConcessionChange(!fullConcession)}
          className={cn(
            "mt-0.5 shrink-0 rounded-xl px-3 py-1 text-[12px] font-semibold transition-colors",
            fullConcession
              ? "bg-[#0F766E] text-white"
              : "border border-slate-200 bg-white text-slate-600 hover:border-[#0F766E] hover:text-[#0F766E] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-teal-400 dark:hover:text-teal-200",
          )}
        >
          Full concession
        </button>
      </div>
      {fullConcession ? (
        <p className="mt-3 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] px-3 py-2 text-[12px] leading-relaxed text-[#115E59] dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-100">
          Full concession — nothing is collected for this fee.
        </p>
      ) : enabled ? (
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 dark:border-zinc-800">
          {onSeedFromDefault ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-xl text-[12px]"
              onClick={onSeedFromDefault}
            >
              Reset from default schedule
            </Button>
          ) : null}
          {noDiscountWarning ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100">
              {noDiscountWarning}
            </p>
          ) : null}
          <FeeScheduleEditor value={draft} onChange={onDraftChange} />
        </div>
      ) : null}
    </div>
  );
}

export function StudentConcessionSection({
  value,
  onChange,
  matchedClass,
  feeTerms,
  transportRoutes = [],
  needsBus = false,
  busPoint1,
  busPoint2,
  className,
  reasonError = false,
}: StudentConcessionSectionProps) {
  const classSummary = useMemo(() => {
    if (!matchedClass) return undefined;
    return scheduleSummary(withClassFeeSchedule(matchedClass, feeTerms));
  }, [matchedClass, feeTerms]);

  const vehicleDefaultSummary = useMemo(() => {
    if (!needsBus) return undefined;
    const studentStub = {
      needsBus: true as const,
      busPoint1,
      busPoint2,
      cls: matchedClass?.className ?? "",
    };
    const shift = resolveTransportFeeShift(studentStub);
    const route = findTransportRouteForStudent(studentStub, transportRoutes);
    const fromRoute = defaultConcessionTierFromRoute(route, shift, feeTerms);
    if (fromRoute) {
      const total = fromRoute.feeSchedule.reduce((s, l) => s + l.amount, 0);
      return `${formatMoney(total)} · ${fromRoute.feeSchedule.length} installments`;
    }
    const fromClass = defaultConcessionTierFromClass(matchedClass, feeTerms, "vehicle");
    if (fromClass) {
      const total = fromClass.feeSchedule.reduce((s, l) => s + l.amount, 0);
      return `${formatMoney(total)} · class fallback`;
    }
    return "Not configured — set a custom schedule below";
  }, [needsBus, busPoint1, busPoint2, matchedClass, transportRoutes, feeTerms]);

  const tuitionEnabled = value.concessionFees.tuition?.enabled === true;
  const vehicleEnabled = value.concessionFees.vehicle?.enabled === true;
  const tuitionStandard = standardTuitionScheduleTotal(matchedClass, feeTerms);
  const vehicleStandard = useMemo(() => {
    if (!needsBus) return 0;
    return standardVehicleScheduleTotal(
      {
        cls: matchedClass?.className ?? "",
        needsBus: true,
        busPoint1,
        busPoint2,
      },
      matchedClass,
      transportRoutes,
      feeTerms,
    );
  }, [needsBus, matchedClass, busPoint1, busPoint2, transportRoutes, feeTerms]);
  const tuitionNoDiscount =
    tuitionEnabled &&
    tuitionStandard > 0 &&
    value.concessionFees.tuition?.fullConcession !== true &&
    isConcessionTierEnabled(value.concessionFees.tuition) &&
    !concessionScheduleReducesFee(tuitionStandard, value.concessionFees.tuition);
  const vehicleNoDiscount =
    vehicleEnabled &&
    vehicleStandard > 0 &&
    value.concessionFees.vehicle?.fullConcession !== true &&
    isConcessionTierEnabled(value.concessionFees.vehicle) &&
    !concessionScheduleReducesFee(vehicleStandard, value.concessionFees.vehicle);
  const [tuitionDraft, setTuitionDraft] = useSyncedFeeDraft(value.concessionFees.tuition);
  const [vehicleDraft, setVehicleDraft] = useSyncedFeeDraft(value.concessionFees.vehicle);
  const [otherDrafts, setOtherDrafts] = useState<Record<string, FeeScheduleDraft>>({});
  const otherSyncKeys = useRef<Record<string, string>>({});

  useEffect(() => {
    const fees = value.concessionFees.otherFees ?? [];
    setOtherDrafts((prev) => {
      const next = { ...prev };
      const activeIds = new Set<string>();
      for (const fee of fees) {
        activeIds.add(fee.id);
        const syncKey = otherFeeSyncKey(fee);
        if (otherSyncKeys.current[fee.id] !== syncKey) {
          otherSyncKeys.current[fee.id] = syncKey;
          next[fee.id] = otherFeeToDraft(fee);
        } else if (!next[fee.id]) {
          next[fee.id] = otherFeeToDraft(fee);
        }
      }
      for (const id of Object.keys(next)) {
        if (!activeIds.has(id)) {
          delete next[id];
          delete otherSyncKeys.current[id];
        }
      }
      return next;
    });
  }, [value.concessionFees.otherFees]);

  const patchFees = (fees: StudentConcessionFees) => onChange({ ...value, concessionFees: fees });

  const seedTuition = () => {
    const seeded = defaultConcessionTierFromClass(matchedClass, feeTerms, "tuition");
    if (!seeded) return;
    patchFees({ ...value.concessionFees, tuition: seeded });
  };

  const seedVehicle = () => {
    const seeded = resolveVehicleConcessionSeed(
      matchedClass,
      feeTerms,
      transportRoutes,
      busPoint1,
      busPoint2,
      matchedClass?.className,
    );
    patchFees({ ...value.concessionFees, vehicle: { ...seeded, enabled: true } });
  };

  const addOtherFee = () => {
    const id = `other-${Date.now()}`;
    const next: StudentConcessionOtherFee = {
      id,
      label: "",
      billingCycle: "Monthly",
      feeAmountMode: "fixed",
      feeSchedule: feeScheduleFromDraft(emptyFeeScheduleDraft()),
    };
    patchFees({
      ...value.concessionFees,
      otherFees: [...(value.concessionFees.otherFees ?? []), next],
    });
  };

  const updateOtherFee = (id: string, patch: Partial<StudentConcessionOtherFee>) => {
    patchFees({
      ...value.concessionFees,
      otherFees: (value.concessionFees.otherFees ?? []).map((fee) =>
        fee.id === id ? { ...fee, ...patch } : fee,
      ),
    });
  };

  const removeOtherFee = (id: string) => {
    patchFees({
      ...value.concessionFees,
      otherFees: (value.concessionFees.otherFees ?? []).filter((fee) => fee.id !== id),
    });
  };

  return (
    <div className={cn("space-y-4", className)}>
      <div>
        <Label className="text-[11px] font-semibold uppercase tracking-wider text-black/55 dark:text-zinc-400">
          Fee concession
        </Label>
        <div className="mt-2 flex flex-wrap gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700 dark:text-zinc-200">
            <input
              type="radio"
              name="fee-concession"
              checked={!value.hasConcession}
              onChange={() => onChange({ ...value, hasConcession: false })}
              className="h-4 w-4"
            />
            No
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700 dark:text-zinc-200">
            <input
              type="radio"
              name="fee-concession"
              checked={value.hasConcession}
              onChange={() => {
                const next = { ...value, hasConcession: true };
                if (!value.concessionFees.tuition && matchedClass) {
                  const seeded = defaultConcessionTierFromClass(matchedClass, feeTerms, "tuition");
                  if (seeded) {
                    next.concessionFees = { ...value.concessionFees, tuition: seeded };
                  }
                }
                onChange(next);
              }}
              className="h-4 w-4"
            />
            Yes
          </label>
        </div>
      </div>

      {value.hasConcession ? (
        <>
          <div className="space-y-1.5">
            <Label className="text-[11px] font-semibold uppercase tracking-wider text-black/55 dark:text-zinc-400">
              Reason <span className="text-rose-500">*</span>
            </Label>
            <Input
              value={value.concessionReason}
              onChange={(e) => onChange({ ...value, concessionReason: e.target.value })}
              placeholder="e.g. Staff child scholarship"
              className={cn(
                "h-9",
                reasonError && "border-rose-400 focus-visible:ring-rose-400/30",
              )}
              required
              aria-required="true"
              aria-invalid={reasonError}
            />
            {reasonError ? (
              <p className="text-[12px] text-rose-600">Enter a reason for this concession</p>
            ) : (
              <p className="text-[11px] text-black/45 dark:text-zinc-500">
                Required for the concession report audit trail
              </p>
            )}
          </div>

          <TierBlock
            title="Tuition Fee"
            defaultSummary={classSummary}
            enabled={tuitionEnabled}
            fullConcession={value.concessionFees.tuition?.fullConcession === true}
            onEnabledChange={(checked) => {
              if (checked && !value.concessionFees.tuition) {
                const seeded = defaultConcessionTierFromClass(matchedClass, feeTerms, "tuition");
                patchFees({
                  ...value.concessionFees,
                  tuition: seeded ? { ...seeded, enabled: true } : draftToTier(tuitionDraft, true),
                });
                return;
              }
              patchFees({
                ...value.concessionFees,
                tuition: draftToTier(tuitionDraft, checked, false),
              });
            }}
            onFullConcessionChange={(next) => {
              patchFees({
                ...value.concessionFees,
                tuition: draftToTier(tuitionDraft, next || tuitionEnabled, next),
              });
            }}
            draft={tuitionDraft}
            onDraftChange={(draft) => {
              setTuitionDraft(draft);
              patchFees({
                ...value.concessionFees,
                tuition: draftToTier(
                  draft,
                  tuitionEnabled,
                  value.concessionFees.tuition?.fullConcession === true,
                ),
              });
            }}
            onSeedFromDefault={seedTuition}
            noDiscountWarning={
              tuitionNoDiscount
                ? `No discount configured. Enter a tuition amount below ${formatMoney(tuitionStandard)}, or mark full concession.`
                : undefined
            }
          />

          {needsBus ? (
            <TierBlock
              title="Bus / Vehicle Fee"
              defaultSummary={vehicleDefaultSummary}
              enabled={vehicleEnabled}
              fullConcession={value.concessionFees.vehicle?.fullConcession === true}
              onEnabledChange={(checked) => {
                if (checked && !value.concessionFees.vehicle) {
                  const seeded = resolveVehicleConcessionSeed(
                    matchedClass,
                    feeTerms,
                    transportRoutes,
                    busPoint1,
                    busPoint2,
                    matchedClass?.className,
                  );
                  patchFees({
                    ...value.concessionFees,
                    vehicle: { ...seeded, enabled: true },
                  });
                  return;
                }
                patchFees({
                  ...value.concessionFees,
                  vehicle: draftToTier(vehicleDraft, checked, false),
                });
              }}
              onFullConcessionChange={(next) => {
                const base = value.concessionFees.vehicle
                  ? vehicleDraft
                  : tierToDraft(
                      resolveVehicleConcessionSeed(
                        matchedClass,
                        feeTerms,
                        transportRoutes,
                        busPoint1,
                        busPoint2,
                        matchedClass?.className,
                      ),
                    );
                if (next && !value.concessionFees.vehicle) {
                  setVehicleDraft(base);
                }
                patchFees({
                  ...value.concessionFees,
                  vehicle: draftToTier(
                    next && !value.concessionFees.vehicle ? base : vehicleDraft,
                    next || vehicleEnabled,
                    next,
                  ),
                });
              }}
              draft={vehicleDraft}
              onDraftChange={(draft) => {
                setVehicleDraft(draft);
                patchFees({
                  ...value.concessionFees,
                  vehicle: draftToTier(
                    draft,
                    vehicleEnabled,
                    value.concessionFees.vehicle?.fullConcession === true,
                  ),
                });
              }}
              onSeedFromDefault={seedVehicle}
              noDiscountWarning={
                vehicleNoDiscount
                  ? `No discount configured. Enter a vehicle amount below ${formatMoney(vehicleStandard)}, or mark full concession.`
                  : undefined
              }
            />
          ) : null}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-[11px] font-semibold uppercase tracking-wider text-black/55 dark:text-zinc-400">
                Other fees
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-full gap-1 text-[12px]"
                onClick={addOtherFee}
              >
                <Plus className="h-3.5 w-3.5" />
                Add fee
              </Button>
            </div>
            {(value.concessionFees.otherFees ?? []).map((fee) => (
              <div
                key={fee.id}
                className="rounded-xl border border-slate-200/80 bg-white/60 p-4 dark:border-zinc-700/60 dark:bg-zinc-900/40"
              >
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <Input
                    value={fee.label}
                    onChange={(e) => updateOtherFee(fee.id, { label: e.target.value })}
                    placeholder="Fee name · e.g. Lab Fee"
                    className="h-9 min-w-[12rem] flex-1"
                  />
                  <button
                    type="button"
                    aria-pressed={fee.fullConcession === true}
                    onClick={() =>
                      updateOtherFee(fee.id, {
                        fullConcession: fee.fullConcession === true ? undefined : true,
                      })
                    }
                    className={cn(
                      "shrink-0 rounded-xl px-3 py-1 text-[12px] font-semibold transition-colors",
                      fee.fullConcession
                        ? "bg-[#0F766E] text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-[#0F766E] hover:text-[#0F766E] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-teal-400 dark:hover:text-teal-200",
                    )}
                  >
                    Full concession
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0 text-red-600"
                    onClick={() => removeOtherFee(fee.id)}
                    aria-label="Remove fee"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {fee.fullConcession ? (
                  <p className="rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] px-3 py-2 text-[12px] leading-relaxed text-[#115E59] dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-100">
                    Full concession — nothing is collected for this fee.
                  </p>
                ) : (
                  <FeeScheduleEditor
                    value={otherDrafts[fee.id] ?? otherFeeToDraft(fee)}
                    onChange={(draft) => {
                      setOtherDrafts((prev) => ({ ...prev, [fee.id]: draft }));
                      updateOtherFee(fee.id, draftToOtherFee(draft, fee));
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
