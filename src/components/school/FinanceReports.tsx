import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Landmark,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Share2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { FeesReportExportDialog, type FeesExportChoice, type FeesExportFormat } from "@/components/school/FeesReportExportDialog";
import {
  ReportPdfLayoutDialog,
  type PdfPageOrientation,
} from "@/components/school/finance/report-chrome";
import { isRecordDeleted } from "@/components/school/ProfileAccountActions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MonthPicker, DatePicker } from "@/components/ui/date-picker";
import { FinanceBarCard, FinanceDonutCard } from "@/components/school/finance-charts";
import { OrganicCard } from "@/components/ui/organic-card";
import { WhatsAppIcon, whatsappIconBtnClass } from "@/components/ui/whatsapp-icon";
import { buildClassFeeSheet, countFeeSheetPayments, feeSheetCatalog } from "@/lib/class-fee-sheet";
import { openWhatsAppShare } from "@/lib/whatsapp-notify";
import {
  bankBalance,
  cashOnHand,
  expenseSegmentsFromDisbursements,
  isClearedDisbursement,
  isQueuedDisbursement,
  isSalaryDisbursement,
  normalizePayeeType,
  paymentBankAmount,
  queuedPayables,
  salaryPayable,
  totalAccountsPayable,
  totalOperatingExpense,
  type FinanceDisbursement,
} from "@/lib/dashboard-finance";
import { useCashPosition } from "@/lib/use-gl-cash-position";
import {
  bankReconVoucher,
  booksGapAmount,
  listedBankNet,
  useGlBankReconExtras,
  type BankReconTxn,
} from "@/lib/bank-reconciliation";
import {
  formatEventDate,
  formatEventDateTime,
  formatInAppZone,
  formatNow,
  parseEventDate,
  toSqlDateTime,
} from "@/lib/dates";
import { isoDateWithinAcademicYear, parseAcademicYearBounds } from "@/lib/academic-year";
import {
  downloadCsv,
  downloadCsvSections,
  downloadTablePdf,
  FEEZO_REPORT_PALETTE,
  receiptBrandingFromSchool,
  truncatePdfCell,
  type TablePdfRichCell,
} from "@/lib/finance-export";
import { refreshSessionPdfCredit } from "@/lib/auth";
import { financeViewNav } from "@/lib/finance-tabs";
import { formatDownloadFilename, slugYear, todayStamp } from "@/lib/download-names";
import { useDisbursements } from "@/lib/use-disbursements";
import { apiCreateExpenseLedger, apiListExpenseLedgers, apiUpsertStaff } from "@/lib/api/records";
import {
  useTenantStore,
  normalizePaymentCategoryLabel,
  resolvePaymentFeePeriod,
  currentPayrollMonth,
  formatPayrollMonthLabel,
  staffPayableSalary,
  salaryHistoryPayrollMonth,
  salaryPaidAmountForMonth,
  isSalaryMonthSettled,
  type Payment,
  type Student,
} from "@/lib/tenant-store";
import {
  salaryMonthFromDisbursementDesc,
  staffPayrollMonthStatus,
  syncStaffSalaryHistoryStatus,
} from "@/lib/staff-payroll";
import { sumStudentFeeRoster, withLiveStudentFeeDues } from "@/lib/student-fees";
import {
  classLabelMatchesQuery,
  compactClassSearchKey,
  resolveReportClassLabel,
  studentEnrolledInClassLabel,
} from "@/lib/student-csv";
import {
  buildConcessionReportRows,
  isMissingConcessionReason,
  MISSING_CONCESSION_REASON,
} from "@/lib/student-concession-fees";
import { cn } from "@/lib/utils";
import {
  DAY_BOOK_PERIOD_OPTIONS,
  isCustomPeriodIncomplete,
  timestampMatchesPeriod,
  type CustomDateRange,
  type PaymentPeriod,
} from "@/lib/payment-period";
import {
  formatAmount,
  formatMoney,
  formatMoneyPdf,
  moneyColumnLabel,
  moneySymbol,
  pdfCurrencyPrefix,
  useOrgCurrency,
} from "@/lib/money";
import {
  isStaffSalaryWithinMax,
  payrollSafeSalaryAmount,
  staffPayrollSalaryParts,
  staffSalaryLimits,
} from "@/lib/staff-salary";
import {
  staffDepartmentFilterOptions,
  staffDeptMatchesFilter,
  staffRoleFilterOptions,
  staffRoleMatchesFilter,
} from "@/lib/staff-departments";

export type LedgerRow = {
  date: string;
  voucher: string;
  particulars: string;
  account: string;
  debit: number;
  credit: number;
  balance: number;
};

function pdfEventDateTime(value?: string | Date | null) {
  const parsed = value instanceof Date ? value : parseEventDate(value);
  if (!parsed) return String(value ?? "—");
  return formatInAppZone(parsed, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).replace(/,/g, "");
}

function pdfStatementCell(content: string, extra?: TablePdfRichCell["styles"]): TablePdfRichCell {
  return { content, styles: extra };
}

function classLabelForExport(className: string): string {
  return className === "all" ? "All classes" : className;
}

function exportClassName(cls: string): string {
  const name = cls.trim();
  return name || "Unassigned";
}

function reportDownloadName(
  report: string,
  ext: "pdf" | "csv",
  schoolName: string,
  academicYear: string,
  extra?: { name?: string; id?: string },
) {
  return formatDownloadFilename("reports", ext, {
    report,
    school: schoolName,
    year: slugYear(academicYear),
    date: todayStamp(),
    name: extra?.name,
    id: extra?.id,
  });
}

/** Normalize payment/disbursement timestamps for ledger display. */
function formatLedgerDate(raw: string | undefined | null): string {
  return formatEventDate(raw);
}

function buildLedgerRows(payments: Payment[], disbursements: FinanceDisbursement[]): LedgerRow[] {
  const expenseRows: Omit<LedgerRow, "balance">[] = disbursements
    .filter((d) => (d.status || "Cleared") !== "Queued")
    .map((e) => {
      const salary = isSalaryDisbursement(e);
      const ledgerName = e.payee?.trim() || (salary ? "Salary" : "Other Expense");
      const detail = e.desc?.trim() ?? "";
      return {
        date: formatLedgerDate(e.time),
        voucher: e.id || "",
        particulars:
          detail && detail.toLowerCase() !== ledgerName.toLowerCase()
            ? `${ledgerName} · ${detail}`
            : ledgerName,
        account: salary ? "Salary" : ledgerName,
        debit: e.amount,
        credit: 0,
      };
    });

  const receiptRows: Omit<LedgerRow, "balance">[] = [...payments].reverse().map((p) => ({
    date: formatLedgerDate(p.time),
    voucher: p.id,
    particulars: `${p.name} · ${p.cat}`,
    account: p.cat,
    debit: 0,
    credit: p.amount,
  }));

  const merged = [...expenseRows, ...receiptRows];
  let balance = 0;
  return merged.map((row) => {
    balance += row.credit - row.debit;
    return { ...row, balance };
  });
}

function withRunningBalance(rows: Omit<LedgerRow, "balance">[]): LedgerRow[] {
  let balance = 0;
  return rows.map((row) => {
    balance += row.credit - row.debit;
    return { ...row, balance };
  });
}

function ExportActions({
  onCsv,
  onPdf,
  onPrint,
  confirmTitle,
  defaultOrientation = "landscape",
  className,
}: {
  onCsv: () => void;
  onPdf: (landscape: boolean) => void;
  onPrint: (landscape: boolean) => void;
  confirmTitle: string;
  defaultOrientation?: PdfPageOrientation;
  className?: string;
}) {
  const [pendingCsv, setPendingCsv] = useState(false);
  const [pendingPdfMode, setPendingPdfMode] = useState<"pdf" | "print" | null>(null);

  return (
    <>
      <div className={cn("grid grid-cols-3 gap-1.5 sm:gap-2", className)}>
        <button
          type="button"
          onClick={() => setPendingCsv(true)}
          className="inline-flex min-h-10 min-w-0 w-full items-center justify-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-2 py-1.5 text-[10.5px] font-medium text-black transition-colors hover:bg-[#F4F4F5] dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 sm:gap-1.5 sm:px-3 sm:text-[12px]"
        >
          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Export CSV</span>
        </button>
        <button
          type="button"
          onClick={() => {
            void refreshSessionPdfCredit();
            setPendingPdfMode("pdf");
          }}
          className="inline-flex min-h-10 min-w-0 w-full items-center justify-center gap-1 rounded-full bg-[#0F766E] px-2 py-1.5 text-[10.5px] font-semibold text-white transition-colors hover:bg-[#0D9488] sm:gap-1.5 sm:px-3 sm:text-[12px]"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Export PDF</span>
        </button>
        <button
          type="button"
          onClick={() => {
            void refreshSessionPdfCredit();
            setPendingPdfMode("print");
          }}
          className="inline-flex min-h-10 min-w-0 w-full items-center justify-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-2 py-1.5 text-[10.5px] font-medium text-black transition-colors hover:bg-[#F4F4F5] dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 sm:gap-1.5 sm:px-3 sm:text-[12px]"
        >
          <Printer className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Print PDF</span>
        </button>
      </div>

      <Dialog
        open={pendingCsv}
        onOpenChange={(next) => {
          if (!next) setPendingCsv(false);
        }}
      >
        <DialogContent className="max-w-sm rounded-xl border border-[#E5E5E5] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-[22px] font-semibold text-black">Export CSV</DialogTitle>
            <DialogDescription className="mt-1 text-[13px] leading-relaxed text-black/60 dark:text-zinc-400">
              Export {confirmTitle} as a CSV file? The download will start immediately after
              confirmation.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-5 flex-row justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPendingCsv(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                onCsv();
                setPendingCsv(false);
              }}
              className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
            >
              Export CSV
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReportPdfLayoutDialog
        open={Boolean(pendingPdfMode)}
        mode={pendingPdfMode}
        reportLabel={confirmTitle}
        defaultOrientation={defaultOrientation}
        onOpenChange={(next) => {
          if (!next) setPendingPdfMode(null);
        }}
        onConfirm={(orientation) => {
          const landscape = orientation === "landscape";
          if (pendingPdfMode === "print") onPrint(landscape);
          else onPdf(landscape);
          setPendingPdfMode(null);
        }}
      />
    </>
  );
}

function ExportBar({
  title,
  onCsv,
  onPdf,
  onPrint,
  defaultOrientation = "landscape",
}: {
  title: string;
  onCsv: () => void;
  onPdf: (landscape: boolean) => void;
  onPrint: (landscape: boolean) => void;
  defaultOrientation?: PdfPageOrientation;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="text-title text-slate-900 dark:text-zinc-50">{title}</div>
      <ExportActions
        onCsv={onCsv}
        onPdf={onPdf}
        onPrint={onPrint}
        confirmTitle={title}
        defaultOrientation={defaultOrientation}
      />
    </div>
  );
}

function reportCellLabel(value: string | number | ReactNode | undefined | null): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  return "";
}

