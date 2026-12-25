import { useCallback, useEffect, useMemo, useState } from "react";

import { getApiToken } from "@/lib/api/client";
import {
  apiGlListAccounts,
  apiGlReportAccountLedger,
  type GlAccountLedger,
} from "@/lib/api/general-ledger";
import { formatEventDateTime } from "@/lib/dates";
import { useTenantStore } from "@/lib/tenant-store";

export type BankReconTxnKind = "Receipt" | "Payment";

export type BankReconTxn = {
  id: string;
  /** Printed voucher; falls back to `id` for receipts and payments. */
  voucher?: string;
  time: string;
  rawTime: string;
  name: string;
  cat: string;
  mode: string;
  /** Signed: inflows positive, outflows negative. */
  amount: number;
  kind: BankReconTxnKind;
};

const OPERATIONAL_VOUCHER_TYPES = new Set(["receipt", "payment"]);

function voucherKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function voucherKindLabel(voucherType: string, listed: boolean): string {
  const type = voucherType.trim().toLowerCase();
  if (type === "opening") return "Opening balance";
  if (type === "contra") return "Fund transfer";
  if (type === "journal") return "Journal";
  if (type === "period_close") return "Year-end close";
  if (OPERATIONAL_VOUCHER_TYPES.has(type) && !listed) return "On bank ledger only";
  if (!type) return "Ledger";
  return type.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function extraName(ledger: GlAccountLedger, narration: string, voucherType: string): string {
  const text = narration.trim();
  if (text) return text;
  const label = voucherKindLabel(voucherType, false);
  const account = ledger.account?.name?.trim();
  return account ? `${label} · ${account}` : label;
}

export function bankReconVoucher(txn: Pick<BankReconTxn, "id" | "voucher">): string {
  return (txn.voucher || txn.id).trim() || txn.id;
}

/**
 * Bank ledger lines that receipts/payments do not already list:
 * openings, fund transfers, journals, and unmatched GL vouchers.
 */
export function glBankReconExtrasFromLedgers(
  ledgers: GlAccountLedger[],
  operationalIds: ReadonlySet<string>,
): BankReconTxn[] {
  const listed = new Set(Array.from(operationalIds, voucherKey).filter(Boolean));
  const extras: BankReconTxn[] = [];
  const usedIds = new Set(listed);

  for (const ledger of ledgers) {
    const accountId = ledger.account?.id || "bank";
    ledger.lines.forEach((line, index) => {
      const amount = (Number(line.debit) || 0) - (Number(line.credit) || 0);
      if (Math.abs(amount) < 0.5) return;

      const voucherType = String(line.voucherType ?? "").trim();
      const voucherNo = String(line.voucherNo ?? "").trim();
      const entryId = String(line.entryId ?? "").trim();
      const listedMatch =
        (voucherNo !== "" && listed.has(voucherKey(voucherNo))) ||
        (entryId !== "" && listed.has(voucherKey(entryId)));
      const operational = OPERATIONAL_VOUCHER_TYPES.has(voucherType.toLowerCase());
      if (listedMatch && (operational || !voucherType)) return;

      let id = voucherNo || entryId || `gl:${accountId}:${index}`;
      if (usedIds.has(voucherKey(id))) id = `${id}:${accountId}:${index}`;
      usedIds.add(voucherKey(id));

      extras.push({
        id,
        voucher: voucherNo || voucherKindLabel(voucherType, listedMatch),
        time: formatEventDateTime(line.date),
        rawTime: line.date || "",
        name: extraName(ledger, String(line.narration ?? ""), voucherType),
        cat: voucherKindLabel(voucherType, listedMatch),
        mode: "Bank",
        amount,
        kind: amount < 0 ? "Payment" : "Receipt",
      });
    });
  }

  return extras.sort((a, b) => (b.rawTime || "").localeCompare(a.rawTime || ""));
}

export function listedBankNet(txns: readonly BankReconTxn[]): number {
  return txns.reduce((sum, txn) => sum + txn.amount, 0);
}

export function booksGapAmount(bookBalance: number, listedNet: number): number {
  return bookBalance - listedNet;
}

/**
 * Load bank-ledger movements that the receipt/payment grid does not already show.
 * Used so Balance per Books (GL) can be matched to the reconciliation list.
 */
export function useGlBankReconExtras(
  enabled: boolean,
  operationalIds: ReadonlySet<string>,
): { extras: BankReconTxn[]; ready: boolean } {
  const { academicYear, activeBranchId: branchId } = useTenantStore();
  const [ledgers, setLedgers] = useState<GlAccountLedger[]>([]);
  const [fetchedKey, setFetchedKey] = useState<string | null>(null);
  const fetchKey = `${academicYear ?? ""}|${branchId ?? ""}`;

  const load = useCallback(async () => {
    if (!enabled || !getApiToken()) {
      setLedgers([]);
      setFetchedKey(fetchKey);
      return;
    }
    setFetchedKey(null);
    try {
      const accounts = await apiGlListAccounts(true);
      const banks = accounts.filter((account) => account.isBank);
      if (banks.length === 0) {
        setLedgers([]);
        return;
      }
      const rows = await Promise.all(
        banks.map((account) =>
          apiGlReportAccountLedger({
            accountId: account.id,
            academicYear: academicYear || undefined,
          }),
        ),
      );
      setLedgers(rows.filter((row): row is GlAccountLedger => Boolean(row)));
    } catch {
      setLedgers([]);
    } finally {
      setFetchedKey(fetchKey);
    }
  }, [academicYear, enabled, fetchKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const extras = useMemo(
    () => (enabled ? glBankReconExtrasFromLedgers(ledgers, operationalIds) : []),
    [enabled, ledgers, operationalIds],
  );

  const ready = !enabled || fetchedKey === fetchKey;
  return { extras, ready };
}
