import { Calculator, Copy, MessageCircle } from "lucide-react";
import { useMemo, useState } from "react";

import {
  MarketingCtaBand,
  MarketingPageChrome,
  MarketingPageH2,
  MarketingPageHero,
  MarketingPageSection,
  MarketingSeoBreadcrumbs,
  SectionReveal,
} from "@/components/marketing/MarketingPageChrome";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  calculateLateFee,
  formatLateFeeSummary,
  LATE_FEE_TOOL_FAQS,
  LATE_FEE_TOOL_META,
  LATE_FEE_TOOL_SEO,
  type LateFeeInstallment,
  type LateFeeMode,
} from "@/lib/seo/late-fee-calculator";

const DEFAULT_ROWS: LateFeeInstallment[] = [
  { name: "Term 1", amount: 8000, dueDate: "2026-06-10", paidDate: "2026-06-18" },
  { name: "Term 2", amount: 8000, dueDate: "2026-09-10", paidDate: "2026-09-10" },
  { name: "Term 3", amount: 8000, dueDate: "2026-12-10", paidDate: "2026-12-22" },
];

export function LateFeeCalculatorPage() {
  const [schoolName, setSchoolName] = useState("Green Valley Public School");
  const [mode, setMode] = useState<LateFeeMode>("per-day");
  const [perDay, setPerDay] = useState(20);
  const [perWeek, setPerWeek] = useState(100);
  const [slabAfterDays, setSlabAfterDays] = useState(7);
  const [slabAmount, setSlabAmount] = useState(50);
  const [slabAfterDays2, setSlabAfterDays2] = useState(15);
  const [slabAmount2, setSlabAmount2] = useState(150);
  const [rows, setRows] = useState(DEFAULT_ROWS);
  const [copied, setCopied] = useState(false);

  const result = useMemo(
    () =>
      calculateLateFee({
        mode,
        perDay,
        perWeek,
        slabAfterDays,
        slabAmount,
        slabAfterDays2,
        slabAmount2,
        installments: rows,
      }),
    [mode, perDay, perWeek, rows, slabAfterDays, slabAfterDays2, slabAmount, slabAmount2],
  );
  const summary = formatLateFeeSummary(schoolName, result);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function updateRow(index: number, patch: Partial<LateFeeInstallment>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  return (
    <MarketingPageChrome seo={LATE_FEE_TOOL_SEO}>
      <MarketingSeoBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: LATE_FEE_TOOL_META.crumb },
        ]}
      />
      <MarketingPageHero
        eyebrow="Free school office tool"
        title={LATE_FEE_TOOL_META.h1}
        lead={LATE_FEE_TOOL_META.lead}
        speakableLead
        compactTop
      />

      <MarketingPageSection soft>
        <SectionReveal>
          <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
            <div className="rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 sm:p-6">
              <label className="block text-[13px] font-semibold text-[var(--mkt-ink)]">
                School name
                <input
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2 text-[14px]"
                />
              </label>

              <p className="mt-5 text-[12.5px] font-bold uppercase tracking-wide text-[var(--mkt-muted)]">
                Fine rule
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(
                  [
                    ["per-day", "Per day"],
                    ["per-week", "Per week"],
                    ["slab", "Slabs"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    className={`rounded-xl border px-3 py-2 text-[13px] font-semibold ${
                      mode === id
                        ? "border-[var(--mkt-green)] bg-[var(--mkt-soft)] text-[var(--mkt-green-deep)]"
                        : "border-[var(--mkt-line)] bg-white text-[var(--mkt-ink)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {mode === "per-day" ? (
                <label className="mt-4 block text-[13px] font-semibold">
                  Fine per day (₹)
                  <input
                    type="number"
                    min={0}
                    value={perDay}
                    onChange={(e) => setPerDay(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                  />
                </label>
              ) : null}
              {mode === "per-week" ? (
                <label className="mt-4 block text-[13px] font-semibold">
                  Fine per started week (₹)
                  <input
                    type="number"
                    min={0}
                    value={perWeek}
                    onChange={(e) => setPerWeek(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                  />
                </label>
              ) : null}
              {mode === "slab" ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="block text-[13px] font-semibold">
                    After days
                    <input
                      type="number"
                      min={1}
                      value={slabAfterDays}
                      onChange={(e) => setSlabAfterDays(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-[13px] font-semibold">
                    Slab fine (₹)
                    <input
                      type="number"
                      min={0}
                      value={slabAmount}
                      onChange={(e) => setSlabAmount(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-[13px] font-semibold">
                    After days (second slab)
                    <input
                      type="number"
                      min={1}
                      value={slabAfterDays2}
                      onChange={(e) => setSlabAfterDays2(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                    />
                  </label>
                  <label className="block text-[13px] font-semibold">
                    Second slab fine (₹)
                    <input
                      type="number"
                      min={0}
                      value={slabAmount2}
                      onChange={(e) => setSlabAmount2(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                    />
                  </label>
                </div>
              ) : null}

              <div className="mt-5 space-y-3">
                {rows.map((row, index) => (
                  <div key={row.name} className="grid gap-2 rounded-2xl border border-[var(--mkt-line)] p-3 sm:grid-cols-4">
                    <input
                      value={row.name}
                      onChange={(e) => updateRow(index, { name: e.target.value })}
                      className="rounded-lg border border-[var(--mkt-line)] px-2 py-1.5 text-[13px]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={row.amount}
                      onChange={(e) => updateRow(index, { amount: Number(e.target.value) })}
                      className="rounded-lg border border-[var(--mkt-line)] px-2 py-1.5 text-[13px]"
                    />
                    <input
                      type="date"
                      value={row.dueDate}
                      onChange={(e) => updateRow(index, { dueDate: e.target.value })}
                      className="rounded-lg border border-[var(--mkt-line)] px-2 py-1.5 text-[13px]"
                    />
                    <input
                      type="date"
                      value={row.paidDate}
                      onChange={(e) => updateRow(index, { paidDate: e.target.value })}
                      className="rounded-lg border border-[var(--mkt-line)] px-2 py-1.5 text-[13px]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2 text-[var(--mkt-green-deep)]">
                <Calculator className="h-5 w-5" aria-hidden />
                <span className="text-[13px] font-semibold uppercase tracking-wide">Breakdown</span>
              </div>
              <table className="mt-4 w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--mkt-line)]">
                    <th className="py-2">Installment</th>
                    <th className="py-2">Days late</th>
                    <th className="py-2">Fine</th>
                    <th className="py-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row) => (
                    <tr key={row.name} className="border-b border-[var(--mkt-line)]">
                      <td className="py-2">{row.name}</td>
                      <td className="py-2">{row.daysLate}</td>
                      <td className="py-2">₹{Math.round(row.fine)}</td>
                      <td className="py-2">₹{Math.round(row.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-4 text-[15px] font-bold text-[var(--mkt-ink)]">
                Total payable ₹{Math.round(result.grandTotal)}
              </p>
              <p className="text-[13px] text-[var(--mkt-muted)]">
                Late fees ₹{Math.round(result.fineTotal)}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mkt-line)] px-3.5 py-2 text-[13px] font-semibold"
                >
                  <Copy className="h-4 w-4" aria-hidden />
                  {copied ? "Copied" : "Copy breakdown"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(summary)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--mkt-green)] px-3.5 py-2 text-[13px] font-semibold text-white"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden />
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection>
        <SectionReveal>
          <div className="mx-auto max-w-2xl">
            <MarketingPageH2 className="text-center">Late-fee calculator FAQ</MarketingPageH2>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {LATE_FEE_TOOL_FAQS.map((item, index) => (
                <AccordionItem key={item.q} value={`faq-${index}`} className="border-[var(--mkt-line)]">
                  <AccordionTrigger className="text-left text-[15px] font-semibold text-[var(--mkt-ink)] hover:no-underline">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-[15px] leading-relaxed text-[var(--mkt-muted)]">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection soft>
        <MarketingCtaBand
          title="Apply the same late-fee rule without a spreadsheet"
          body="Start a 14-day trial, keep pending dues visible and send parent reminders from Feezo."
          location="features"
        />
      </MarketingPageSection>
    </MarketingPageChrome>
  );
}