function ReportTable({
  headers,
  rows,
  footer,
  compact = false,
  className,
  mobileCards = true,
}: {
  headers: string[];
  rows: (string | number | ReactNode)[][];
  footer?: ReactNode;
  compact?: boolean;
  className?: string;
  /** Render stacked cards below md. Set false when a custom mobile layout is used. */
  mobileCards?: boolean;
}) {
  const isSection = (cell: string | number | ReactNode) =>
    typeof cell === "string" && /^—\s+.+\s+—$/.test(cell.trim());

  return (
    <>
      {mobileCards ? (
        <div className="mt-4 space-y-2.5 md:hidden">
          {rows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] px-4 py-8 text-center text-[13px] text-black/45 dark:border-white/10 dark:bg-zinc-900/40 dark:text-zinc-500">
              No rows to show
            </div>
          ) : (
            rows.map((row, i) => {
              if (isSection(row[0] ?? "")) {
                return (
                  <div
                    key={`section-${i}`}
                    className="px-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-black/45 dark:text-zinc-500"
                  >
                    {String(row[0]).replace(/^—\s*|\s*—$/g, "")}
                  </div>
                );
              }

              const title = reportCellLabel(row[0] ?? "—");
              const detailPairs = headers
                .slice(1)
                .map((header, idx) => ({
                  header,
                  value: row[idx + 1],
                }))
                .filter((pair) => {
                  const v = pair.value;
                  return v !== "" && v !== undefined && v !== null;
                });

              const lastPair = detailPairs[detailPairs.length - 1];
              const isAmountHeavy =
                detailPairs.length <= 3 ||
                /amount|due|payable|gross|balance|receipt|payment/i.test(lastPair?.header ?? "");

              return (
                <article
                  key={i}
                  className="rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-3.5 dark:border-white/10 dark:bg-zinc-900/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-black dark:text-zinc-100">
                        {title}
                      </div>
                      {detailPairs.length > 0 && !isAmountHeavy && (
                        <p className="mt-1 truncate text-[12px] text-black/55 dark:text-zinc-400">
                          {detailPairs[0]?.value ?? ""}
                        </p>
                      )}
                    </div>
                    {isAmountHeavy && lastPair ? (
                      <div className="shrink-0 text-right font-mono text-[13px] font-semibold text-black dark:text-zinc-100">
                        {lastPair.value}
                      </div>
                    ) : null}
                  </div>

                  <div
                    className={cn(
                      "mt-3 grid gap-2 border-t border-[#EFEFEF] pt-3 dark:border-white/10",
                      detailPairs.length >= 4 ? "grid-cols-2" : "grid-cols-1",
                    )}
                  >
                    {detailPairs.map((pair) => {
                      if (isAmountHeavy && pair === lastPair && detailPairs.length > 1) {
                        return null;
                      }
                      return (
                        <div
                          key={pair.header}
                          className="rounded-xl bg-white px-2.5 py-2 ring-1 ring-black/5 dark:bg-zinc-800 dark:ring-white/10"
                        >
                          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-black/40 dark:text-zinc-500">
                            {pair.header}
                          </div>
                          <div className="mt-0.5 truncate text-[12.5px] font-medium text-black dark:text-zinc-100">
                            {pair.value ?? "—"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })
          )}
          {footer ? (
            <div className="rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-3 text-[12px] font-semibold text-black dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100">
              {footer}
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className={cn(
          "mobile-scrollbar-none mt-4 h-auto max-h-none min-h-min shrink-0 overflow-x-auto rounded-lg border border-[#E5E5E5] dark:border-white/10",
          mobileCards && "hidden md:block",
          className,
        )}
      >
        <table
          className={cn(
            "h-auto w-full text-left text-[12.5px]",
            compact ? "min-w-[320px]" : "min-w-[640px]",
          )}
        >
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#F4F4F5] dark:border-white/10 dark:bg-zinc-800/80">
              {headers.map((h) => (
                <th
                  key={h}
                  className="whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-300"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(headers.length, 1)}
                  className="px-3 py-8 text-center text-[12px] text-black/55 dark:text-zinc-400"
                >
                  No rows to show
                </td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr key={i} className="border-b border-[#F0F0F0] last:border-0 dark:border-white/5">
                  {row.map((cell, j) => (
                    <td
                      key={j}
                      className={cn(
                        "px-3 py-2.5 text-black/80 dark:text-zinc-200",
                        j >= row.length - 3 && "font-mono text-black dark:text-zinc-100",
                      )}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
        {footer}
      </div>
    </>
  );
}

function LedgerPostingCards({ rows }: { rows: LedgerRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] px-4 py-10 text-center text-[13px] text-black/45 dark:border-white/10 dark:bg-zinc-900/40 dark:text-zinc-500">
        No ledger postings yet
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-2.5 md:hidden">
      {rows.map((row, i) => (
        <article
          key={`${row.voucher}-${i}`}
          className="rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-3.5 dark:border-white/10 dark:bg-zinc-900/50"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[12px] font-semibold text-black dark:text-zinc-100">
                  {row.date || "—"}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0F766E] ring-1 ring-[#0F766E]/20 dark:bg-zinc-800">
                  {row.voucher || "—"}
                </span>
              </div>
              <p className="mt-1.5 text-[13px] font-medium leading-snug text-black dark:text-zinc-100">
                {row.particulars || "—"}
              </p>
              <p className="mt-1 text-[11px] text-black/50 dark:text-zinc-400">
                Account · {row.account || "—"}
              </p>
            </div>
            <div className="shrink-0 text-right">
              {row.credit > 0 ? (
                <div className="font-mono text-[13px] font-semibold text-[#0F766E]">
                  +{formatMoney(row.credit)}
                </div>
              ) : row.debit > 0 ? (
                <div className="font-mono text-[13px] font-semibold text-[#B45309]">
                  −{formatMoney(row.debit)}
                </div>
              ) : (
                <div className="font-mono text-[13px] text-black/40">—</div>
              )}
              <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-black/40 dark:text-zinc-500">
                Bal {formatMoney(row.balance)}
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#EFEFEF] pt-3 dark:border-white/10">
            <div className="rounded-xl bg-white px-2.5 py-2 ring-1 ring-black/5 dark:bg-zinc-800 dark:ring-white/10">
              <div className="text-[9.5px] font-semibold uppercase tracking-wider text-black/40 dark:text-zinc-500">
                Debit
              </div>
              <div className="mt-0.5 font-mono text-[12.5px] font-semibold text-black dark:text-zinc-100">
                {row.debit ? formatMoney(row.debit) : "—"}
              </div>
            </div>
            <div className="rounded-xl bg-white px-2.5 py-2 ring-1 ring-black/5 dark:bg-zinc-800 dark:ring-white/10">
              <div className="text-[9.5px] font-semibold uppercase tracking-wider text-black/40 dark:text-zinc-500">
                Credit
              </div>
              <div className="mt-0.5 font-mono text-[12.5px] font-semibold text-black dark:text-zinc-100">
                {row.credit ? formatMoney(row.credit) : "—"}
              </div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function SummaryStrip({
  items,
}: {
  items: { label: string; value: string; accent?: boolean; warn?: boolean }[];
}) {
  return (
    <div
      className={cn(
        "mt-4 grid gap-2.5 sm:gap-3",
        items.length === 4
          ? "grid-cols-2 lg:grid-cols-4"
          : items.length >= 3
            ? "grid-cols-3"
            : "grid-cols-1 sm:grid-cols-2",
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className={cn(
            "min-w-0 rounded-2xl p-3 sm:p-4",
            item.accent
              ? "bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white shadow-sm shadow-teal-900/15"
              : item.warn
                ? "bg-[#FFF7ED] text-[#C2410C] ring-1 ring-[#FED7AA] dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-500/35"
                : "bg-slate-50 text-slate-900 ring-1 ring-slate-200/70 dark:bg-zinc-800 dark:text-zinc-50 dark:ring-white/10",
          )}
        >
          <div
            className={cn(
              "text-[9px] font-semibold uppercase tracking-wider sm:text-[10px]",
              item.accent
                ? "text-teal-100/75"
                : item.warn
                  ? "text-[#C2410C]/80 dark:text-amber-200/80"
                  : "text-slate-500 dark:text-zinc-400",
            )}
          >
            {item.label}
          </div>
          <div className="mt-1 truncate font-mono text-[14px] font-semibold tracking-tight sm:text-[18px]">
            {item.value}
          </div>
        </div>
      ))}
    </div>
  );
}

function mapExpenseLedgerRows(
  rows: { id?: string; name?: string; label?: string }[],
): { id: string; name: string }[] {
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => row?.id && (row.name || row.label))
    .map((row) => ({ id: row.id as string, name: (row.name || row.label || "").trim() }))
    .filter((row) => row.name);
}

export function GeneralLedgerReport() {
  const {
    activePayments: payments,
    academicYear,
    schoolDetails,
    activeBranchId,
  } = useTenantStore();
  const { disbursements } = useDisbursements();
  const navigate = useNavigate();
  const schoolName = schoolDetails.name || "School";

  const [query, setQuery] = useState("");
  const [entryType, setEntryType] = useState<"all" | "credit" | "debit">("all");
  const [account, setAccount] = useState("all");
  const [expenseLedgers, setExpenseLedgers] = useState<{ id: string; name: string }[]>([]);
  const [createLedgerOpen, setCreateLedgerOpen] = useState(false);
  const [newLedgerName, setNewLedgerName] = useState("");
  const [creatingLedger, setCreatingLedger] = useState(false);
  const [ledgerNameError, setLedgerNameError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void apiListExpenseLedgers()
      .then((rows) => {
        if (cancelled) return;
        setExpenseLedgers(mapExpenseLedgerRows(rows));
      })
      .catch(() => {
        if (!cancelled) setExpenseLedgers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeBranchId]);

  const allRows = useMemo(
    () => buildLedgerRows(payments, disbursements),
    [payments, disbursements],
  );

  const accountOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...allRows.map((row) => row.account).filter(Boolean),
          ...expenseLedgers.map((ledger) => ledger.name),
        ]),
      ).sort((a, b) => a.localeCompare(b)),
    [allRows, expenseLedgers],
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = allRows.filter((row) => {
      if (entryType === "credit" && row.credit <= 0) return false;
      if (entryType === "debit" && row.debit <= 0) return false;
      if (account !== "all" && row.account !== account) return false;
      if (!q) return true;
      const haystack = [
        row.date,
        row.voucher,
        row.particulars,
        row.account,
        String(row.debit),
        String(row.credit),
        row.debit ? formatAmount(row.debit) : "",
        row.credit ? formatAmount(row.credit) : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
    // Recompute running balance for the visible set so the ledger stays coherent when filtered.
    return withRunningBalance(matched.map(({ balance: _balance, ...rest }) => rest));
  }, [allRows, query, entryType, account]);

  const totalDebit = filteredRows.reduce((s, r) => s + r.debit, 0);
  const totalCredit = filteredRows.reduce((s, r) => s + r.credit, 0);
  const closing = filteredRows.at(-1)?.balance ?? 0;
  const filtersActive = Boolean(query) || entryType !== "all" || account !== "all";

  const tableRows = filteredRows.map((r) => [
    r.date,
    r.voucher,
    r.particulars,
    r.account,
    r.debit ? formatMoney(r.debit) : "—",
    r.credit ? formatMoney(r.credit) : "—",
    formatMoney(r.balance),
  ]);

  const headers = ["Date", "Voucher", "Particulars", "Account", "Debit", "Credit", "Balance"];

  const ledgerPdfHeaders = [
    "Date",
    "Voucher",
    "Particulars",
    "Account",
    moneyColumnLabel("Debit", { pdf: true }),
    moneyColumnLabel("Credit", { pdf: true }),
    moneyColumnLabel("Balance", { pdf: true }),
  ] as const;

  const formatLedgerPdfAmount = (value: number) => (value > 0 ? formatAmount(value) : "-");

  const buildGeneralLedgerPdfRows = () =>
    filteredRows.map((row) => [
      row.date,
      row.voucher,
      truncatePdfCell(row.particulars, 80),
      row.account,
      formatLedgerPdfAmount(row.debit),
      formatLedgerPdfAmount(row.credit),
      formatAmount(row.balance),
    ]);

  const generalLedgerPdfSummary = () => [
    { label: "Total Debit", value: formatMoneyPdf(totalDebit) },
    { label: "Total Credit", value: formatMoneyPdf(totalCredit) },
    { label: "Closing Balance", value: formatMoneyPdf(closing) },
  ];

  const exportMeta = `${schoolName} · ${academicYear}`;
  const selectedHasNoPostings =
    account !== "all" && !allRows.some((row) => row.account === account);
  const selectedIsExpenseLedger = expenseLedgers.some((ledger) => ledger.name === account);

  const clearFilters = () => {
    setQuery("");
    setEntryType("all");
    setAccount("all");
  };

  const openCreateLedger = () => {
    setNewLedgerName("");
    setLedgerNameError("");
    setCreateLedgerOpen(true);
  };

  const closeCreateLedger = () => {
    if (creatingLedger) return;
    setCreateLedgerOpen(false);
    setNewLedgerName("");
    setLedgerNameError("");
  };

  const createExpenseLedger = async () => {
    const name = newLedgerName.trim();
    if (!name) {
      setLedgerNameError("Enter a ledger name");
      return;
    }
    const duplicate = expenseLedgers.find(
      (ledger) => ledger.name.toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      setAccount(duplicate.name);
      setQuery("");
      setEntryType("all");
      setCreateLedgerOpen(false);
      setNewLedgerName("");
      setLedgerNameError("");
      toast.message(`Ledger “${duplicate.name}” already exists`);
      return;
    }
    setCreatingLedger(true);
    try {
      const saved = await apiCreateExpenseLedger({ name });
      const entry = { id: saved.id, name: saved.name || name };
      setExpenseLedgers((prev) => {
        if (prev.some((ledger) => ledger.id === entry.id)) {
          return prev.map((ledger) => (ledger.id === entry.id ? entry : ledger));
        }
        return [
          ...prev.filter((ledger) => ledger.name.toLowerCase() !== entry.name.toLowerCase()),
          entry,
        ];
      });
      setAccount(entry.name);
      setQuery("");
      setEntryType("all");
      setCreateLedgerOpen(false);
      setNewLedgerName("");
      setLedgerNameError("");
      toast.success(`Ledger “${entry.name}” created`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create ledger");
    } finally {
      setCreatingLedger(false);
    }
  };

  const openMakePayment = () => {
    navigate(financeViewNav("make"));
  };

  const handleCsv = () => {
    downloadCsv(
      reportDownloadName("general-ledger", "csv", schoolName, academicYear),
      headers,
      filteredRows.map((r) => [
        r.date,
        r.voucher,
        r.particulars,
        r.account,
        r.debit,
        r.credit,
        r.balance,
      ]),
    );
    toast.success("Ledger exported as CSV");
  };

  const handlePdf = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("general-ledger", "pdf", schoolName, academicYear),
      title: "General Ledger",
      subtitle: exportMeta,
      headers: [...ledgerPdfHeaders],
      rows: buildGeneralLedgerPdfRows(),
      summaryItems: generalLedgerPdfSummary(),
      emptyMessage: "No ledger postings for this period",
      landscape,
    });
    toast.success("Ledger exported as PDF");
  };

  const handlePrint = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("general-ledger", "pdf", schoolName, academicYear),
      title: "General Ledger",
      subtitle: exportMeta,
      headers: [...ledgerPdfHeaders],
      rows: buildGeneralLedgerPdfRows(),
      summaryItems: generalLedgerPdfSummary(),
      emptyMessage: "No ledger postings for this period",
      landscape,
      action: "print",
    });
    toast.success("Print dialog opened");
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <Dialog
        open={createLedgerOpen}
        onOpenChange={(open) => {
          if (open) openCreateLedger();
          else closeCreateLedger();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create expense ledger</DialogTitle>
            <DialogDescription>
              Add a reusable head for this campus. It appears in Make Payment under Other Expense
              and in the account filter on this page.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void createExpenseLedger();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="general-ledger-new-head">Ledger name</Label>
              <Input
                id="general-ledger-new-head"
                value={newLedgerName}
                onChange={(event) => {
                  setNewLedgerName(event.target.value);
                  if (ledgerNameError) setLedgerNameError("");
                }}
                placeholder="e.g. Books, Electricity, Transport"
                autoFocus
                aria-invalid={Boolean(ledgerNameError)}
              />
              {ledgerNameError ? (
                <p className="text-[12px] text-red-600">{ledgerNameError}</p>
              ) : (
                <p className="text-[12px] text-black/45">
                  Use the same name you will select when recording an Other Expense payment.
                </p>
              )}
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={closeCreateLedger}>
                Cancel
              </Button>
              <Button type="submit" disabled={creatingLedger} className="rounded-full bg-[#0F766E]">
                {creatingLedger ? "Creating…" : "Create ledger"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <OrganicCard tone="white" cornerSide="tr" padded className="shrink-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-title text-slate-900 dark:text-zinc-50">General Ledger</div>
            <p className="mt-1 text-[12px] text-black/55">
              Chronological double-entry view · {filteredRows.length}
              {filtersActive ? ` of ${allRows.length}` : ""} postings
              {expenseLedgers.length
                ? ` · ${expenseLedgers.length} expense ledger${expenseLedgers.length === 1 ? "" : "s"}`
                : ""}{" "}
              · {academicYear}
            </p>
          </div>
          <div className="flex w-full shrink-0 flex-col gap-2 min-[520px]:flex-row min-[520px]:items-stretch lg:w-auto">
            <button
              type="button"
              onClick={openCreateLedger}
              className="inline-flex min-h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#0F766E]/40 bg-white px-4 py-1.5 text-[12px] font-semibold text-[#0F766E] transition-colors hover:bg-[#0F766E]/5 min-[520px]:w-auto dark:border-teal-400/30 dark:bg-zinc-900 dark:text-teal-300 dark:hover:bg-teal-400/10"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              Create ledger
            </button>
            <div className="min-w-0 flex-1 lg:min-w-[260px]">
              <ExportActions
                onCsv={handleCsv}
                onPdf={handlePdf}
                onPrint={handlePrint}
                confirmTitle="General Ledger"
              />
            </div>
          </div>
        </div>
        <SummaryStrip
          items={[
            { label: "Total Debit", value: formatMoney(totalDebit) },
            { label: "Total Credit", value: formatMoney(totalCredit) },
            { label: "Closing Balance", value: formatMoney(closing), accent: true },
          ]}
        />
      </OrganicCard>

      <OrganicCard tone="white" cornerSide="bl" padded>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="text-title text-slate-900 dark:text-zinc-50">Ledger Postings</div>
            <p className="mt-1 text-[12px] text-black/55">
              {filteredRows.length} of {allRows.length} entr
              {allRows.length === 1 ? "y" : "ies"}
              {filtersActive ? " · filters applied" : ""}
            </p>
          </div>
          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="shrink-0 text-[11px] font-semibold text-[#0F766E] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <div className="sm:col-span-2 xl:col-span-4">
            <ReportSearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search voucher, particulars, account, amount…"
            />
          </div>
          <Select value={entryType} onValueChange={(v) => setEntryType(v as typeof entryType)}>
            <SelectTrigger className="h-10 w-full rounded-xl border-[#E5E5E5] bg-white">
              <SelectValue placeholder="All entries" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All entries</SelectItem>
              <SelectItem value="credit">Credits only</SelectItem>
              <SelectItem value="debit">Debits only</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={account}
            onValueChange={(next) => {
              if (next === "__create_ledger__") {
                openCreateLedger();
                return;
              }
              setAccount(next);
            }}
          >
            <SelectTrigger className="h-10 w-full rounded-xl border-[#E5E5E5] bg-white">
              <SelectValue placeholder="All accounts" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                value="__create_ledger__"
                className="font-semibold text-[#0F766E] focus:text-[#0F766E]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  Create new ledger
                </span>
              </SelectItem>
              <SelectItem value="all">All accounts</SelectItem>
              {accountOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filteredRows.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center">
            <Landmark className="mx-auto h-8 w-8 text-[#0F766E]/50" />
            <p className="mt-3 text-[14px] font-semibold text-slate-800 dark:text-zinc-100">
              {selectedHasNoPostings
                ? `Ledger “${account}” is ready`
                : allRows.length === 0
                  ? "No ledger postings yet"
                  : "No postings match your search or filters"}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-[13px] text-black/55">
              {selectedHasNoPostings && selectedIsExpenseLedger
                ? "Record an Other Expense from Make Payment against this head to see it here."
                : allRows.length === 0
                  ? "Create an expense ledger head, then record payments from Make Payment. Those postings appear in this chronological view."
                  : "Try another account, clear filters, or create a new expense ledger."}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-full border-[#0F766E]/40 text-[#0F766E]"
                onClick={openCreateLedger}
              >
                <Plus className="h-3.5 w-3.5" />
                Create ledger
              </Button>
              <Button
                type="button"
                className="rounded-full bg-[#0F766E] text-white hover:bg-[#0D9488]"
                onClick={openMakePayment}
              >
                Record payment
              </Button>
            </div>
          </div>
        ) : (
          <>
            <LedgerPostingCards rows={filteredRows} />
            <ReportTable
              headers={headers}
              rows={tableRows}
              mobileCards={false}
              className="hidden md:block"
              footer={
                <div className="border-t border-[#E5E5E5] bg-[#FAFAFA] px-3 py-3 text-[12px] font-semibold text-black">
                  Totals · Debit {formatMoney(totalDebit)} · Credit {formatMoney(totalCredit)} ·
                  Closing {formatMoney(closing)}
                </div>
              }
            />
          </>
        )}
      </OrganicCard>
    </div>
  );
}

export function ProfitLossReport() {
  const { activePayments: payments, academicYear, schoolDetails } = useTenantStore();
  const { disbursements } = useDisbursements();
  const schoolName = schoolDetails.name || "School";

  const incomeByCategory = useMemo(() => {
    const map = new Map<string, number>();
    payments.forEach((p) => map.set(p.cat, (map.get(p.cat) ?? 0) + p.amount));
    return Array.from(map.entries()).map(([label, amount]) => ({ label, amount }));
  }, [payments]);

  const expenseSegments = useMemo(
    () => expenseSegmentsFromDisbursements(disbursements),
    [disbursements],
  );

  const totalIncome = incomeByCategory.reduce((s, i) => s + i.amount, 0);
  const totalExpense = totalOperatingExpense(disbursements);
  const netProfit = totalIncome - totalExpense;

  const headers = ["Line Item", "Type", moneyColumnLabel("Amount")];
  const tableRows = [
    ...incomeByCategory.map((i) => [i.label, "Income", formatMoney(i.amount)]),
    ...expenseSegments.map((e) => [e.label, "Expense", formatMoney(e.value)]),
    ["Net Surplus / (Deficit)", "Result", formatMoney(netProfit)],
  ];

  const profitLossPdfHeaders = [
    "Line Item",
    "Type",
    moneyColumnLabel("Amount", { pdf: true }),
  ] as const;

  const buildProfitLossPdfRows = () => [
    ...incomeByCategory.map((item) => [item.label, "Income", formatAmount(item.amount)]),
    ...expenseSegments.map((item) => [item.label, "Expense", formatAmount(item.value)]),
    [
      { content: "Net Surplus / (Deficit)", styles: { fontStyle: "bold" as const } },
      { content: "Result", styles: { fontStyle: "bold" as const } },
      {
        content: formatAmount(netProfit),
        styles: { fontStyle: "bold" as const, halign: "right" as const },
      },
    ],
  ];

  const profitLossPdfSummary = () => [
    { label: "Total Income", value: formatMoneyPdf(totalIncome) },
    { label: "Total Expense", value: formatMoneyPdf(totalExpense) },
    { label: "Net Surplus", value: formatMoneyPdf(netProfit) },
  ];

  const exportMeta = `${schoolName} · ${academicYear}`;

  const handleCsv = () => {
    downloadCsv(reportDownloadName("profit-loss", "csv", schoolName, academicYear), headers, [
      ...incomeByCategory.map((i) => [i.label, "Income", i.amount]),
      ...expenseSegments.map((e) => [e.label, "Expense", e.value]),
      ["Net Surplus / (Deficit)", "Result", netProfit],
    ]);
    toast.success("P&L exported as CSV");
  };

  const handlePdf = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("profit-loss", "pdf", schoolName, academicYear),
      title: "Profit & Loss Account",
      subtitle: exportMeta,
      headers: [...profitLossPdfHeaders],
      rows: buildProfitLossPdfRows(),
      summaryItems: profitLossPdfSummary(),
      emptyMessage: "No income or expense recorded for this period",
      landscape,
    });
    toast.success("P&L exported as PDF");
  };

  const handlePrint = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("profit-loss", "pdf", schoolName, academicYear),
      title: "Profit & Loss Account",
      subtitle: exportMeta,
      headers: [...profitLossPdfHeaders],
      rows: buildProfitLossPdfRows(),
      summaryItems: profitLossPdfSummary(),
      emptyMessage: "No income or expense recorded for this period",
      landscape,
      action: "print",
    });
    toast.success("Print dialog opened");
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <OrganicCard tone="white" cornerSide="tr" padded className="shrink-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-title text-slate-900 dark:text-zinc-50">
              Profit &amp; Loss Account
            </div>
            <p className="mt-1 text-[12px] text-black/55">
              Income from fee receipts vs operating expenditure · {academicYear}
            </p>
          </div>
          <div className="w-full shrink-0 lg:w-auto lg:min-w-[260px]">
            <ExportActions
              onCsv={handleCsv}
              onPdf={handlePdf}
              onPrint={handlePrint}
              confirmTitle="Profit & Loss Account"
              defaultOrientation="portrait"
            />
          </div>
        </div>
        <SummaryStrip
          items={[
            { label: "Gross Income", value: formatMoney(totalIncome) },
            { label: "Operating Expense", value: formatMoney(totalExpense) },
            { label: "Net Surplus", value: formatMoney(netProfit), accent: true },
          ]}
        />
      </OrganicCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        <OrganicCard tone="white" cornerSide="tl" padded className="lg:col-span-2">
          <div className="text-title text-slate-900 dark:text-zinc-50">
            Income &amp; Expense Lines
          </div>
          <p className="mt-1 text-[12px] text-black/55">
            Receipts grouped by category with operating expenditure
          </p>
          <ReportTable headers={headers} rows={tableRows} className="mt-4" />
        </OrganicCard>

        <OrganicCard tone="lime" cornerSide="bl" padded className="p-4 sm:p-6">
          <div className="text-[24px] font-semibold leading-none tracking-tight text-white sm:text-[28px]">
            Statement Summary
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2.5">
            <div className="min-w-0 rounded-xl bg-white/15 px-3 py-2.5 ring-1 ring-white/20 sm:rounded-2xl sm:p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-100/75">
                Gross Income
              </div>
              <div className="mt-1 truncate font-mono text-[18px] font-semibold text-white sm:text-[20px]">
                {formatMoney(totalIncome)}
              </div>
            </div>
            <div className="min-w-0 rounded-xl bg-white/15 px-3 py-2.5 ring-1 ring-white/20 sm:rounded-2xl sm:p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-100/75">
                Operating Expense
              </div>
              <div className="mt-1 truncate font-mono text-[18px] font-semibold text-white sm:text-[20px]">
                {formatMoney(totalExpense)}
              </div>
            </div>
            <div className="min-w-0 rounded-xl bg-slate-950/45 px-3 py-2.5 text-white ring-1 ring-white/10 sm:rounded-2xl sm:p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                Net Surplus
              </div>
              <div className="mt-1 truncate font-mono text-[18px] font-semibold sm:text-[22px]">
                {formatMoney(netProfit)}
              </div>
            </div>
          </div>
        </OrganicCard>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        <FinanceDonutCard
          title="Income Mix"
          cornerSide="tr"
          segments={incomeByCategory.map((item) => ({
            label: item.label,
            value: item.amount,
          }))}
        />
        <FinanceBarCard
          title="Expense Breakdown"
          cornerSide="bl"
          fill="#0F766E"
          segments={expenseSegments.map((item) => ({
            label: item.label.replace(" & ", " · "),
            value: item.value,
          }))}
        />
      </div>
    </div>
  );
}

export function BalanceSheetReport() {
  const {
    activePayments: payments,
    activeStudents: students,
    academicYear,
    schoolDetails,
    classes,
    activeFeeTerms,
    transportRoutes,
    studentFeeBreaks,
  } = useTenantStore();
  const { disbursements } = useDisbursements();
  const schoolName = schoolDetails.name || "School";
  const openPayables = useMemo(() => queuedPayables(disbursements), [disbursements]);
  const salaryPayableTotal = useMemo(() => salaryPayable(disbursements), [disbursements]);
  const otherPayableTotal = useMemo(
    () =>
      queuedPayables(disbursements)
        .filter((row) => !isSalaryDisbursement(row))
        .reduce((sum, row) => sum + row.amount, 0),
    [disbursements],
  );

  const cashbookCash = useMemo(
    () => cashOnHand(payments, disbursements),
    [payments, disbursements],
  );
  const cashbookBank = useMemo(
    () => bankBalance(payments, disbursements),
    [payments, disbursements],
  );
  const cashPosition = useCashPosition(cashbookCash, cashbookBank, true);
  const cashOnHandTotal = cashPosition.cash;
  const bankBalanceTotal = cashPosition.bank;
  const liveStudents = useMemo(
    () => students.filter((st) => !isRecordDeleted(st.deletedAt)),
    [students],
  );
  const feeRoster = useMemo(
    () =>
      sumStudentFeeRoster({
        students: liveStudents,
        payments,
        classes,
        feeTerms: activeFeeTerms,
        transportRoutes,
        academicYear,
        feeBreaks: studentFeeBreaks,
      }),
    [
      liveStudents,
      payments,
      classes,
      activeFeeTerms,
      transportRoutes,
      academicYear,
      studentFeeBreaks,
    ],
  );
  const receivables = feeRoster.outstanding;
  const payables = totalAccountsPayable(disbursements);
  const totalAssets = cashOnHandTotal + bankBalanceTotal + receivables;
  const equity = totalAssets - payables;

  const assetRows = [
    ["Cash in Hand", formatMoney(cashOnHandTotal)],
    ["Bank & UPI", formatMoney(bankBalanceTotal)],
    ["Accounts Receivable (Fees Due)", formatMoney(receivables)],
    ["Total Assets", formatMoney(totalAssets)],
  ];
  const liabilityRows = [
    ["Salary Payable (Queued)", formatMoney(salaryPayableTotal)],
    ["Other Accounts Payable", formatMoney(otherPayableTotal)],
    ["Accounts Payable (Total)", formatMoney(payables)],
    ["Retained Surplus / Equity", formatMoney(equity)],
    ["Total Liabilities & Equity", formatMoney(payables + equity)],
  ];

  const headers = ["Account Head", moneyColumnLabel("Amount")];
  const tableRows = [
    ["— ASSETS —", ""],
    ...assetRows,
    ["— LIABILITIES & EQUITY —", ""],
    ...liabilityRows,
  ];

  const balanceSheetPdfHeaders = [
    "Account Head",
    moneyColumnLabel("Amount", { pdf: true }),
  ] as const;

  const balanceSheetSectionRow = (label: string) => [
    {
      content: label,
      colSpan: 2,
      styles: {
        halign: "center" as const,
        fontStyle: "bold" as const,
        fillColor: [244, 244, 245] as [number, number, number],
        textColor: [71, 85, 105] as [number, number, number],
      },
    },
  ];

  const balanceSheetAmountRow = (label: string, amount: number, emphasize = false) => [
    emphasize ? { content: label, styles: { fontStyle: "bold" as const } } : label,
    emphasize
      ? {
          content: formatAmount(amount),
          styles: { fontStyle: "bold" as const, halign: "right" as const },
        }
      : formatAmount(amount),
  ];

  const buildBalanceSheetPdfRows = () => [
    balanceSheetSectionRow("ASSETS"),
    balanceSheetAmountRow("Cash in Hand", cashOnHandTotal),
    balanceSheetAmountRow("Bank & UPI", bankBalanceTotal),
    balanceSheetAmountRow("Accounts Receivable (Fees Due)", receivables),
    balanceSheetAmountRow("Total Assets", totalAssets, true),
    balanceSheetSectionRow("LIABILITIES & EQUITY"),
    balanceSheetAmountRow("Salary Payable (Queued)", salaryPayableTotal),
    balanceSheetAmountRow("Other Accounts Payable", otherPayableTotal),
    balanceSheetAmountRow("Accounts Payable (Total)", payables),
    balanceSheetAmountRow("Retained Surplus / Equity", equity),
    balanceSheetAmountRow("Total Liabilities & Equity", payables + equity, true),
  ];

  const balanceSheetPdfSummary = () => [
    { label: "Total Assets", value: formatMoneyPdf(totalAssets) },
    { label: "Payables", value: formatMoneyPdf(payables) },
    { label: "Net Equity", value: formatMoneyPdf(equity) },
  ];

  const exportMeta = `${schoolName} · ${academicYear}`;

  const handleCsv = () => {
    downloadCsv(reportDownloadName("balance-sheet", "csv", schoolName, academicYear), headers, [
      ["Cash in Hand", cashOnHandTotal],
      ["Bank & UPI", bankBalanceTotal],
      ["Accounts Receivable", receivables],
      ["Total Assets", totalAssets],
      ["Salary Payable (Queued)", salaryPayableTotal],
      ["Other Accounts Payable", otherPayableTotal],
      ["Accounts Payable (Total)", payables],
      ["Retained Surplus / Equity", equity],
      ["Total Liabilities & Equity", payables + equity],
    ]);
    toast.success("Balance sheet exported as CSV");
  };

  const handlePdf = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("balance-sheet", "pdf", schoolName, academicYear),
      title: "Balance Sheet",
      subtitle: exportMeta,
      headers: [...balanceSheetPdfHeaders],
      rows: buildBalanceSheetPdfRows(),
      summaryItems: balanceSheetPdfSummary(),
      landscape,
    });
    toast.success("Balance sheet exported as PDF");
  };

  const handlePrint = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("balance-sheet", "pdf", schoolName, academicYear),
      title: "Balance Sheet",
      subtitle: exportMeta,
      headers: [...balanceSheetPdfHeaders],
      rows: buildBalanceSheetPdfRows(),
      summaryItems: balanceSheetPdfSummary(),
      landscape,
      action: "print",
    });
    toast.success("Print dialog opened");
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <OrganicCard tone="white" cornerSide="tr" padded className="shrink-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-title text-slate-900 dark:text-zinc-50">Balance Sheet</div>
            <p className="mt-1 text-[12px] text-black/55">
              Position statement as at today · {academicYear}
            </p>
          </div>
          <div className="w-full shrink-0 lg:w-auto lg:min-w-[260px]">
            <ExportActions
              onCsv={handleCsv}
              onPdf={handlePdf}
              onPrint={handlePrint}
              confirmTitle="Balance Sheet"
              defaultOrientation="portrait"
            />
          </div>
        </div>
        <SummaryStrip
          items={[
            { label: "Total Assets", value: formatMoney(totalAssets) },
            { label: "Payables", value: formatMoney(payables) },
            { label: "Net Equity", value: formatMoney(equity), accent: true },
          ]}
        />
      </OrganicCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <OrganicCard tone="white" cornerSide="tl" padded>
          <div className="text-title text-slate-900 dark:text-zinc-50">Statement of Position</div>
          <p className="mt-1 text-[12px] text-black/55">
            Assets, liabilities, and equity as at today
          </p>
          <ReportTable headers={headers} rows={tableRows} compact className="mt-4" />
        </OrganicCard>

        <OrganicCard tone="white" cornerSide="bl" padded>
          <div className="text-title text-slate-900 dark:text-zinc-50">Outstanding Payables</div>
          <p className="mt-1 text-[12px] text-black/55">
            {openPayables.length} open obligation{openPayables.length === 1 ? "" : "s"}
          </p>
          <div className="mt-4 space-y-2">
            {openPayables.length === 0 ? (
              <div className="rounded-lg border border-[#EFEFEF] bg-[#FAFAFA] px-3.5 py-4 text-center text-[12px] text-black/55">
                No open payables
              </div>
            ) : (
              openPayables.map((p) => (
                <div
                  key={p.id || p.payee}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#EFEFEF] bg-[#FAFAFA] px-3.5 py-2.5 text-[12.5px]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-black">{p.payee}</div>
                    <div className="mt-0.5 text-[11px] text-black/45">
                      {isSalaryDisbursement(p) ? "Salary Payable" : "Accounts Payable"}
                      {p.mode ? ` · ${p.mode}` : ""}
                      {" · Queued"}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-black">{formatMoney(p.amount)}</span>
                </div>
              ))
            )}
          </div>
          <div className="mt-4 rounded-lg bg-[#F4F4F5] p-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-black/55">
              Fee Receivables
            </div>
            <div className="mt-1 font-mono text-[18px] font-semibold">
              {formatMoney(receivables)}
            </div>
            <p className="mt-1 text-[11px] text-black/55">
              Aggregated from {feeRoster.outstandingCount} students with open balances
            </p>
          </div>
        </OrganicCard>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        <FinanceDonutCard
          title="Asset Composition"
          cornerSide="tr"
          segments={[
            { label: "Cash", value: cashOnHandTotal },
            { label: "Bank & UPI", value: bankBalanceTotal },
            { label: "Receivables", value: receivables },
          ]}
        />
        <FinanceBarCard
          title="Payables Snapshot"
          cornerSide="bl"
          segments={openPayables.map((item) => ({
            label: item.payee.split(" · ")[0],
            value: item.amount,
          }))}
        />
      </div>
    </div>
  );
}

function isFeeCategory(cat: string) {
  const lower = normalizePaymentCategoryLabel(cat).toLowerCase();
  return (
    lower.includes("tuition") ||
    lower.includes("tution") ||
    lower.includes("vehicle") ||
    lower.includes("transport") ||
    lower.includes("bus") ||
    lower.includes("fee")
  );
}

function ReportSearchInput({
  value,
  onChange,
  placeholder,
  className,
  inputClassName,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
  inputClassName?: string;
}) {
  return (
    <div className={cn("relative min-w-0 flex-1", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40 dark:text-zinc-500" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "h-10 rounded-xl border border-[#E5E5E5] bg-white pl-9 pr-9 shadow-none",
          "focus-visible:border-[#E5E5E5] focus-visible:ring-1 focus-visible:ring-[#0F766E]/25",
          "dark:border-white/10 dark:bg-zinc-900",
          inputClassName,
        )}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-black/45 transition-colors hover:bg-[#F4F4F5] hover:text-black"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function ReportFilterSelect({
  value,
  onChange,
  placeholder,
  options,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: string[];
  className?: string;
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (!next) return;
        onChange(next);
      }}
    >
      <SelectTrigger
        className={cn(
          "h-10 w-full rounded-xl border border-[#E5E5E5] bg-white shadow-none",
          "focus:border-[#E5E5E5] focus:ring-1 focus:ring-[#0F766E]/25",
          "dark:border-white/10 dark:bg-zinc-900",
          className,
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{placeholder}</SelectItem>
        {options
          .map((option) => option.trim())
          .filter((option) => option && option !== "all")
          .map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  );
}

function resolvePaymentClass(payment: Payment, students: Student[]) {
  if (payment.className) return payment.className;
  return students.find((s) => s.name === payment.name)?.cls ?? "—";
}

function studentClassMatchesFilter(
  studentCls: string,
  selectedClass: string,
  classes: Parameters<typeof studentEnrolledInClassLabel>[2],
) {
  const enrolled = studentCls.trim();
  const selected = selectedClass.trim();
  if (!selected || selected === "all") return true;
  if (!enrolled) return false;
  if (enrolled === selected) return true;
  const enrolledLabel = resolveReportClassLabel(enrolled, classes);
  const selectedLabel = resolveReportClassLabel(selected, classes);
  if (enrolledLabel.toLowerCase() === selectedLabel.toLowerCase()) return true;
  const enrolledKey = compactClassSearchKey(enrolledLabel);
  const selectedKey = compactClassSearchKey(selectedLabel);
  if (enrolledKey && enrolledKey === selectedKey) return true;
  return studentEnrolledInClassLabel(enrolled, selected, classes);
}

export function FeesReport() {
  const {
    activePayments: payments,
    activeStudents: students,
    academicYear,
    schoolDetails,
    classes,
    activeFeeTerms,
    transportRoutes,
    studentFeeBreaks,
  } = useTenantStore();
  const schoolName = schoolDetails.name || "Silver Hills Global";
  const reportBranding = receiptBrandingFromSchool(schoolDetails);

  const [collectionQuery, setCollectionQuery] = useState("");
  const [collectionCategory, setCollectionCategory] = useState("all");
  const [collectionMode, setCollectionMode] = useState("all");
  const [collectionClass, setCollectionClass] = useState("all");

  const [duesQuery, setDuesQuery] = useState("");
  const [duesClass, setDuesClass] = useState("all");

  const liveStudents = useMemo(
    () => students.filter((s) => !isRecordDeleted(s.deletedAt)),
    [students],
  );
  const feeRoster = useMemo(
    () =>
      sumStudentFeeRoster({
        students: liveStudents,
        payments,
        classes,
        feeTerms: activeFeeTerms,
        transportRoutes,
        academicYear,
        feeBreaks: studentFeeBreaks,
      }),
    [
      liveStudents,
      payments,
      classes,
      activeFeeTerms,
      transportRoutes,
      academicYear,
      studentFeeBreaks,
    ],
  );
  const studentsWithLiveDues = useMemo(
    () => withLiveStudentFeeDues(liveStudents, feeRoster.dueByStudentId),
    [liveStudents, feeRoster.dueByStudentId],
  );

  const feeReceipts = useMemo(
    () =>
      payments
        .filter(
          (p) => p.payerType !== "external" && (isFeeCategory(p.cat) || p.payerType === "student"),
        )
        .map((p) => ({
          ...p,
          resolvedClass: resolveReportClassLabel(resolvePaymentClass(p, students), classes),
        })),
    [payments, students, classes],
  );

  const categoryOptions = useMemo(
    () => Array.from(new Set(feeReceipts.map((p) => p.cat))).sort(),
    [feeReceipts],
  );
  const modeOptions = useMemo(
    () => Array.from(new Set(feeReceipts.map((p) => p.mode))).sort(),
    [feeReceipts],
  );
  const classOptions = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...feeReceipts.map((p) => p.resolvedClass),
            ...students.map((s) => resolveReportClassLabel(s.cls, classes)),
          ].filter((c) => c && c !== "—"),
        ),
      ).sort(),
    [feeReceipts, students, classes],
  );

  const filteredCollections = useMemo(() => {
    const q = collectionQuery.trim().toLowerCase();
    return feeReceipts.filter((p) => {
      if (collectionCategory !== "all" && p.cat !== collectionCategory) return false;
      if (collectionMode !== "all" && p.mode !== collectionMode) return false;
      if (
        collectionClass !== "all" &&
        !studentClassMatchesFilter(p.resolvedClass, collectionClass, classes)
      ) {
        return false;
      }
      if (!q) return true;
      if (classLabelMatchesQuery(p.resolvedClass, q, classes)) return true;
      const haystack = [
        p.id,
        p.name,
        p.resolvedClass,
        p.cat,
        resolvePaymentFeePeriod(p) ?? "",
        p.mode,
        p.time,
        formatEventDateTime(p.time),
        p.narration ?? "",
        String(p.amount),
        formatAmount(p.amount),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [feeReceipts, collectionQuery, collectionCategory, collectionMode, collectionClass, classes]);

  const overdueStudents = useMemo(
    () => studentsWithLiveDues.filter((s) => s.due > 0),
    [studentsWithLiveDues],
  );

  const outstandingDues = useMemo(
    () =>
      overdueStudents.map((s) => {
        const pending = Math.max(0, feeRoster.pendingByStudentId[s.id] ?? 0);
        const overdue = Math.max(0, feeRoster.overdueByStudentId[s.id] ?? 0);
        return { student: s, pending, overdue, total: pending + overdue };
      }),
    [overdueStudents, feeRoster.pendingByStudentId, feeRoster.overdueByStudentId],
  );

  const filteredDues = useMemo(() => {
    const q = duesQuery.trim().toLowerCase();
    return outstandingDues
      .filter((row) => {
        if (duesClass !== "all" && !studentClassMatchesFilter(row.student.cls, duesClass, classes)) {
          return false;
        }
        if (!q) return true;
        const s = row.student;
        if (classLabelMatchesQuery(s.cls, q, classes)) return true;
        const haystack = [
          s.id,
          s.name,
          s.cls,
          resolveReportClassLabel(s.cls, classes),
          s.guardian,
          String(row.pending),
          String(row.overdue),
          String(row.total),
          formatAmount(row.pending),
          formatAmount(row.overdue),
          formatAmount(row.total),
          row.overdue > 0 ? "overdue" : "due",
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => b.overdue - a.overdue || b.total - a.total);
  }, [outstandingDues, duesQuery, duesClass, classes]);

  const collected = useMemo(
    () => feeReceipts.reduce((sum, p) => sum + p.amount, 0),
    [feeReceipts],
  );
  const filteredCollected = useMemo(
    () => filteredCollections.reduce((sum, p) => sum + p.amount, 0),
    [filteredCollections],
  );
  const outstandingPending = useMemo(
    () => outstandingDues.reduce((sum, row) => sum + row.pending, 0),
    [outstandingDues],
  );
  const outstandingOverdue = useMemo(
    () => outstandingDues.reduce((sum, row) => sum + row.overdue, 0),
    [outstandingDues],
  );
  const studentsWithOverdue = useMemo(
    () => outstandingDues.filter((row) => row.overdue > 0).length,
    [outstandingDues],
  );
  const filteredOutstandingPending = useMemo(
    () => filteredDues.reduce((sum, row) => sum + row.pending, 0),
    [filteredDues],
  );
  const filteredOutstandingOverdue = useMemo(
    () => filteredDues.reduce((sum, row) => sum + row.overdue, 0),
    [filteredDues],
  );

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of feeReceipts) {
      map.set(p.cat, (map.get(p.cat) ?? 0) + p.amount);
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  }, [feeReceipts]);

  const collectionRows = filteredCollections.map((p) => [
    p.id,
    p.name,
    p.resolvedClass,
    p.cat,
    resolvePaymentFeePeriod(p) ?? "—",
    p.mode,
    formatMoney(p.amount),
    formatEventDateTime(p.time),
  ]);

  const outstandingRows = filteredDues.map((row) => [
    row.student.id,
    row.student.name,
    resolveReportClassLabel(row.student.cls, classes),
    row.student.guardian,
    formatMoney(row.pending),
    formatMoney(row.overdue),
    formatMoney(row.total),
  ]);

  const clearCollectionFilters = () => {
    setCollectionQuery("");
    setCollectionCategory("all");
    setCollectionMode("all");
    setCollectionClass("all");
  };

  const clearDuesFilters = () => {
    setDuesQuery("");
    setDuesClass("all");
  };

  const [classSheetOpen, setClassSheetOpen] = useState(false);

  const sheetStudents = useMemo(() => {
    const q = duesQuery.trim().toLowerCase();
    return studentsWithLiveDues.filter((student) => {
      if (duesClass !== "all" && !studentClassMatchesFilter(student.cls, duesClass, classes)) {
        return false;
      }
      if (!q) return true;
      if (classLabelMatchesQuery(student.cls, q, classes)) return true;
      return [
        student.id,
        student.name,
        student.cls,
        resolveReportClassLabel(student.cls, classes),
        student.guardian,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [studentsWithLiveDues, duesClass, duesQuery, classes]);

  const exportClasses = useMemo(() => {
    const counts = new Map<string, number>();
    for (const student of sheetStudents) {
      const name = exportClassName(resolveReportClassLabel(student.cls, classes));
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  }, [sheetStudents, classes]);

  const catalogFor = useCallback(
    (classNames: string[]) =>
      feeSheetCatalog(classes, new Set(classNames), activeFeeTerms),
    [classes, activeFeeTerms],
  );

  const paymentCounts = useCallback(
    (columns: Parameters<typeof countFeeSheetPayments>[0]["columns"], classNames: string[]) => {
      const allowed = new Set(classNames);
      return countFeeSheetPayments({
        students: sheetStudents.filter((student) =>
          allowed.has(exportClassName(resolveReportClassLabel(student.cls, classes))),
        ),
        columns,
        payments,
        classes,
        feeTerms: activeFeeTerms,
        transportRoutes,
        academicYear,
        feeBreaks: studentFeeBreaks,
        fullBalance: columns.length === 0,
      });
    },
    [
      sheetStudents,
      payments,
      classes,
      activeFeeTerms,
      transportRoutes,
      academicYear,
      studentFeeBreaks,
    ],
  );

  const runClassSheetExport = async (format: FeesExportFormat, choice: FeesExportChoice) => {
    const allowed = new Set(choice.classes);
    const students = sheetStudents.filter((student) =>
      allowed.has(exportClassName(resolveReportClassLabel(student.cls, classes))),
    );
    if (!students.length) {
      toast.error("Nothing to export · no students in the chosen classes");
      return;
    }
    const columns = choice.columns;
    const detailed = columns.length > 0;
    const rows = buildClassFeeSheet({
      students,
      columns,
      payments,
      classes,
      feeTerms: activeFeeTerms,
      transportRoutes,
      academicYear,
      feeBreaks: studentFeeBreaks,
      fullBalance: !detailed,
      paymentStatus: choice.paymentStatus,
    });
    if (!rows.length) {
      toast.error("Nothing to export · no students match this payment status");
      return;
    }
    const classScope =
      choice.classes.length === exportClasses.length
        ? classLabelForExport(duesClass)
        : choice.classes.join(", ");
    const paymentLabel =
      choice.paymentStatus === "paid"
        ? "Paid"
        : choice.paymentStatus === "partial"
          ? "Partially paid"
          : choice.paymentStatus === "unpaid"
            ? "Not paid"
            : "All students";
    const scope =
      choice.mode === "full"
        ? "Full schedule"
        : columns.map((column) => column.label).join(", ");
    const headers = detailed
      ? ["Name", "Class", "Division", ...columns.map((column) => column.label), "Total"]
      : ["Name", "Class", "Division", "Balance"];
    const pdfHeaders = detailed
      ? ["Name", "Class", "Division", ...columns.map((column) => column.label), "Total"]
      : ["Name", "Class", "Division", moneyColumnLabel("Balance", { pdf: true })];
    const sheetRows = rows.map((row) =>
      detailed
        ? [row.name, row.className, row.division, ...row.amounts, row.total]
        : [row.name, row.className, row.division, row.total],
    );
    const pdfRows = rows.map((row) =>
      detailed
        ? [
            truncatePdfCell(row.name, 36),
            row.className,
            row.division || "-",
            ...row.amounts.map((amount) => formatAmount(amount)),
            formatAmount(row.total),
          ]
        : [
            truncatePdfCell(row.name, 36),
            row.className,
            row.division || "-",
            formatAmount(row.total),
          ],
    );
    const selectedTotal = rows.reduce((sum, row) => sum + row.total, 0);
    const filename = reportDownloadName(
      "class-fee-sheet",
      format === "csv" ? "csv" : "pdf",
      schoolName,
      academicYear,
    );

    if (format === "csv") {
      downloadCsv(filename, headers, sheetRows);
      toast.success("Class fee sheet exported", { description: `${paymentLabel} · ${scope}` });
      return;
    }

    try {
      await downloadTablePdf({
        filename,
        title: "Class fee sheet",
        subtitle: `${schoolName} · ${academicYear} · ${classScope} · ${paymentLabel} · ${scope}${
          detailed ? ` · Amounts in ${pdfCurrencyPrefix()}` : ""
        }`,
        headers: pdfHeaders,
        rows: pdfRows,
        summaryItems: [
          { label: "Students", value: String(rows.length) },
          { label: "Outstanding", value: formatMoneyPdf(selectedTotal) },
        ],
        emptyMessage: "No students in this class filter",
        landscape: choice.landscape ?? true,
        action: format === "print" ? "print" : undefined,
        palette: FEEZO_REPORT_PALETTE,
        branding: reportBranding,
        schoolName,
      });
      toast.success(format === "print" ? "Print dialog opened" : "Class fee sheet downloaded");
    } catch {
      toast.error(
        format === "print" ? "Could not open the print dialog" : "Could not export the class fee sheet",
      );
    }
  };

  const feesReportHasRows = filteredDues.length > 0 || filteredCollections.length > 0;

  const feesReportFilterNote = () => {
    const bits: string[] = [];
    if (duesClass !== "all") bits.push(`Dues class: ${classLabelForExport(duesClass)}`);
    if (duesQuery.trim()) bits.push(`Dues search: ${duesQuery.trim()}`);
    if (collectionClass !== "all") bits.push(`Collections class: ${classLabelForExport(collectionClass)}`);
    if (collectionCategory !== "all") bits.push(`Category: ${collectionCategory}`);
    if (collectionMode !== "all") bits.push(`Mode: ${collectionMode}`);
    if (collectionQuery.trim()) bits.push(`Collections search: ${collectionQuery.trim()}`);
    return bits.length ? ` · ${bits.join(" · ")}` : "";
  };

  const feesReportSubtitle = () => `${schoolName} · ${academicYear}${feesReportFilterNote()}`;

  const collectionsFilterNote = () => {
    const bits: string[] = [];
    if (collectionClass !== "all") bits.push(`Class: ${classLabelForExport(collectionClass)}`);
    if (collectionCategory !== "all") bits.push(`Category: ${collectionCategory}`);
    if (collectionMode !== "all") bits.push(`Mode: ${collectionMode}`);
    if (collectionQuery.trim()) bits.push(`Search: ${collectionQuery.trim()}`);
    return bits.length ? ` · ${bits.join(" · ")}` : "";
  };

  const collectionsSubtitle = () => `${schoolName} · ${academicYear}${collectionsFilterNote()}`;

  const duesCsvHeaders = ["ID", "Student", "Class", "Guardian", "Due", "Overdue", "Total"];
  const collectionCsvHeaders = [
    "Receipt",
    "Student",
    "Class",
    "Category",
    "Period",
    "Mode",
    "Amount",
    "Time",
  ];
  const duesPdfHeaders = [
    "ID",
    "Student",
    "Class",
    "Guardian",
    moneyColumnLabel("Due", { pdf: true }),
    moneyColumnLabel("Overdue", { pdf: true }),
    moneyColumnLabel("Total", { pdf: true }),
  ];
  const collectionPdfHeaders = [
    "Receipt",
    "Student",
    "Class",
    "Category",
    "Period",
    "Mode",
    moneyColumnLabel("Amount", { pdf: true }),
    "Time",
  ];

  const duesCsvRows = () =>
    filteredDues.map((row) => [
      row.student.id,
      row.student.name,
      resolveReportClassLabel(row.student.cls, classes),
      row.student.guardian,
      row.pending,
      row.overdue,
      row.total,
    ]);

  const collectionCsvRows = () =>
    filteredCollections.map((p) => [
      p.id,
      p.name,
      p.resolvedClass,
      p.cat,
      resolvePaymentFeePeriod(p) ?? "—",
      p.mode,
      p.amount,
      formatEventDateTime(p.time),
    ]);

  const duesPdfRows = () =>
    filteredDues.map((row) => [
      row.student.id,
      truncatePdfCell(row.student.name, 36),
      resolveReportClassLabel(row.student.cls, classes),
      truncatePdfCell(row.student.guardian, 28),
      formatAmount(row.pending),
      formatAmount(row.overdue),
      formatAmount(row.total),
    ]);

  const collectionPdfRows = () =>
    filteredCollections.map((p) => [
      p.id,
      truncatePdfCell(p.name, 32),
      p.resolvedClass,
      truncatePdfCell(p.cat, 24),
      resolvePaymentFeePeriod(p) ?? "—",
      p.mode,
      formatAmount(p.amount),
      formatEventDateTime(p.time),
    ]);

  const feesReportPdfSummary = () => [
    { label: "Fees Collected", value: formatMoneyPdf(collected) },
    { label: "Due", value: formatMoneyPdf(outstandingPending) },
    { label: "Overdue", value: formatMoneyPdf(outstandingOverdue) },
    { label: "Students Overdue", value: String(studentsWithOverdue) },
  ];

  const ensureFeesReportRows = () => {
    if (feesReportHasRows) return true;
    toast.error("Nothing to export · no dues or collections match the current filters");
    return false;
  };

  const handleFeesCsv = () => {
    if (!ensureFeesReportRows()) return;
    downloadCsvSections(reportDownloadName("fees-report", "csv", schoolName, academicYear), [
      {
        title: "Fees Report",
        headers: ["Metric", "Value"],
        rows: [
          ["School", schoolName],
          ["Academic year", academicYear],
          ["Fees Collected", collected],
          ["Due", outstandingPending],
          ["Overdue", outstandingOverdue],
          ["Students Overdue", studentsWithOverdue],
        ],
      },
      {
        title: "Outstanding Dues",
        headers: duesCsvHeaders,
        rows: duesCsvRows(),
      },
      {
        title: "Fee Collections",
        headers: collectionCsvHeaders,
        rows: collectionCsvRows(),
      },
    ]);
    toast.success("Fees Report exported", {
      description: "Outstanding Dues and Fee Collections",
    });
  };

  const emitFeesReportPdf = async (landscape: boolean, action?: "print") => {
    if (!ensureFeesReportRows()) return;
    try {
      await downloadTablePdf({
        filename: reportDownloadName("fees-report", "pdf", schoolName, academicYear),
        title: "Fees Report",
        subtitle: feesReportSubtitle(),
        tableTitle: "Outstanding Dues",
        headers: duesPdfHeaders,
        rows: duesPdfRows(),
        summaryItems: feesReportPdfSummary(),
        summaryPlacement: "before",
        emptyMessage: "No students with an open balance",
        landscape,
        appendTables: [
          {
            title: "Fee Collections",
            headers: collectionPdfHeaders,
            rows: collectionPdfRows(),
            emptyMessage: "No fee receipts match this filter",
          },
        ],
        action,
        palette: FEEZO_REPORT_PALETTE,
        branding: reportBranding,
        schoolName,
      });
      toast.success(action === "print" ? "Print dialog opened" : "Fees Report PDF downloaded");
    } catch {
      toast.error(
        action === "print" ? "Could not open the print dialog" : "Could not export the Fees Report",
      );
    }
  };

  const ensureCollectionsRows = () => {
    if (filteredCollections.length > 0) return true;
    toast.error(
      feeReceipts.length === 0
        ? "Nothing to export · no student fee receipts recorded yet"
        : "Nothing to export · no collections match the current filters",
    );
    return false;
  };

  const handleCollectionsCsv = () => {
    if (!ensureCollectionsRows()) return;
    downloadCsv(
      reportDownloadName("fee-collections", "csv", schoolName, academicYear),
      collectionCsvHeaders,
      collectionCsvRows(),
    );
    toast.success("Fee Collections exported", {
      description: `${filteredCollections.length} receipt${filteredCollections.length === 1 ? "" : "s"}`,
    });
  };

  const emitCollectionsPdf = async (landscape: boolean, action?: "print") => {
    if (!ensureCollectionsRows()) return;
    try {
      await downloadTablePdf({
        filename: reportDownloadName("fee-collections", "pdf", schoolName, academicYear),
        title: "Fee Collections",
        subtitle: collectionsSubtitle(),
        headers: collectionPdfHeaders,
        rows: collectionPdfRows(),
        summaryItems: [
          { label: "Receipts", value: String(filteredCollections.length) },
          { label: "Amount", value: formatMoneyPdf(filteredCollected) },
        ],
        summaryPlacement: "before",
        emptyMessage: "No fee receipts match this filter",
        landscape,
        action,
        palette: FEEZO_REPORT_PALETTE,
        branding: reportBranding,
        schoolName,
      });
      toast.success(action === "print" ? "Print dialog opened" : "Fee Collections PDF downloaded");
    } catch {
      toast.error(
        action === "print" ? "Could not open the print dialog" : "Could not export Fee Collections",
      );
    }
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <FeesReportExportDialog
        open={classSheetOpen}
        classes={exportClasses}
        catalogFor={catalogFor}
        paymentCounts={paymentCounts}
        onOpenChange={setClassSheetOpen}
        onConfirm={(choice, format) => {
          setClassSheetOpen(false);
          void runClassSheetExport(format, choice);
        }}
      />
      <OrganicCard tone="white" cornerSide="tr" padded className="shrink-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-title text-slate-900 dark:text-zinc-50">Fees Report</div>
            <p className="mt-1 text-[12px] text-black/55">
              Student fee collections and outstanding dues · {academicYear}
            </p>
          </div>
          <div className="flex w-full shrink-0 flex-col gap-2 lg:w-auto lg:min-w-[260px]">
            <ExportActions
              onCsv={handleFeesCsv}
              onPdf={(landscape) => emitFeesReportPdf(landscape)}
              onPrint={(landscape) => emitFeesReportPdf(landscape, "print")}
              confirmTitle="Fees Report"
            />
            <button
              type="button"
              onClick={() => {
                void refreshSessionPdfCredit();
                setClassSheetOpen(true);
              }}
              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 py-1.5 text-[10.5px] font-medium text-black transition-colors hover:bg-[#F4F4F5] dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 sm:text-[12px]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
              Class fee sheet
            </button>
          </div>
        </div>
        <SummaryStrip
          items={[
            { label: "Fees Collected", value: formatMoney(collected) },
            { label: "Due", value: formatMoney(outstandingPending) },
            { label: "Overdue", value: formatMoney(outstandingOverdue) },
            {
              label: "Students Overdue",
              value: String(studentsWithOverdue),
              accent: true,
            },
          ]}
        />
      </OrganicCard>

      <OrganicCard tone="white" cornerSide="tr" padded className="w-full">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="text-title text-slate-900 dark:text-zinc-50">Outstanding Dues</div>
            <p className="mt-1 text-[12px] text-black/55">
              {filteredDues.length} of {overdueStudents.length} student
              {overdueStudents.length === 1 ? "" : "s"} with open balance
              {filteredOutstandingOverdue > 0
                ? ` · ${formatMoney(filteredOutstandingPending)} due · ${formatMoney(filteredOutstandingOverdue)} overdue`
                : filteredOutstandingPending > 0
                  ? ` · ${formatMoney(filteredOutstandingPending)} due`
                  : ""}
            </p>
          </div>
          {(duesQuery || duesClass !== "all") && (
            <button
              type="button"
              onClick={clearDuesFilters}
              className="shrink-0 text-[11px] font-semibold text-[#0F766E] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-3">
            <ReportSearchInput
              value={duesQuery}
              onChange={setDuesQuery}
              placeholder="Search student, class, guardian…"
            />
          </div>
          <ReportFilterSelect
            value={duesClass}
            onChange={setDuesClass}
            placeholder="All classes"
            options={classOptions}
            className="sm:col-span-2 lg:col-span-1"
          />
        </div>

        {outstandingRows.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-black/15 px-4 py-6 text-center text-[12px] text-black/55">
            {overdueStudents.length === 0
              ? "All student balances are cleared"
              : "No dues match your search or filters"}
          </div>
        ) : (
          <ReportTable
            headers={["ID", "Student", "Class", "Guardian", "Due", "Overdue", "Total"]}
            rows={outstandingRows}
            compact
            className="[&_table]:min-w-[640px]"
          />
        )}
      </OrganicCard>

      <OrganicCard tone="white" cornerSide="bl" padded className="w-full">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="text-title text-slate-900 dark:text-zinc-50">Fee Collections</div>
                <p className="mt-1 text-[12px] text-black/55">
                  {filteredCollections.length} of {feeReceipts.length} receipt
                  {feeReceipts.length === 1 ? "" : "s"}
                  {filteredCollections.length > 0 ? ` · ${formatMoney(filteredCollected)}` : ""}
                </p>
              </div>
              {(collectionQuery ||
                collectionCategory !== "all" ||
                collectionMode !== "all" ||
                collectionClass !== "all") && (
                <button
                  type="button"
                  onClick={clearCollectionFilters}
                  className="shrink-0 text-[11px] font-semibold text-[#0F766E] hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
          <div className="w-full shrink-0 lg:w-auto lg:min-w-[260px]">
            <ExportActions
              onCsv={handleCollectionsCsv}
              onPdf={(landscape) => emitCollectionsPdf(landscape)}
              onPrint={(landscape) => emitCollectionsPdf(landscape, "print")}
              confirmTitle="Fee Collections"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <div className="sm:col-span-2 xl:col-span-4">
            <ReportSearchInput
              value={collectionQuery}
              onChange={setCollectionQuery}
              placeholder="Search receipt, student, category, mode…"
            />
          </div>
          <ReportFilterSelect
            value={collectionCategory}
            onChange={setCollectionCategory}
            placeholder="All categories"
            options={categoryOptions}
          />
          <ReportFilterSelect
            value={collectionMode}
            onChange={setCollectionMode}
            placeholder="All modes"
            options={modeOptions}
          />
          <ReportFilterSelect
            value={collectionClass}
            onChange={setCollectionClass}
            placeholder="All classes"
            options={classOptions}
            className="sm:col-span-2 xl:col-span-1"
          />
        </div>

        {collectionRows.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-black/15 px-4 py-8 text-center text-[12px] text-black/55">
            {feeReceipts.length === 0
              ? "No student fee receipts recorded yet"
              : "No collections match your search or filters"}
          </div>
        ) : (
          <ReportTable
            headers={[
              "Receipt",
              "Student",
              "Class",
              "Category",
              "Period",
              "Mode",
              "Amount",
              "Time",
            ]}
            rows={collectionRows}
          />
        )}
      </OrganicCard>

      {byCategory.length > 0 && (
        <FinanceDonutCard title="Collection by Category" cornerSide="bl" segments={byCategory} />
      )}
    </div>
  );
}

export function ConcessionReport() {
  const {
    activeStudents: students,
    academicYear,
    schoolDetails,
    classes,
    activeFeeTerms,
    transportRoutes,
  } = useTenantStore();
  const schoolName = schoolDetails.name || "School";

  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [coverFilter, setCoverFilter] = useState<"all" | "tuition" | "vehicle" | "other">("all");

  const liveStudents = useMemo(
    () => students.filter((s) => !isRecordDeleted(s.deletedAt)),
    [students],
  );

  const allRows = useMemo(
    () =>
      buildConcessionReportRows({
        students: liveStudents,
        classes,
        feeTerms: activeFeeTerms,
        transportRoutes,
      }),
    [liveStudents, classes, activeFeeTerms, transportRoutes],
  );

  const classOptions = useMemo(
    () => Array.from(new Set(allRows.map((r) => r.cls).filter(Boolean))).sort(),
    [allRows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter((row) => {
      if (classFilter !== "all" && row.cls !== classFilter) return false;
      if (coverFilter === "tuition" && !row.coversTuition) return false;
      if (coverFilter === "vehicle" && !row.coversVehicle) return false;
      if (coverFilter === "other" && !row.coversOther) return false;
      if (!q) return true;
      const haystack = [
        row.studentId,
        row.name,
        row.cls,
        row.guardian,
        row.reason,
        row.covers,
        String(row.standardTotal),
        String(row.concessionTotal),
        String(row.otherFees),
        String(row.standardOther),
        String(row.relief),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allRows, query, classFilter, coverFilter]);

  const totals = useMemo(() => {
    let standardTotal = 0;
    let concessionTotal = 0;
    let relief = 0;
    let tuitionCount = 0;
    let vehicleCount = 0;
    let otherCount = 0;
    let missingReasonCount = 0;
    for (const row of filtered) {
      standardTotal += row.standardTotal;
      concessionTotal += row.concessionTotal;
      relief += row.relief;
      if (row.coversTuition) tuitionCount += 1;
      if (row.coversVehicle) vehicleCount += 1;
      if (row.coversOther) otherCount += 1;
      if (isMissingConcessionReason(row.reason)) missingReasonCount += 1;
    }
    return {
      students: filtered.length,
      standardTotal,
      concessionTotal,
      relief,
      tuitionCount,
      vehicleCount,
      otherCount,
      missingReasonCount,
    };
  }, [filtered]);

  const tableRows = filtered.map((row) => [
    row.studentId,
    row.name,
    row.cls,
    row.guardian || "—",
    row.covers,
    isMissingConcessionReason(row.reason) ? (
      <span className="font-semibold text-amber-700 dark:text-amber-300">
        {MISSING_CONCESSION_REASON}
      </span>
    ) : (
      row.reason
    ),
    formatMoney(row.standardTotal),
    formatMoney(row.concessionTotal),
    formatMoney(row.otherFees),
    formatMoney(row.relief),
  ]);

  const clearFilters = () => {
    setQuery("");
    setClassFilter("all");
    setCoverFilter("all");
  };

  const handleCsv = () => {
    downloadCsv(
      reportDownloadName("concession-report", "csv", schoolName, academicYear),
      [
        "ID",
        "Student",
        "Class",
        "Guardian",
        "Covers",
        "Reason",
        "Standard Fee",
        "Concession Fee",
        "Relief",
        "Tuition Standard",
        "Tuition Concession",
        "Vehicle Standard",
        "Vehicle Concession",
        "Other Standard",
        "Other Fees",
      ],
      filtered.map((row) => [
        row.studentId,
        row.name,
        row.cls,
        row.guardian,
        row.covers,
        row.reason,
        row.standardTotal,
        row.concessionTotal,
        row.relief,
        row.standardTuition,
        row.concessionTuition,
        row.standardVehicle,
        row.concessionVehicle,
        row.standardOther,
        row.otherFees,
      ]),
    );
    toast.success("Concession report exported", { description: "CSV download started" });
  };

  const pdfRows = () =>
    filtered.map((row) => [
      row.studentId,
      truncatePdfCell(row.name, 36),
      row.cls,
      truncatePdfCell(row.guardian, 28),
      truncatePdfCell(row.covers, 28),
      truncatePdfCell(row.reason, 32),
      formatAmount(row.standardTotal),
      formatAmount(row.concessionTotal),
      formatAmount(row.otherFees),
      formatAmount(row.relief),
    ]);

  const pdfSummary = () => [
    { label: "Students", value: String(totals.students) },
    { label: "Standard Fee", value: formatMoneyPdf(totals.standardTotal) },
    { label: "Concession Fee", value: formatMoneyPdf(totals.concessionTotal) },
    { label: "Total Relief", value: formatMoneyPdf(totals.relief) },
  ];

  const pdfHeaders = [
    "ID",
    "Student",
    "Class",
    "Guardian",
    "Covers",
    "Reason",
    moneyColumnLabel("Standard", { pdf: true }),
    moneyColumnLabel("Concession", { pdf: true }),
    moneyColumnLabel("Other", { pdf: true }),
    moneyColumnLabel("Relief", { pdf: true }),
  ] as const;

  const handlePdf = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("concession-report", "pdf", schoolName, academicYear),
      title: "Concession Report",
      subtitle: `${schoolName} · ${academicYear}`,
      headers: [...pdfHeaders],
      rows: pdfRows(),
      summaryItems: pdfSummary(),
      emptyMessage: "No students on fee waiver",
      landscape,
    });
    toast.success("Concession report PDF downloaded");
  };

  const handlePrint = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("concession-report", "pdf", schoolName, academicYear),
      title: "Concession Report",
      subtitle: `${schoolName} · ${academicYear}`,
      headers: [...pdfHeaders],
      rows: pdfRows(),
      summaryItems: pdfSummary(),
      emptyMessage: "No students on fee waiver",
      landscape,
      action: "print",
    });
    toast.success("Print dialog opened");
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <OrganicCard tone="white" cornerSide="tr" padded className="shrink-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-title text-slate-900 dark:text-zinc-50">Concession Report</div>
            <p className="mt-1 text-[12px] text-black/55">
              Fee waivers vs class schedule · relief granted · {academicYear}
            </p>
          </div>
          <div className="w-full shrink-0 lg:w-auto lg:min-w-[260px]">
            <ExportActions
              onCsv={handleCsv}
              onPdf={handlePdf}
              onPrint={handlePrint}
              confirmTitle="Concession Report"
            />
          </div>
        </div>
        <SummaryStrip
          items={[
            { label: "Students on Concession", value: String(totals.students) },
            { label: "Standard Fee", value: formatMoney(totals.standardTotal) },
            { label: "Concession Fee", value: formatMoney(totals.concessionTotal) },
            {
              label: "Total Relief",
              value: formatMoney(totals.relief),
              accent: true,
            },
          ]}
        />
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-black/55">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium dark:bg-zinc-800">
            Tuition · {totals.tuitionCount}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium dark:bg-zinc-800">
            Vehicle · {totals.vehicleCount}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium dark:bg-zinc-800">
            Other · {totals.otherCount}
          </span>
          {totals.missingReasonCount > 0 ? (
            <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              {MISSING_CONCESSION_REASON} · {totals.missingReasonCount}
            </span>
          ) : null}
        </div>
      </OrganicCard>

      <OrganicCard tone="white" cornerSide="bl" padded className="w-full">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="text-title text-slate-900 dark:text-zinc-50">Concession Register</div>
            <p className="mt-1 text-[12px] text-black/55">
              {filtered.length} of {allRows.length} student
              {allRows.length === 1 ? "" : "s"} · standard and concession compare the same heads · other fees listed separately
            </p>
          </div>
          {(query || classFilter !== "all" || coverFilter !== "all") && (
            <button
              type="button"
              onClick={clearFilters}
              className="shrink-0 text-[11px] font-semibold text-[#0F766E] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-2">
            <ReportSearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search student, class, guardian, reason, covers…"
            />
          </div>
          <ReportFilterSelect
            value={classFilter}
            onChange={setClassFilter}
            placeholder="All classes"
            options={classOptions}
          />
          <Select
            value={coverFilter}
            onValueChange={(v) => setCoverFilter(v as typeof coverFilter)}
          >
            <SelectTrigger className="h-10 rounded-lg border-[#E5E5E5] bg-white text-[13px] dark:border-white/10 dark:bg-zinc-900">
              <SelectValue placeholder="All heads" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All heads</SelectItem>
              <SelectItem value="tuition">Tuition</SelectItem>
              <SelectItem value="vehicle">Vehicle</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {tableRows.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-black/15 px-4 py-8 text-center text-[12px] text-black/55">
            {allRows.length === 0
              ? "No students currently have a fee waiver"
              : "No concessions match your search or filters"}
          </div>
        ) : (
          <ReportTable
            headers={[
              "ID",
              "Student",
              "Class",
              "Guardian",
              "Covers",
              "Reason",
              "Standard",
              "Concession",
              "Other",
              "Relief",
            ]}
            rows={tableRows}
            compact
            className="[&_table]:min-w-[920px]"
          />
        )}
      </OrganicCard>
    </div>
  );
}

function flaggedSalaryCell(amount: number, currency?: string) {
  if (isStaffSalaryWithinMax(amount, currency)) return formatMoney(amount, currency);
  return (
    <span className="inline-flex min-w-0 flex-col items-start gap-0.5 text-amber-800 dark:text-amber-200">
      <span className="font-semibold">Flagged</span>
      <span className="text-[11px] font-normal">{formatMoney(amount, currency)} excluded</span>
    </span>
  );
}

function flaggedSalaryText(amount: number, currency?: string) {
  if (isStaffSalaryWithinMax(amount, currency)) return formatAmount(amount);
  return `Flagged · ${formatAmount(amount)} excluded`;
}

function PayrollStatusBadge({ status }: { status: string }) {
  if (!status || status === "—" || status === "No due") {
    return <span className="text-black/45 dark:text-zinc-500">—</span>;
  }
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold",
        status === "Paid" &&
          "bg-[#D1F2E1] text-[#059669] dark:bg-emerald-950/80 dark:text-emerald-300",
        (status === "Queued" || status === "Partial") &&
          "bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/80 dark:text-amber-300",
        status === "Due" && "bg-[#FEE2E2] text-[#EF4444] dark:bg-red-950/80 dark:text-red-300",
        status !== "Paid" &&
          status !== "Queued" &&
          status !== "Partial" &&
          status !== "Due" &&
          "bg-[#F4F4F5] text-black/55 dark:bg-zinc-800 dark:text-zinc-400",
      )}
    >
      {status}
    </span>
  );
}

function PayrollRegisterTable({
  rows,
  totals,
}: {
  rows: Array<{
    id: string;
    name: string;
    role: string;
    dept: string;
    attendance: string;
    basic: ReactNode;
    allowances: ReactNode;
    gross: string;
    payable: string;
    status: string;
  }>;
  totals: {
    label: string;
    basic: string;
    allowances: string;
    gross: string;
    payable: string;
    settled: string;
  };
}) {
  const moneyCols = new Set([5, 6, 7, 8]);

  return (
    <>
      <div data-payroll-register-cards className="space-y-2.5 md:hidden">
        {rows.map((row) => (
          <article
            key={row.id}
            className="rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-3.5 dark:border-white/10 dark:bg-zinc-900/50"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-black dark:text-zinc-100">
                  {row.name}
                </div>
                <p className="mt-1 truncate text-[12px] text-black/55 dark:text-zinc-400">
                  {row.id} · {row.role} · {row.dept}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono text-[13px] font-semibold text-black dark:text-zinc-100">
                  {row.payable}
                </div>
                <div className="mt-1">
                  <PayrollStatusBadge status={row.status} />
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#EFEFEF] pt-3 dark:border-white/10">
              {[
                ["Attendance", row.attendance],
                ["Basic", row.basic],
                ["Allowances", row.allowances],
                ["Gross", row.gross],
              ].map(([label, value]) => (
                <div
                  key={String(label)}
                  className="rounded-xl bg-white px-2.5 py-2 ring-1 ring-black/5 dark:bg-zinc-800 dark:ring-white/10"
                >
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-black/40 dark:text-zinc-500">
                    {label}
                  </div>
                  <div className="mt-0.5 truncate text-[12.5px] font-medium text-black dark:text-zinc-100">
                    {value}
                  </div>
                </div>
              ))}
            </div>
          </article>
        ))}
        <div className="rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-3 text-[12px] font-semibold text-black dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100">
          {totals.label} · Basic {totals.basic} · Allowances {totals.allowances} · Gross{" "}
          {totals.gross} · Payable {totals.payable} · Settled {totals.settled}
        </div>
      </div>

      <div
        data-payroll-register-table
        className="mobile-scrollbar-none hidden h-auto max-h-none min-h-min w-full shrink-0 overflow-x-auto overflow-y-visible rounded-lg border border-[#E5E5E5] md:block dark:border-white/10"
      >
        <table className="h-auto w-full min-w-[960px] border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#F4F4F5] dark:border-white/10 dark:bg-zinc-800/80">
              {[
                "ID",
                "Name",
                "Role",
                "Dept",
                "Attn",
                "Basic",
                "Allowances",
                "Gross",
                "Payable",
                "Status",
              ].map((header, index) => (
                <th
                  key={header}
                  className={cn(
                    "whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-300",
                    moneyCols.has(index) && "text-right",
                  )}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className="border-b border-[#F0F0F0] last:border-0 dark:border-white/5"
              >
                <td className="whitespace-nowrap px-3 py-2.5 font-mono text-black/80 dark:text-zinc-200">
                  {row.id}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 font-medium text-black dark:text-zinc-100">
                  {row.name}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-black/80 dark:text-zinc-200">
                  {row.role}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-black/80 dark:text-zinc-200">
                  {row.dept}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-black/80 dark:text-zinc-200">
                  {row.attendance}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-black dark:text-zinc-100">
                  {row.basic}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-black dark:text-zinc-100">
                  {row.allowances}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-black dark:text-zinc-100">
                  {row.gross}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold text-black dark:text-zinc-100">
                  {row.payable}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5">
                  <PayrollStatusBadge status={row.status} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-[#E5E5E5] bg-[#FAFAFA] text-[12px] font-semibold text-black dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100">
              <td className="px-3 py-3" colSpan={5}>
                {totals.label} · Settled {totals.settled}
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-right font-mono">{totals.basic}</td>
              <td className="whitespace-nowrap px-3 py-3 text-right font-mono">
                {totals.allowances}
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-right font-mono">{totals.gross}</td>
              <td className="whitespace-nowrap px-3 py-3 text-right font-mono">{totals.payable}</td>
              <td className="px-3 py-3" />
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}

export function SalaryReport() {
  const { staff, setStaff, academicYear, schoolDetails, activeDepartments, activeRoles } =
    useTenantStore();
  const { disbursements } = useDisbursements();
  const currency = useOrgCurrency();
  const schoolName = schoolDetails.name || "School";
  const [payrollMonth, setPayrollMonth] = useState(currentPayrollMonth);
  const [payrollPdfMode, setPayrollPdfMode] = useState<"pdf" | "print" | null>(null);

  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("active");
  const [payableQuery, setPayableQuery] = useState("");
  const isCurrentPayrollMonth = payrollMonth === currentPayrollMonth();
  const payrollMonthLabel = formatPayrollMonthLabel(payrollMonth);

  // Align salary history with Cleared Made Payments (fixes stale Queued rows).
  useEffect(() => {
    const clearedSalary = disbursements.filter(
      (row) => isSalaryDisbursement(row) && isClearedDisbursement(row),
    );
    if (!clearedSalary.length) return;

    setStaff((prev) => {
      let dirty = false;
      const next = prev.map((member) => {
        let updated = member;
        for (const row of clearedSalary) {
          const matchesId = row.staffId && member.id === row.staffId;
          const matchesName =
            !row.staffId &&
            member.name.trim().toLowerCase() === (row.payee || "").trim().toLowerCase();
          if (!matchesId && !matchesName) continue;
          const synced = syncStaffSalaryHistoryStatus(updated, {
            amount: row.amount,
            status: "Cleared",
            month: salaryMonthFromDisbursementDesc(row.desc),
            paidAt: (row.time || "").slice(0, 10),
          });
          if (synced !== updated) {
            updated = synced;
            dirty = true;
          }
        }
        if (updated !== member) void apiUpsertStaff(updated).catch(() => {});
        return updated;
      });
      return dirty ? next : prev;
    });
  }, [disbursements, setStaff]);

  const monthStaff = useMemo(() => staff.filter((s) => !isRecordDeleted(s.deletedAt)), [staff]);
  const departmentOptions = useMemo(
    () => staffDepartmentFilterOptions(activeDepartments, monthStaff),
    [activeDepartments, monthStaff],
  );
  const roleOptions = useMemo(
    () => staffRoleFilterOptions(activeRoles, monthStaff),
    [activeRoles, monthStaff],
  );

  const payrollFiltersActive =
    Boolean(query.trim()) || department !== "all" || role !== "all" || status !== "active";

  const filteredStaff = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...monthStaff]
      .filter((s) => {
        if (status === "active" && !s.active) return false;
        if (status === "inactive" && s.active) return false;
        if (!staffDeptMatchesFilter(s.dept, department)) return false;
        if (!staffRoleMatchesFilter(s.role, role)) return false;
        if (!q) return true;
        const pay = staffPayableSalary(s, payrollMonth);
        const haystack = [
          s.id,
          s.name,
          s.role,
          s.dept,
          String(s.basicSalary),
          String(s.additionalAllowances),
          String(pay.gross),
          String(pay.payable),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [monthStaff, query, department, role, status, payrollMonth]);

  const monthPayrollRows = useMemo(
    () =>
      monthStaff.map((s) => {
        const pay = staffPayableSalary(s, payrollMonth);
        return {
          staff: s,
          gross: pay.gross,
          payable: pay.payable,
        };
      }),
    [monthStaff, payrollMonth],
  );

  const payrollRows = useMemo(
    () =>
      filteredStaff.map((s) => {
        const pay = staffPayableSalary(s, payrollMonth);
        return {
          staff: s,
          gross: pay.gross,
          payable: pay.payable,
          attendance: pay.attendance,
          attendanceLabel: pay.attendance
            ? `${pay.payableDays}/${pay.attendance.workingDays} payable${
                (pay.attendance.paidLeaveDays || 0) > 0 || (pay.attendance.unpaidLeaveDays || 0) > 0
                  ? ` · ${pay.attendance.paidLeaveDays || 0} paid / ${pay.attendance.unpaidLeaveDays || 0} unpaid leave`
                  : ""
              }`
            : "—",
        };
      }),
    [filteredStaff, payrollMonth],
  );

  const totalBasic = payrollRows.reduce(
    (sum, row) => sum + payrollSafeSalaryAmount(row.staff.basicSalary, currency),
    0,
  );
  const totalAllowances = payrollRows.reduce(
    (sum, row) => sum + payrollSafeSalaryAmount(row.staff.additionalAllowances, currency),
    0,
  );
  const totalGross = payrollRows.reduce((sum, row) => sum + row.gross, 0);
  const totalPayable = payrollRows.reduce((sum, row) => sum + row.payable, 0);
  const overflowStaff = monthStaff.filter((s) => staffPayrollSalaryParts(s, currency).overflow);
  const salaryMaxLabel = formatMoney(staffSalaryLimits(currency).max, currency);
  const monthGross = monthPayrollRows.reduce((sum, row) => sum + row.gross, 0);
  const monthPayable = monthPayrollRows.reduce((sum, row) => sum + row.payable, 0);

  /** Unpaid staff for the selected month, using the same Payroll Register filters. */
  const salaryPayables = useMemo(() => {
    return filteredStaff
      .map((s) => {
        const pay = staffPayableSalary(s, payrollMonth);
        const paid = salaryPaidAmountForMonth(s.salaryHistory, payrollMonth);
        const outstanding = Math.max(0, pay.payable - paid);
        return {
          id: s.id,
          payee: s.name,
          amount: outstanding,
        };
      })
      .filter((row) => row.amount > 0)
      .sort((a, b) => a.payee.localeCompare(b.payee));
  }, [filteredStaff, payrollMonth]);

  const filteredPayables = useMemo(() => {
    const q = payableQuery.trim().toLowerCase();
    if (!q) return salaryPayables;
    return salaryPayables.filter((item) => {
      const haystack = [item.payee, String(item.amount), formatAmount(item.amount)]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [salaryPayables, payableQuery]);

  const salaryPayableAmount = filteredPayables.reduce((sum, item) => sum + item.amount, 0);

  const monthSalaryHistory = useMemo(() => {
    const rows: Array<{
      id: string;
      staffId: string;
      staffName: string;
      paidAt: string;
      month: string | null;
      description: string;
      mode: string;
      amount: number;
      status: string;
    }> = [];
    for (const member of staff) {
      if (isRecordDeleted(member.deletedAt)) continue;
      for (const entry of member.salaryHistory ?? []) {
        const month = salaryHistoryPayrollMonth(entry);
        if (month !== payrollMonth) continue;
        rows.push({
          id: entry.id,
          staffId: member.id,
          staffName: member.name,
          paidAt: entry.paidAt,
          month,
          description: entry.description,
          mode: entry.mode,
          amount: entry.amount,
          status: entry.status,
        });
      }
    }
    return rows.sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt)));
  }, [staff, payrollMonth]);

  const historyPaidTotal = monthSalaryHistory.reduce((sum, row) => sum + row.amount, 0);

  const paidThisMonthCount = useMemo(
    () =>
      filteredStaff.filter((s) => {
        const pay = staffPayableSalary(s, payrollMonth);
        return isSalaryMonthSettled(s.salaryHistory, payrollMonth, pay.payable);
      }).length,
    [filteredStaff, payrollMonth],
  );

  const monthSettledCount = useMemo(
    () =>
      monthStaff.filter((s) => {
        const pay = staffPayableSalary(s, payrollMonth);
        return isSalaryMonthSettled(s.salaryHistory, payrollMonth, pay.payable);
      }).length,
    [monthStaff, payrollMonth],
  );

  const payrollTableRows = payrollRows.map(({ staff: s, gross, payable, attendanceLabel }) => {
    const monthStatus = staffPayrollMonthStatus(s, payrollMonth);
    return {
      id: s.id,
      name: s.name,
      role: s.role,
      dept: s.dept,
      attendance: attendanceLabel,
      basic: flaggedSalaryCell(s.basicSalary, currency),
      allowances: flaggedSalaryCell(s.additionalAllowances, currency),
      gross: formatMoney(gross),
      payable: formatMoney(payable),
      status: monthStatus === "No due" ? "—" : monthStatus,
    };
  });

  const payableRows = filteredPayables.map((item) => [item.payee, formatMoney(item.amount)]);
  const historyRows = monthSalaryHistory.map((row) => [
    formatEventDateTime(row.paidAt),
    row.staffName,
    row.month ? formatPayrollMonthLabel(row.month) : "—",
    row.mode,
    formatMoney(row.amount),
    row.status,
  ]);

  const deptSegments = useMemo(
    () =>
      Array.from(
        payrollRows.reduce((map, row) => {
          map.set(row.staff.dept, (map.get(row.staff.dept) ?? 0) + row.payable);
          return map;
        }, new Map<string, number>()),
      ).map(([label, value]) => ({ label, value })),
    [payrollRows],
  );

  const clearPayrollFilters = () => {
    setQuery("");
    setDepartment("all");
    setRole("all");
    setStatus("active");
  };

  const payrollRegisterActionClass =
    "inline-grid h-8 w-8 place-items-center rounded-full border border-[#E5E5E5] text-black/55 transition-colors hover:border-black hover:bg-[#F4F4F5] hover:text-black dark:border-white/15 dark:text-zinc-400 dark:hover:border-white/35 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";

  const buildPayrollShareText = () => {
    const lines = [
      `${schoolName} · Payroll Register`,
      `Month: ${payrollMonthLabel} (${payrollMonth})`,
      `AY: ${academicYear}`,
      `Staff shown: ${filteredStaff.length}`,
      `Gross: ${formatMoney(totalGross)}`,
      `Payable: ${formatMoney(totalPayable)}`,
      `Settled: ${paidThisMonthCount}/${filteredStaff.length}`,
      "",
      ...payrollRows.slice(0, 12).map(({ staff: s, payable }) => {
        const monthStatus = staffPayrollMonthStatus(s, payrollMonth);
        return `• ${s.name} · ${s.role} · ${formatMoney(payable)} · ${
          monthStatus === "No due" ? "—" : monthStatus
        }`;
      }),
    ];
    if (payrollRows.length > 12) {
      lines.push(`…and ${payrollRows.length - 12} more`);
    }
    return lines.join("\n");
  };

  const sharePayrollRegister = async () => {
    if (!payrollRows.length) {
      toast.error("Nothing to share · no staff in this view");
      return;
    }
    const text = buildPayrollShareText();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Payroll Register · ${payrollMonthLabel}`,
          text,
        });
        toast.success("Payroll register shared");
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Payroll summary copied", {
        description: "Paste into any app to share",
      });
    } catch {
      toast.error("Could not share payroll register");
    }
  };

  const whatsappPayrollRegister = () => {
    if (!payrollRows.length) {
      toast.error("Nothing to share · no staff in this view");
      return;
    }
    const text = buildPayrollShareText();
    if (openWhatsAppShare(text)) {
      toast.success("Opening WhatsApp", {
        description: "Payroll summary ready to send",
      });
      return;
    }
    void navigator.clipboard.writeText(text).then(
      () =>
        toast.success("Copied for WhatsApp", {
          description: "Paste into WhatsApp if the app did not open",
        }),
      () => toast.error("Could not copy · WhatsApp did not open"),
    );
  };

  const salaryReportPdfHeaders = [
    "ID",
    "Name",
    "Role",
    "Dept",
    "Attn",
    "Basic",
    "Allow.",
    "Gross",
    "Payable",
    "Status",
  ] as const;

  const buildSalaryReportPdfRows = () =>
    payrollRows.map(({ staff: s, gross, payable, attendanceLabel }) => {
      const monthStatus = staffPayrollMonthStatus(s, payrollMonth);
      return [
        s.id,
        s.name,
        s.role,
        s.dept,
        attendanceLabel,
        flaggedSalaryText(s.basicSalary, currency),
        flaggedSalaryText(s.additionalAllowances, currency),
        formatAmount(gross),
        formatAmount(payable),
        monthStatus === "No due" ? "—" : monthStatus,
      ];
    });

  const salaryReportPdfSummary = () => [
    { label: "Staff", value: String(monthStaff.length) },
    { label: "Gross Payroll", value: formatMoneyPdf(monthGross) },
    { label: "Attendance Payable", value: formatMoneyPdf(monthPayable) },
    { label: "Settled", value: `${monthSettledCount}/${monthStaff.length}` },
  ];

  const handleCsv = () => {
    downloadCsv(
      reportDownloadName("salary-report", "csv", schoolName, academicYear, { name: payrollMonth }),
      [
        "Staff ID",
        "Name",
        "Role",
        "Department",
        "Attendance",
        "Basic",
        "Allowances",
        "Gross",
        "Payable",
        "Status",
        "Month",
        "Salary check",
      ],
      payrollRows.map(({ staff: s, gross, payable, attendanceLabel }) => {
        const monthStatus = staffPayrollMonthStatus(s, payrollMonth);
        const parts = staffPayrollSalaryParts(s, currency);
        return [
          s.id,
          s.name,
          s.role,
          s.dept,
          attendanceLabel,
          parts.basic,
          parts.allowances,
          gross,
          payable,
          monthStatus === "No due" ? "—" : monthStatus,
          payrollMonth,
          parts.overflow ? "Flagged · amount above monthly maximum" : "OK",
        ];
      }),
    );
    toast.success("Salary report exported", { description: "CSV download started" });
  };

  const handlePdf = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("salary-report", "pdf", schoolName, academicYear, {
        name: payrollMonth,
      }),
      title: `Salary Report · ${payrollMonthLabel}`,
      subtitle: `${schoolName} · ${academicYear} · ${payrollMonth}`,
      headers: [...salaryReportPdfHeaders],
      rows: buildSalaryReportPdfRows(),
      summaryItems: salaryReportPdfSummary(),
      emptyMessage: "No staff on payroll for this month",
      landscape,
    });
    toast.success("Salary report PDF downloaded");
  };

  const handlePrint = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("salary-report", "pdf", schoolName, academicYear, {
        name: payrollMonth,
      }),
      title: `Salary Report · ${payrollMonthLabel}`,
      subtitle: `${schoolName} · ${academicYear} · ${payrollMonth}`,
      headers: [...salaryReportPdfHeaders],
      rows: buildSalaryReportPdfRows(),
      summaryItems: salaryReportPdfSummary(),
      emptyMessage: "No staff on payroll for this month",
      landscape,
      action: "print",
    });
    toast.success("Print dialog opened");
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <OrganicCard tone="white" cornerSide="tr" padded className="shrink-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-title text-slate-900 dark:text-zinc-50">Salary Report</div>
            <p className="mt-1 text-[12px] text-black/55">
              Monthly payroll · present + paid leave adjust payable · {academicYear}
            </p>
            <div className="mt-3 inline-flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#0F766E] px-3 py-1 text-[12px] font-semibold text-white">
                {payrollMonthLabel}
              </span>
              <span className="font-mono text-[11px] text-black/45">{payrollMonth}</span>
              {isCurrentPayrollMonth ? (
                <span className="rounded-full bg-[#CCFBF1] px-2.5 py-1 text-[10px] font-semibold text-[#0F766E]">
                  Current month
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setPayrollMonth(currentPayrollMonth())}
                  className="text-[11px] font-semibold text-[#0F766E] hover:underline"
                >
                  Jump to current
                </button>
              )}
            </div>
          </div>
          <div className="flex w-full min-w-0 flex-wrap items-end gap-2 lg:max-w-[min(100%,42rem)] lg:justify-end">
            <div className="min-w-[9.5rem] flex-1 basis-[9.5rem] sm:max-w-[11.5rem] sm:flex-none">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-black/45">
                Payroll month
              </div>
              <MonthPicker
                value={payrollMonth}
                onChange={(month) => setPayrollMonth(month || currentPayrollMonth())}
                allowClear={false}
                placeholder="Select month"
                className="h-10 w-full"
              />
            </div>
            <ExportActions
              onCsv={handleCsv}
              onPdf={handlePdf}
              onPrint={handlePrint}
              confirmTitle="Salary Report"
              className="min-w-[16rem] flex-1 basis-[16rem] grid-cols-3 sm:max-w-none lg:flex-none"
            />
            <ReportPdfLayoutDialog
              open={Boolean(payrollPdfMode)}
              mode={payrollPdfMode}
              reportLabel="Payroll Register"
              defaultOrientation="landscape"
              onOpenChange={(next) => {
                if (!next) setPayrollPdfMode(null);
              }}
              onConfirm={(orientation) => {
                const landscape = orientation === "landscape";
                if (payrollPdfMode === "print") handlePrint(landscape);
                else handlePdf(landscape);
                setPayrollPdfMode(null);
              }}
            />
          </div>
        </div>
        <SummaryStrip
          items={[
            { label: "Staff", value: String(monthStaff.length) },
            { label: "Gross Payroll", value: formatMoney(monthGross) },
            {
              label: "Attendance Payable",
              value: formatMoney(monthPayable),
              accent: true,
            },
            {
              label: "Settled",
              value: `${monthSettledCount}/${monthStaff.length}`,
            },
          ]}
        />
        {overflowStaff.length > 0 ? (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100">
            {overflowStaff.length} staff{" "}
            {overflowStaff.length === 1 ? "record has" : "records have"} salary amounts above the{" "}
            {salaryMaxLabel} monthly maximum. Those amounts are flagged and excluded from Gross and
            Payable until they are corrected on the staff profile.
          </p>
        ) : null}
      </OrganicCard>

      <div className="flex flex-col gap-4 sm:gap-5">
        <OrganicCard
          tone="white"
          cornerSide="tl"
          padded
          className="h-auto w-full shrink-0 overflow-visible"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-title text-slate-900 dark:text-zinc-50">Payroll Register</div>
                <span className="rounded-full bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] ring-1 ring-[#0F766E]/15">
                  {payrollMonthLabel}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-black/55">
                {filteredStaff.length} of {monthStaff.length} staff · salary month {payrollMonth} ·
                payable = gross × ((days present + paid leave) ÷ working days)
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              {(query || department !== "all" || role !== "all" || status !== "active") && (
                <button
                  type="button"
                  onClick={clearPayrollFilters}
                  className="mr-1 text-[11px] font-semibold text-[#0F766E] hover:underline"
                >
                  Clear filters
                </button>
              )}
              <button
                type="button"
                onClick={() => void sharePayrollRegister()}
                aria-label="Share payroll register"
                title="Share"
                className={payrollRegisterActionClass}
              >
                <Share2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  void refreshSessionPdfCredit();
                  setPayrollPdfMode("print");
                }}
                aria-label="Print payroll register"
                title="Print"
                className={payrollRegisterActionClass}
              >
                <Printer className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  void refreshSessionPdfCredit();
                  setPayrollPdfMode("pdf");
                }}
                aria-label="Download payroll register"
                title="Download"
                className={payrollRegisterActionClass}
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={whatsappPayrollRegister}
                aria-label="WhatsApp payroll register"
                title="WhatsApp"
                className={whatsappIconBtnClass}
              >
                <WhatsAppIcon />
              </button>
            </div>
          </div>

          <div className="mt-4 -mx-1 overflow-x-auto px-1 pb-0.5 lg:overflow-x-visible">
            <div className="flex min-w-0 flex-nowrap items-center gap-2 sm:flex-wrap lg:flex-nowrap">
              <div className="min-w-[14rem] flex-1 basis-[14rem]">
                <ReportSearchInput
                  value={query}
                  onChange={setQuery}
                  placeholder="Search staff, role, department…"
                  inputClassName="rounded-full"
                />
              </div>
              <div className="w-[9.5rem] shrink-0">
                <ReportFilterSelect
                  value={department}
                  onChange={setDepartment}
                  placeholder="All departments"
                  options={departmentOptions}
                  className="rounded-full"
                />
              </div>
              <div className="w-[9.5rem] shrink-0">
                <ReportFilterSelect
                  value={role}
                  onChange={setRole}
                  placeholder="All roles"
                  options={roleOptions}
                  className="rounded-full"
                />
              </div>
              <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                <SelectTrigger
                  className={cn(
                    "h-10 w-[8.75rem] shrink-0 rounded-full border border-[#E5E5E5] bg-white shadow-none",
                    "focus:border-[#E5E5E5] focus:ring-1 focus:ring-[#0F766E]/25",
                    "dark:border-white/10 dark:bg-zinc-900",
                  )}
                >
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All status</SelectItem>
                  <SelectItem value="active">Active only</SelectItem>
                  <SelectItem value="inactive">Inactive only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div data-payroll-register-list className="mt-4 h-auto max-h-none min-h-min overflow-visible">
            {payrollTableRows.length === 0 ? (
              <div className="flex items-center justify-center rounded-lg border border-dashed border-black/15 px-4 py-8 text-center text-[12px] text-black/55">
                {monthStaff.length === 0
                  ? "No staff on payroll"
                  : "No staff match your search or filters"}
              </div>
            ) : (
              <PayrollRegisterTable
                rows={payrollTableRows}
                totals={{
                  label: `${payrollFiltersActive ? "Filtered totals" : "Totals"} · ${payrollMonthLabel}`,
                  basic: formatMoney(totalBasic),
                  allowances: formatMoney(totalAllowances),
                  gross: formatMoney(totalGross),
                  payable: formatMoney(totalPayable),
                  settled: `${paidThisMonthCount}/${filteredStaff.length}`,
                }}
              />
            )}
          </div>
        </OrganicCard>

        <OrganicCard tone="white" cornerSide="tr" padded className="w-full shrink-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-title text-slate-900 dark:text-zinc-50">
                Open Salary Obligations
              </div>
              <p className="mt-1 text-[12px] text-black/55">
                {filteredPayables.length} of {salaryPayables.length} unpaid for {payrollMonthLabel} ·
                matching payroll register filters
                {salaryPayableAmount > 0 ? ` · ${formatMoney(salaryPayableAmount)}` : ""}
              </p>
            </div>
            {payableQuery && (
              <button
                type="button"
                onClick={() => setPayableQuery("")}
                className="text-[11px] font-semibold text-[#0F766E] hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          <div className="mt-4">
            <ReportSearchInput
              value={payableQuery}
              onChange={setPayableQuery}
              placeholder="Search obligation…"
            />
          </div>

          {payableRows.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-black/15 px-4 py-6 text-center text-[12px] text-black/55">
              {salaryPayables.length === 0
                ? filteredStaff.length === 0
                  ? "No staff match the payroll register filters"
                  : `No open salary obligations for ${payrollMonthLabel}`
                : "No obligations match your search"}
            </div>
          ) : (
            <ReportTable
              headers={["Obligation", "Amount"]}
              rows={payableRows}
              className="w-full"
            />
          )}
        </OrganicCard>

        {deptSegments.length > 0 && (
          <FinanceBarCard
            title="Payable by Department"
            cornerSide="br"
            fill="#0F766E"
            segments={deptSegments}
            className="w-full sm:min-h-[220px]"
          />
        )}
      </div>

      <OrganicCard tone="white" cornerSide="bl" padded className="shrink-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-title text-slate-900 dark:text-zinc-50">
              Salary Payment History
            </div>
            <p className="mt-1 text-[12px] text-black/55">
              Disbursements for {payrollMonthLabel} · {monthSalaryHistory.length} shown
              {historyPaidTotal > 0 ? ` · ${formatMoney(historyPaidTotal)} total` : ""}
            </p>
          </div>
        </div>

        {historyRows.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-black/15 px-4 py-8 text-center text-[12px] text-black/55">
            No salary payments recorded for {payrollMonthLabel}. Confirm payments from Finance →
            Make Payment.
          </div>
        ) : (
          <ReportTable
            headers={["Date", "Staff", "Payroll month", "Mode", "Amount", "Status"]}
            rows={historyRows}
            className="mt-4"
          />
        )}
      </OrganicCard>
    </div>
  );
}

type DayBookEntry = {
  id: string;
  time: string;
  paidAt: string;
  particular: string;
  account: string;
  mode: string;
  type: "Receipt" | "Payment";
  /** Payments keep Queued vs Cleared; receipts are always Complete. */
  status: "Complete" | "Cleared" | "Queued";
  amount: number;
  narration?: string;
};

function dayBookTypeLabel(entry: DayBookEntry): string {
  return entry.status === "Queued" ? "Payment · Queued" : entry.type;
}

function isDayBookCashEntry(entry: DayBookEntry): boolean {
  return entry.status !== "Queued";
}

const DAY_BOOK_MODE_FILTERS = ["Bank", "Cash", "Both"] as const;
type DayBookModeFilter = (typeof DAY_BOOK_MODE_FILTERS)[number];

/** Map stored payment modes onto the Day Book filter buckets: Bank, Cash, Both. */
function dayBookModeBucket(mode: string): DayBookModeFilter {
  const value = mode.trim().toLowerCase();
  if (value === "cash") return "Cash";
  if (value === "both") return "Both";
  return "Bank";
}

function DayBookTypeCell({ entry }: { entry: DayBookEntry }) {
  if (entry.status !== "Queued") return <>{entry.type}</>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span>Payment</span>
      <span className="rounded-full bg-black/8 px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wider text-black/55 dark:bg-white/10 dark:text-zinc-400">
        Queued
      </span>
    </span>
  );
}

/** Cash-book reports keep receipts and payments inside the active academic year dates. */
function financeStampInAcademicYear(time: string | undefined, academicYear: string): boolean {
  const year = academicYear.trim();
  if (!year || !parseAcademicYearBounds(year)) return true;
  const parsed = parseEventDate(time);
  if (!parsed) return false;
  return isoDateWithinAcademicYear(toSqlDateTime(parsed).slice(0, 10), year);
}

function DayBookEntryCards({ entries, footer }: { entries: DayBookEntry[]; footer?: ReactNode }) {
  return (
    <div className="mt-4 space-y-2.5 md:hidden">
      {entries.map((entry) => {
        const isReceipt = entry.type === "Receipt";
        const isQueued = entry.status === "Queued";
        return (
          <article
            key={`${entry.type}-${entry.id}`}
            className="rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-3.5 dark:border-white/10 dark:bg-zinc-900/50"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0F766E] ring-1 ring-[#0F766E]/20 dark:bg-zinc-800">
                    {entry.id || "—"}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                      isReceipt ? "bg-[#CCFBF1] text-[#0F766E]" : "bg-[#FFEDD5] text-[#C2410C]",
                    )}
                  >
                    {entry.type}
                  </span>
                  {isQueued ? (
                    <span className="rounded-full bg-black/8 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-black/55 dark:bg-white/10 dark:text-zinc-400">
                      Queued
                    </span>
                  ) : null}
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-black/55 ring-1 ring-black/5 dark:bg-zinc-800 dark:text-zinc-400">
                    {entry.mode}
                  </span>
                </div>
                <p className="mt-2 text-[13px] font-semibold leading-snug text-black dark:text-zinc-100">
                  {entry.particular || "—"}
                </p>
                <p className="mt-1 text-[11px] text-black/50 dark:text-zinc-400">
                  {entry.account}
                  {entry.time ? ` · ${entry.time}` : ""}
                </p>
                {entry.narration?.trim() ? (
                  <p className="mt-1 line-clamp-2 text-[11px] text-black/40 dark:text-zinc-500">
                    <span className="font-medium text-black/50 dark:text-zinc-400">
                      Narration ·{" "}
                    </span>
                    {entry.narration}
                  </p>
                ) : null}
              </div>
              <div
                className={cn(
                  "shrink-0 text-right font-mono text-[13px] font-semibold",
                  isReceipt
                    ? "text-[#0F766E]"
                    : isQueued
                      ? "text-black/45 dark:text-zinc-400"
                      : "text-[#C2410C]",
                )}
              >
                {isReceipt ? "+" : "−"}
                {formatMoney(entry.amount)}
                {isQueued ? (
                  <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-black/40">
                    Held
                  </div>
                ) : null}
              </div>
            </div>
          </article>
        );
      })}
      {footer ? (
        <div className="rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-3 text-[12px] font-semibold text-black dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export function DayBookReport() {
  const { activePayments: payments, academicYear, schoolDetails } = useTenantStore();
  const { disbursements } = useDisbursements();
  const schoolName = schoolDetails.name || "School";

  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<PaymentPeriod>("today");
  const [customRange, setCustomRange] = useState<CustomDateRange>({ from: "", to: "" });
  const [entryType, setEntryType] = useState<"all" | "Receipt" | "Payment">("all");
  const [mode, setMode] = useState("all");

  const entries = useMemo<DayBookEntry[]>(() => {
    const receipts: DayBookEntry[] = payments
      .filter((p) => financeStampInAcademicYear(p.time, academicYear))
      .map((p) => ({
        id: p.id,
        time: formatEventDateTime(p.time),
        paidAt: p.time,
        particular: p.name,
        account: p.cat,
        mode: p.mode,
        type: "Receipt",
        status: "Complete",
        amount: p.amount,
        narration: p.narration,
      }));

    const outflows: DayBookEntry[] = disbursements
      .filter((e) => financeStampInAcademicYear(e.time, academicYear))
      .map((e) => ({
        id: e.id || "",
        time: formatEventDateTime(e.time),
        paidAt: e.time || "",
        particular: e.payee,
        account: e.payeeType ? normalizePayeeType(e.payeeType) : "Expense",
        mode: e.mode || "Bank",
        type: "Payment" as const,
        status: isQueuedDisbursement(e) ? "Queued" : "Cleared",
        amount: e.amount,
        narration: e.desc,
      }));

    return [...receipts, ...outflows].sort((a, b) =>
      (b.paidAt || "").localeCompare(a.paidAt || ""),
    );
  }, [payments, disbursements, academicYear]);

  const customRangeIncomplete = isCustomPeriodIncomplete(period, customRange);

  const filtered = useMemo(() => {
    if (customRangeIncomplete) return [];
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (!timestampMatchesPeriod(e.paidAt, period, customRange)) return false;
      if (entryType !== "all" && e.type !== entryType) return false;
      if (mode !== "all" && dayBookModeBucket(e.mode) !== mode) return false;
      if (!q) return true;
      const haystack = [
        e.id,
        e.time,
        e.particular,
        e.account,
        e.mode,
        e.type,
        e.status,
        e.narration ?? "",
        String(e.amount),
        formatAmount(e.amount),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [entries, query, period, customRange, customRangeIncomplete, entryType, mode]);

  const cashFiltered = filtered.filter(isDayBookCashEntry);
  const totalReceipts = cashFiltered
    .filter((e) => e.type === "Receipt")
    .reduce((sum, e) => sum + e.amount, 0);
  const totalPayments = cashFiltered
    .filter((e) => e.type === "Payment")
    .reduce((sum, e) => sum + e.amount, 0);
  const heldPayments = filtered
    .filter((e) => e.status === "Queued")
    .reduce((sum, e) => sum + e.amount, 0);
  const net = totalReceipts - totalPayments;

  const tableRows = filtered.map((e) => {
    const narration = e.narration?.trim() || "";
    return [
      e.id,
      e.time,
      e.particular,
      narration ? (
        <span
          key={`${e.type}-${e.id}-narration`}
          className="block max-w-[220px] truncate"
          title={narration}
        >
          {narration}
        </span>
      ) : (
        "—"
      ),
      e.account,
      e.mode,
      <DayBookTypeCell key={`${e.type}-${e.id}-type`} entry={e} />,
      e.type === "Receipt" ? formatMoney(e.amount) : "—",
      e.type === "Payment" ? (
        <span
          key={`${e.type}-${e.id}-amount`}
          className={e.status === "Queued" ? "text-black/45 dark:text-zinc-400" : undefined}
        >
          {formatMoney(e.amount)}
          {e.status === "Queued" ? (
            <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wider text-black/40">
              Held
            </span>
          ) : null}
        </span>
      ) : (
        "—"
      ),
    ];
  });

  const dayBookPdfHeaders = [
    "Voucher",
    "Date/Time",
    "Particulars",
    "Narration",
    "Account",
    "Mode",
    "Type",
    moneyColumnLabel("Receipt", { pdf: true }),
    moneyColumnLabel("Payment", { pdf: true }),
  ] as const;

  const formatDayBookPdfAmount = (value: number) => (value > 0 ? formatAmount(value) : "-");

  const buildDayBookPdfRows = () =>
    filtered.map((entry) => [
      entry.id,
      entry.time,
      truncatePdfCell(entry.particular, 72),
      truncatePdfCell(entry.narration?.trim() || "—", 88),
      entry.account,
      entry.mode,
      dayBookTypeLabel(entry),
      entry.type === "Receipt" ? formatDayBookPdfAmount(entry.amount) : "-",
      entry.type === "Payment" ? formatDayBookPdfAmount(entry.amount) : "-",
    ]);

  const dayBookPdfSummary = () => [
    { label: "Total Receipts", value: formatMoneyPdf(totalReceipts) },
    { label: "Total Payments", value: formatMoneyPdf(totalPayments) },
    ...(heldPayments > 0 ? [{ label: "Held (Queued)", value: formatMoneyPdf(heldPayments) }] : []),
    { label: "Net Movement", value: formatMoneyPdf(net) },
  ];

  const periodLabel =
    DAY_BOOK_PERIOD_OPTIONS.find((option) => option.value === period)?.label ?? "Today";

  const clearFilters = () => {
    setQuery("");
    setPeriod("today");
    setCustomRange({ from: "", to: "" });
    setEntryType("all");
    setMode("all");
  };

  const handleCsv = () => {
    downloadCsv(
      reportDownloadName("day-book", "csv", schoolName, academicYear),
      [
        "Voucher",
        "Date/Time",
        "Particulars",
        "Account",
        "Mode",
        "Type",
        "Status",
        "Receipt",
        "Payment",
        "Narration",
      ],
      filtered.map((e) => [
        e.id,
        e.time,
        e.particular,
        e.account,
        e.mode,
        e.type,
        e.status,
        e.type === "Receipt" ? e.amount : "",
        e.type === "Payment" ? e.amount : "",
        e.narration ?? "",
      ]),
    );
    toast.success("Day book exported", { description: "CSV download started" });
  };

  const handlePdf = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("day-book", "pdf", schoolName, academicYear),
      title: "Day Book",
      subtitle: `${schoolName} · ${academicYear} · ${periodLabel}`,
      headers: [...dayBookPdfHeaders],
      rows: buildDayBookPdfRows(),
      summaryItems: dayBookPdfSummary(),
      emptyMessage: "No day book entries for this period",
      landscape,
    });
    toast.success("Day book PDF downloaded");
  };

  const handlePrint = (landscape: boolean) => {
    downloadTablePdf({
      filename: reportDownloadName("day-book", "pdf", schoolName, academicYear),
      title: "Day Book",
      subtitle: `${schoolName} · ${academicYear} · ${periodLabel}`,
      headers: [...dayBookPdfHeaders],
      rows: buildDayBookPdfRows(),
      summaryItems: dayBookPdfSummary(),
      emptyMessage: "No day book entries for this period",
      landscape,
      action: "print",
    });
    toast.success("Print dialog opened");
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <OrganicCard tone="white" cornerSide="tr" padded className="shrink-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-title text-slate-900 dark:text-zinc-50">Day Book</div>
            <p className="mt-1 text-[12px] text-black/55">
              Chronological cash book of receipts and payments · {academicYear}
            </p>
            <p className="mt-1 text-[12px] text-black/55">
              Queued (held) payments appear with a Queued label. Cash totals count Cleared payments
              only.
            </p>
          </div>
          <div className="w-full shrink-0 lg:w-auto lg:min-w-[260px]">
            <ExportActions
              onCsv={handleCsv}
              onPdf={handlePdf}
              onPrint={handlePrint}
              confirmTitle="Day Book"
            />
          </div>
        </div>
        <SummaryStrip
          items={[
            { label: "Total Receipts", value: formatMoney(totalReceipts) },
            { label: "Total Payments", value: formatMoney(totalPayments) },
            ...(heldPayments > 0
              ? [{ label: "Held (Queued)", value: formatMoney(heldPayments) }]
              : []),
            { label: "Net Movement", value: formatMoney(net), accent: true },
          ]}
        />
      </OrganicCard>

      <OrganicCard tone="white" cornerSide="bl" padded>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="text-title text-slate-900 dark:text-zinc-50">Day Book Entries</div>
            <p className="mt-1 text-[12px] text-black/55">
              {filtered.length} of {entries.length} entr{entries.length === 1 ? "y" : "ies"}
              {` · ${periodLabel}`}
              {heldPayments > 0 ? ` · ${formatMoney(heldPayments)} held, not in cash totals` : ""}
            </p>
          </div>
          {(query ||
            period !== "today" ||
            entryType !== "all" ||
            mode !== "all" ||
            Boolean(customRange.from || customRange.to)) && (
            <button
              type="button"
              onClick={clearFilters}
              className="shrink-0 text-[11px] font-semibold text-[#0F766E] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-4 -mx-1 overflow-x-auto px-1 pb-0.5">
          <div className="flex min-w-0 flex-nowrap items-center gap-2 sm:flex-wrap lg:flex-nowrap">
            <Select value={period} onValueChange={(value) => setPeriod(value as PaymentPeriod)}>
              <SelectTrigger
                className={cn(
                  "h-10 w-[8.25rem] shrink-0 rounded-full border border-[#E5E5E5] bg-white text-[13px] font-semibold shadow-none",
                  "focus:border-[#E5E5E5] focus:ring-1 focus:ring-[#0F766E]/25",
                  "dark:border-white/10 dark:bg-zinc-900",
                )}
              >
                <SelectValue placeholder="Period" />
              </SelectTrigger>
              <SelectContent>
                {DAY_BOOK_PERIOD_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={entryType} onValueChange={(v) => setEntryType(v as typeof entryType)}>
              <SelectTrigger
                className={cn(
                  "h-10 w-[8.75rem] shrink-0 rounded-full border border-[#E5E5E5] bg-white shadow-none",
                  "focus:border-[#E5E5E5] focus:ring-1 focus:ring-[#0F766E]/25",
                  "dark:border-white/10 dark:bg-zinc-900",
                )}
              >
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="Receipt">Receipts only</SelectItem>
                <SelectItem value="Payment">Payments only</SelectItem>
              </SelectContent>
            </Select>
            <div className="w-[8.75rem] shrink-0">
              <ReportFilterSelect
                value={mode}
                onChange={setMode}
                placeholder="All modes"
                options={[...DAY_BOOK_MODE_FILTERS]}
                className="rounded-full"
              />
            </div>
            <div className="min-w-[14rem] flex-1 basis-[14rem]">
              <ReportSearchInput
                value={query}
                onChange={setQuery}
                placeholder="Search voucher, particulars, account, narration…"
                inputClassName="rounded-full"
              />
            </div>
            {period === "custom" && (
              <>
                <DatePicker
                  value={customRange.from}
                  onChange={(from) => setCustomRange({ ...customRange, from })}
                  placeholder="From date"
                  valueFormat="iso"
                  variant="pill"
                  max={customRange.to || undefined}
                  quickPicks={[{ label: "Today", getDate: (t) => t }]}
                  className="h-10 w-[10.25rem] shrink-0 border border-[#E5E5E5] shadow-none dark:border-white/10"
                />
                <DatePicker
                  value={customRange.to}
                  onChange={(to) => setCustomRange({ ...customRange, to })}
                  placeholder="To date"
                  valueFormat="iso"
                  variant="pill"
                  min={customRange.from || undefined}
                  quickPicks={[{ label: "Today", getDate: (t) => t }]}
                  className="h-10 w-[10.25rem] shrink-0 border border-[#E5E5E5] shadow-none dark:border-white/10"
                />
              </>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-black/15 px-4 py-8 text-center text-[12px] text-black/55">
            {customRangeIncomplete
              ? "Pick from and to dates"
              : entries.length === 0
                ? "No day book entries yet"
                : "No entries match your search or filters"}
          </div>
        ) : (
          <>
            <DayBookEntryCards
              entries={filtered}
              footer={
                <>
                  Totals · Receipts {formatMoney(totalReceipts)} · Payments{" "}
                  {formatMoney(totalPayments)}
                  {heldPayments > 0 ? ` · Held ${formatMoney(heldPayments)}` : ""} · Net{" "}
                  {formatMoney(net)}
                </>
              }
            />
            <ReportTable
              mobileCards={false}
              className="hidden md:block"
              headers={[
                "Voucher",
                "Date / Time",
                "Particulars",
                "Narration",
                "Account",
                "Mode",
                "Type",
                "Receipt",
                "Payment",
              ]}
              rows={tableRows}
              footer={
                <div className="border-t border-[#E5E5E5] bg-[#FAFAFA] px-3 py-3 text-[12px] font-semibold text-black">
                  Totals · Receipts {formatMoney(totalReceipts)} · Payments{" "}
                  {formatMoney(totalPayments)}
                  {heldPayments > 0 ? ` · Held ${formatMoney(heldPayments)}` : ""} · Net{" "}
                  {formatMoney(net)}
                </div>
              }
            />
          </>
        )}
      </OrganicCard>
    </div>
  );
}

export function BankReconciliationReport() {
  const { activePayments: payments, academicYear, schoolDetails } = useTenantStore();
  const { disbursements } = useDisbursements();
  const schoolName = schoolDetails.name || "Silver Hills Global";

  // Receipts are AY-tagged; disbursements are not, so both sides also follow the
  // active academic-year dates. Branch scope comes from the campus workspace.
  const yearPayments = useMemo(
    () => payments.filter((p) => financeStampInAcademicYear(p.time, academicYear)),
    [payments, academicYear],
  );
  const yearDisbursements = useMemo(
    () => disbursements.filter((d) => financeStampInAcademicYear(d.time, academicYear)),
    [disbursements, academicYear],
  );

  const operationalTxns = useMemo<BankReconTxn[]>(() => {
    const receipts: BankReconTxn[] = [];
    for (const p of yearPayments) {
      const bankAmt = paymentBankAmount(p);
      if (bankAmt <= 0) continue;
      receipts.push({
        id: p.id,
        time: formatEventDateTime(p.time),
        rawTime: p.time,
        name: p.name,
        cat: p.cat,
        mode: p.mode,
        amount: bankAmt,
        kind: "Receipt",
      });
    }

    const outflows: BankReconTxn[] = [];
    for (const d of yearDisbursements) {
      if (!isClearedDisbursement(d)) continue;
      const bankAmt = paymentBankAmount({
        mode: d.mode || "Bank",
        amount: d.amount,
        narration: d.desc,
      });
      if (bankAmt <= 0) continue;
      outflows.push({
        id: d.id || `pay-${d.payee}-${d.amount}-${d.time || ""}`,
        time: formatEventDateTime(d.time),
        rawTime: d.time || "",
        name: d.payee,
        cat: d.payeeType ? normalizePayeeType(d.payeeType) : "Expense",
        mode: d.mode || "Bank",
        amount: -bankAmt,
        kind: "Payment",
      });
    }

    return [...receipts, ...outflows].sort((a, b) =>
      (b.rawTime || "").localeCompare(a.rawTime || ""),
    );
  }, [yearPayments, yearDisbursements]);

  const operationalIds = useMemo(
    () => new Set(operationalTxns.map((txn) => txn.id)),
    [operationalTxns],
  );

  const cashbookBank = useMemo(
    () => bankBalance(yearPayments, yearDisbursements),
    [yearPayments, yearDisbursements],
  );
  const cashPosition = useCashPosition(0, cashbookBank, true);
  const bookBalance = cashPosition.bank;
  const { extras: glExtras, ready: glExtrasReady } = useGlBankReconExtras(
    cashPosition.source === "gl",
    operationalIds,
  );

  const bankTxns = useMemo<BankReconTxn[]>(
    () =>
      [...operationalTxns, ...glExtras].sort((a, b) =>
        (b.rawTime || "").localeCompare(a.rawTime || ""),
      ),
    [operationalTxns, glExtras],
  );
  const listedNet = useMemo(() => listedBankNet(bankTxns), [bankTxns]);
  const booksGap = booksGapAmount(bookBalance, listedNet);
  const booksGapReady = cashPosition.ready && glExtrasReady;
  const showBooksGap = booksGapReady && Math.abs(booksGap) >= 0.5;

  // Cleared by default; uncleared receipts = deposits in transit,
  // uncleared payments = outstanding bank/UPI outflows.
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [statementInput, setStatementInput] = useState("");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("all");

  const modeOptions = useMemo(
    () => Array.from(new Set(bankTxns.map((t) => t.mode))).sort(),
    [bankTxns],
  );

  const isCleared = (id: string) => !pending.has(id);

  const toggleCleared = (id: string) => {
    setPending((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bankTxns.filter((t) => {
      if (mode !== "all" && t.mode !== mode) return false;
      if (!q) return true;
      const haystack = [t.id, t.voucher, t.time, t.name, t.cat, t.mode, t.kind, String(t.amount)]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [bankTxns, query, mode]);

  const clearedTotal = useMemo(
    () => bankTxns.filter((t) => isCleared(t.id)).reduce((s, t) => s + t.amount, 0),
    [bankTxns, pending],
  );
  const unclearedTxns = useMemo(
    () => bankTxns.filter((t) => !isCleared(t.id)),
    [bankTxns, pending],
  );
  const depositsInTransit = useMemo(
    () => unclearedTxns.filter((t) => t.kind === "Receipt").reduce((s, t) => s + t.amount, 0),
    [unclearedTxns],
  );
  const outstandingPayments = useMemo(
    () =>
      unclearedTxns.filter((t) => t.kind === "Payment").reduce((s, t) => s + Math.abs(t.amount), 0),
    [unclearedTxns],
  );
  const unclearedNet = depositsInTransit - outstandingPayments;
  const unclearedCount = unclearedTxns.length;
  const depositCount = unclearedTxns.filter((t) => t.kind === "Receipt").length;
  const outstandingCount = unclearedTxns.filter((t) => t.kind === "Payment").length;

  const statementEntered = statementInput.trim() !== "";
  const statementBalance = statementEntered ? Number(statementInput) || 0 : null;
  const adjustedBalance =
    statementBalance == null ? null : statementBalance + depositsInTransit - outstandingPayments;
  // Blank statement stays "not entered". Difference vs books remains visible from
  // the books gap until a statement closing balance is saved.
  const difference = adjustedBalance == null ? booksGap : bookBalance - adjustedBalance;
  const booksMatch = adjustedBalance != null && Math.abs(difference) < 0.5;
  const listedMatchesBooks = Math.abs(booksGap) < 0.5;
  const statementMatchesCleared =
    statementBalance != null && Math.abs(statementBalance - clearedTotal) < 0.5;
  const reconciled =
    statementEntered &&
    booksGapReady &&
    booksMatch &&
    listedMatchesBooks &&
    statementMatchesCleared;
  const statementBalanceLabel = statementEntered
    ? formatMoney(statementBalance ?? 0)
    : "Not entered";
  const adjustedBalanceLabel = adjustedBalance == null ? "—" : formatMoney(adjustedBalance);

  const markAllCleared = () => setPending(new Set());
  const resetStatement = () => {
    setPending(new Set());
    setStatementInput("");
  };

  const formatSignedInr = (amount: number) =>
    amount < 0 ? `−${formatMoney(Math.abs(amount))}` : formatMoney(amount);

  const reconStatementRows: (string | number)[][] = [
    ["Balance as per Bank Statement", statementBalanceLabel],
    [`Add: Deposits in transit (${depositCount})`, formatMoney(depositsInTransit)],
    [`Less: Outstanding payments (${outstandingCount})`, formatMoney(outstandingPayments)],
    ["Adjusted Balance (per Books)", adjustedBalanceLabel],
    ["Balance as per Books", formatMoney(bookBalance)],
    ["Unreconciled Difference", formatMoney(difference)],
  ];

  const txnPdfHeaders = [
    "Voucher",
    "Date / Time",
    "Account",
    "Type",
    "Mode",
    moneyColumnLabel("Amount", { pdf: true }),
  ] as const;

  const mapTxnPdfRow = (txn: BankReconTxn) => [
    bankReconVoucher(txn),
    pdfEventDateTime(txn.rawTime),
    truncatePdfCell(txn.name, 64),
    txn.kind,
    txn.mode,
    formatAmount(txn.amount),
  ];

  const txnPdfTotalRow = (items: BankReconTxn[]): TablePdfRichCell[] => {
    const total = items.reduce((sum, txn) => sum + txn.amount, 0);
    return [
      {
        content: `Total (${items.length})`,
        colSpan: 5,
        styles: { fontStyle: "bold" },
      },
      {
        content: formatAmount(total),
        styles: { fontStyle: "bold", halign: "right" },
      },
    ];
  };

  const bankReconPdfSummary = () => [
    {
      label: "Statement Balance",
      value: statementEntered ? formatMoneyPdf(statementBalance ?? 0) : "Not entered",
    },
    { label: "Cleared", value: formatMoneyPdf(clearedTotal) },
    { label: "Deposits in transit", value: formatMoneyPdf(depositsInTransit) },
    { label: "Outstanding payments", value: formatMoneyPdf(outstandingPayments) },
    { label: "Difference", value: formatMoneyPdf(difference) },
  ];

  const buildBankReconStatementPdfRows = () => {
    const totalFill: [number, number, number] = [241, 245, 249];
    const diffFill: [number, number, number] = reconciled ? [240, 253, 244] : [255, 247, 237];
    const diffText: [number, number, number] = reconciled ? [5, 150, 105] : [194, 65, 12];
    return [
      [
        "Balance as per Bank Statement",
        statementEntered ? formatMoneyPdf(statementBalance ?? 0) : "Not entered",
      ],
      [`Add: Deposits in transit (${depositCount})`, formatMoneyPdf(depositsInTransit)],
      [`Less: Outstanding payments (${outstandingCount})`, formatMoneyPdf(outstandingPayments)],
      [
        pdfStatementCell("Adjusted Balance (per Books)", {
          fontStyle: "bold",
          fillColor: totalFill,
        }),
        pdfStatementCell(adjustedBalance == null ? "—" : formatMoneyPdf(adjustedBalance), {
          fontStyle: "bold",
          fillColor: totalFill,
          halign: "right",
        }),
      ],
      ["Balance as per Books", formatMoneyPdf(bookBalance)],
      [
        pdfStatementCell("Unreconciled Difference", {
          fontStyle: "bold",
          fillColor: diffFill,
          textColor: diffText,
        }),
        pdfStatementCell(formatMoneyPdf(difference), {
          fontStyle: "bold",
          fillColor: diffFill,
          textColor: diffText,
          halign: "right",
        }),
      ],
    ];
  };

  const emitBankReconPdf = (action: "download" | "print" = "download", landscape = false) => {
    const cleared = bankTxns.filter((txn) => isCleared(txn.id));
    const unclearedReceipts = unclearedTxns.filter((txn) => txn.kind === "Receipt");
    const unclearedPayments = unclearedTxns.filter((txn) => txn.kind === "Payment");
    const schedule = (title: string, items: BankReconTxn[]) => ({
      title,
      headers: [...txnPdfHeaders],
      rows: items.length ? [...items.map(mapTxnPdfRow), txnPdfTotalRow(items)] : [],
      emptyMessage: "None",
    });

    downloadTablePdf({
      filename: reportDownloadName("bank-reconciliation", "pdf", schoolName, academicYear),
      title: "Bank Reconciliation Statement",
      subtitle: `${schoolName} | ${academicYear} | ${
        reconciled ? "Reconciled" : statementEntered ? "Out of balance" : "Not entered"
      }`,
      meta: `Generated ${formatNow({ dateStyle: "medium", timeStyle: "short" })}`,
      tableTitle: "Reconciliation",
      headers: ["Particulars", moneyColumnLabel("Amount", { pdf: true })],
      rows: buildBankReconStatementPdfRows(),
      summaryItems: bankReconPdfSummary(),
      summaryPlacement: "before",
      striped: false,
      landscape,
      appendTables: [
        ...(unclearedReceipts.length
          ? [schedule(`Deposits in Transit (${unclearedReceipts.length})`, unclearedReceipts)]
          : []),
        ...(unclearedPayments.length
          ? [
              schedule(
                `Outstanding Bank / UPI Payments (${unclearedPayments.length})`,
                unclearedPayments,
              ),
            ]
          : []),
        schedule(`Cleared Bank & UPI Items (${cleared.length})`, cleared),
      ],
      footer: reconciled
        ? "Adjusted balance matches Balance as per Books. Difference is nil."
        : !statementEntered
          ? `Statement closing balance was not entered. Difference vs books is ${formatMoneyPdf(Math.abs(difference))}.`
          : showBooksGap
            ? `Books differ from listed bank movements by ${formatMoneyPdf(Math.abs(booksGap))}. Opening balances, fund transfers, and other ledger postings can cause this gap.`
            : `Out of balance by ${formatMoneyPdf(Math.abs(difference))}. Review uncleared items and the statement closing balance until Adjusted Balance matches Balance as per Books.`,
      footerPlacement: "after-main",
      action,
    });
  };

  const handleCsv = () => {
    downloadCsv(
      reportDownloadName("bank-reconciliation", "csv", schoolName, academicYear),
      ["Voucher", "Date/Time", "Account", "Category", "Type", "Mode", "Amount (INR)", "Status"],
      bankTxns.map((t) => [
        bankReconVoucher(t),
        pdfEventDateTime(t.rawTime),
        t.name,
        t.cat,
        t.kind,
        t.mode,
        t.amount,
        isCleared(t.id) ? "Cleared" : "Uncleared",
      ]),
    );
    toast.success("Bank reconciliation exported", { description: "CSV download started" });
  };

  const handlePdf = (landscape: boolean) => {
    emitBankReconPdf("download", landscape);
    toast.success("Bank reconciliation PDF downloaded");
  };

  const handlePrint = (landscape: boolean) => {
    emitBankReconPdf("print", landscape);
    toast.success("Print dialog opened");
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <OrganicCard tone="white" cornerSide="tr" padded className="shrink-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="text-title text-slate-900 dark:text-zinc-50">Bank Reconciliation</div>
            <p className="mt-1 text-[12px] text-black/55">
              Match bank &amp; UPI receipts, payments, opening balances and fund transfers against
              the bank statement · {academicYear}
            </p>
          </div>
          <div className="w-full shrink-0 lg:w-auto lg:min-w-[260px]">
            <ExportActions
              onCsv={handleCsv}
              onPdf={handlePdf}
              onPrint={handlePrint}
              confirmTitle="Bank Reconciliation"
              defaultOrientation="portrait"
            />
          </div>
        </div>
        <SummaryStrip
          items={[
            { label: "Balance per Books", value: formatMoney(bookBalance) },
            { label: "Cleared on Statement", value: formatMoney(clearedTotal) },
            {
              label: "Net Uncleared",
              value: formatSignedInr(unclearedNet),
              accent: !showBooksGap,
            },
            ...(showBooksGap
              ? [
                  {
                    label: "Books gap",
                    value: formatSignedInr(booksGap),
                    warn: true,
                  },
                ]
              : []),
          ]}
        />
        {showBooksGap ? (
          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-3 dark:border-amber-500/35 dark:bg-amber-950/40">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C2410C] dark:text-amber-300" />
            <p className="text-[12px] leading-5 text-[#9A3412] dark:text-amber-200">
              Balance per Books is {formatMoney(bookBalance)}, but listed bank movements total{" "}
              {formatMoney(listedNet)} — a gap of {formatMoney(Math.abs(booksGap))}. Opening
              balances, fund transfers, and other ledger postings can cause this when they are
              missing from the list.
            </p>
          </div>
        ) : glExtras.length > 0 ? (
          <p className="mt-3 text-[12px] text-black/55">
            List includes {glExtras.length} ledger movement
            {glExtras.length === 1 ? "" : "s"} (openings, transfers, journals) so Cleared can match
            Balance per Books.
          </p>
        ) : null}
      </OrganicCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <OrganicCard tone="white" cornerSide="tl" padded>
          <div className="text-title text-slate-900 dark:text-zinc-50">Statement Balance</div>
          <p className="mt-1 text-[12px] text-black/55">
            Enter the closing balance from your bank statement
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-black/55">
                Bank Statement Closing Balance
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[13px] text-black/45">
                  {moneySymbol()}
                </span>
                <Input
                  inputMode="numeric"
                  value={statementInput}
                  onChange={(e) => setStatementInput(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="Enter amount"
                  className="h-10 rounded-xl border-[#E5E5E5] bg-white pl-7 font-mono"
                  aria-required="true"
                />
              </div>
              <p className="text-[10.5px] text-black/45">
                Required. Reconciliation stays unreconciled until this amount is entered.
              </p>
            </div>
            <div
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border p-3.5",
                reconciled
                  ? "border-[#BBF7D0] bg-[#F0FDF4] dark:border-emerald-500/35 dark:bg-emerald-950/45"
                  : "border-[#FED7AA] bg-[#FFF7ED] dark:border-amber-500/35 dark:bg-amber-950/40",
              )}
            >
              <span
                className={cn(
                  "grid h-10 w-10 shrink-0 place-items-center rounded-full",
                  reconciled
                    ? "bg-[#DCFCE7] text-[#059669] dark:bg-emerald-500/25 dark:text-emerald-300"
                    : "bg-[#FFEDD5] text-[#C2410C] dark:bg-amber-500/25 dark:text-amber-300",
                )}
              >
                {reconciled ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-black dark:text-zinc-50">
                  {!statementEntered ? "Not entered" : reconciled ? "Reconciled" : "Out of balance"}
                </div>
                <div className="text-[11.5px] leading-4 text-black/60 dark:text-zinc-400">
                  {!statementEntered
                    ? `Enter the bank statement closing balance · difference vs books ${formatMoney(Math.abs(difference))}`
                    : reconciled
                      ? "Adjusted balance matches Balance as per Books"
                      : !booksGapReady
                        ? "Checking Balance as per Books"
                        : showBooksGap
                          ? `Books differ from listed items by ${formatMoney(Math.abs(booksGap))}`
                          : `Difference of ${formatMoney(Math.abs(difference))}`}
                </div>
              </div>
            </div>
          </div>
        </OrganicCard>

        <OrganicCard tone="white" cornerSide="bl" padded>
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-black/45" />
            <div className="text-title text-slate-900 dark:text-zinc-50">
              Reconciliation Statement
            </div>
          </div>
          <p className="mt-1 text-[12px] text-black/55">Bank statement to book balance</p>
          <div className="mt-4 overflow-hidden rounded-lg border border-[#E5E5E5]">
            {reconStatementRows.map(([label, value], i) => {
              const isTotal = label === "Balance as per Books";
              const isDiff = label === "Unreconciled Difference";
              return (
                <div
                  key={i}
                  className={cn(
                    "flex items-center justify-between gap-3 px-3.5 py-2.5 text-[12.5px]",
                    i !== reconStatementRows.length - 1 &&
                      "border-b border-[#F0F0F0] dark:border-white/10",
                    isTotal && "bg-[#F4F4F5] font-semibold dark:bg-white/10",
                    isDiff &&
                      (reconciled
                        ? "bg-[#F0FDF4] dark:bg-emerald-950/45"
                        : "bg-[#FFF7ED] dark:bg-amber-950/40"),
                  )}
                >
                  <span
                    className={cn(
                      "min-w-0 flex-1 text-black/70 dark:text-zinc-300",
                      (isTotal || isDiff) && "text-black dark:text-zinc-50",
                    )}
                  >
                    {label}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-black dark:text-zinc-100",
                      isDiff &&
                        (reconciled
                          ? "text-[#059669] dark:text-emerald-300"
                          : "text-[#C2410C] dark:text-amber-300"),
                    )}
                  >
                    {value}
                  </span>
                </div>
              );
            })}
          </div>
        </OrganicCard>
      </div>

      <OrganicCard tone="white" cornerSide="tr" padded>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="text-title text-slate-900 dark:text-zinc-50">
              Bank &amp; UPI Transactions
            </div>
            <p className="mt-1 text-[12px] text-black/55">
              {filtered.length} of {bankTxns.length} · {unclearedCount} marked uncleared
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {unclearedCount > 0 && (
              <button
                type="button"
                onClick={markAllCleared}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F766E] hover:underline"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Clear all
              </button>
            )}
            {(query || mode !== "all" || unclearedCount > 0 || statementInput) && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setMode("all");
                  resetStatement();
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-black/55 hover:text-black"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <ReportSearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search voucher, account, category…"
            />
          </div>
          <ReportFilterSelect
            value={mode}
            onChange={setMode}
            placeholder="All modes"
            options={modeOptions}
          />
        </div>

        {filtered.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-black/15 px-4 py-8 text-center text-[12px] text-black/55">
            {bankTxns.length === 0
              ? "No bank or UPI transactions to reconcile"
              : "No transactions match your search or filters"}
          </div>
        ) : (
          <>
            <div className="mt-4 space-y-2.5 md:hidden">
              {filtered.map((t) => {
                const cleared = isCleared(t.id);
                return (
                  <article
                    key={t.id}
                    className={cn(
                      "rounded-2xl border p-3.5",
                      cleared
                        ? "border-[#EFEFEF] bg-[#FAFAFA] dark:border-white/10 dark:bg-zinc-900/50"
                        : "border-[#FDBA74]/50 bg-[#FFF7ED]/70 dark:border-amber-500/30 dark:bg-amber-950/30",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox
                        checked={cleared}
                        onCheckedChange={() => toggleCleared(t.id)}
                        aria-label={`Mark ${t.id} as ${cleared ? "uncleared" : "cleared"}`}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-[#0F766E]">
                            {bankReconVoucher(t)}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-black/55 ring-1 ring-black/5 dark:bg-zinc-800 dark:text-zinc-400">
                            {t.kind}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-black/55 ring-1 ring-black/5 dark:bg-zinc-800 dark:text-zinc-400">
                            {t.mode}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[13px] font-semibold text-black dark:text-zinc-100">
                          {t.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-black/50 dark:text-zinc-400">
                          {t.cat}
                          {t.time ? ` · ${t.time}` : ""}
                        </p>
                      </div>
                      <div
                        className={cn(
                          "shrink-0 text-right font-mono text-[13px] font-semibold",
                          t.amount < 0
                            ? "text-[#B91C1C] dark:text-red-400"
                            : "text-black dark:text-zinc-100",
                        )}
                      >
                        {formatSignedInr(t.amount)}
                      </div>
                    </div>
                  </article>
                );
              })}
              <div className="rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-3 text-[12px] font-semibold text-black dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100">
                Cleared {formatMoney(clearedTotal)} · Uncleared {formatSignedInr(unclearedNet)} ·
                Book {formatMoney(bookBalance)}
              </div>
            </div>

            <div className="mobile-scrollbar-none relative z-0 mt-4 hidden overflow-x-auto rounded-lg border border-[#E5E5E5] md:block">
              <table className="w-full min-w-[680px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#E5E5E5] bg-[#F4F4F5]">
                    {["Cleared", "Voucher", "Account", "Type", "Mode", "Date / Time", "Amount"].map(
                      (h) => (
                        <th
                          key={h}
                          className={cn(
                            "px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-black/55",
                            h === "Amount" && "text-right",
                          )}
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((t) => {
                    const cleared = isCleared(t.id);
                    return (
                      <tr
                        key={t.id}
                        className={cn(
                          "border-b border-[#F0F0F0] last:border-0 transition-colors",
                          !cleared && "bg-[#FFF7ED]/60",
                        )}
                      >
                        <td className="px-3 py-2.5">
                          <Checkbox
                            checked={cleared}
                            onCheckedChange={() => toggleCleared(t.id)}
                            aria-label={`Mark ${t.id} as ${cleared ? "uncleared" : "cleared"}`}
                          />
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-black/70">
                          {bankReconVoucher(t)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-black">{t.name}</div>
                          <div className="text-[11px] text-black/45">{t.cat}</div>
                        </td>
                        <td className="px-3 py-2.5 text-black/70">{t.kind}</td>
                        <td className="px-3 py-2.5 text-black/70">{t.mode}</td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-black/55">
                          {t.time}
                        </td>
                        <td
                          className={cn(
                            "px-3 py-2.5 text-right font-mono font-semibold",
                            t.amount < 0 ? "text-[#B91C1C]" : "text-black",
                          )}
                        >
                          {formatSignedInr(t.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#E5E5E5] bg-[#FAFAFA] text-[12px] font-semibold text-black">
                    <td className="px-3 py-3" colSpan={6}>
                      Cleared {formatMoney(clearedTotal)} · Uncleared{" "}
                      {formatSignedInr(unclearedNet)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono">{formatMoney(bookBalance)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </OrganicCard>
    </div>
  );
}
