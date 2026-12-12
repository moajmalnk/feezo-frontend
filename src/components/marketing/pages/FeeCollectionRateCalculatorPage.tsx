import { Calculator, Copy, Printer } from "lucide-react";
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
  calculateCollectionMetrics,
  COLLECTION_RATE_TOOL_FAQS,
  COLLECTION_RATE_TOOL_META,
  COLLECTION_RATE_TOOL_SEO,
  formatCollectionSummary,
} from "@/lib/seo/fee-collection-rate-calculator";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function FeeCollectionRateCalculatorPage() {
  const [schoolName, setSchoolName] = useState("Green Valley Public School");
  const [billed, setBilled] = useState(3_000_000);
  const [collected, setCollected] = useState(2_640_000);
  const [overdue, setOverdue] = useState(360_000);
  const [periodDays, setPeriodDays] = useState(90);
  const [copied, setCopied] = useState(false);

  const metrics = useMemo(
    () => calculateCollectionMetrics({ billed, collected, overdue, periodDays }),
    [billed, collected, overdue, periodDays],
  );
  const summary = formatCollectionSummary(
    schoolName,
    { billed, collected, overdue, periodDays },
    metrics,
  );

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <MarketingPageChrome seo={COLLECTION_RATE_TOOL_SEO}>
      <MarketingSeoBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: COLLECTION_RATE_TOOL_META.crumb },
        ]}
      />
      <MarketingPageHero
        eyebrow="Free school office tool"
        title={COLLECTION_RATE_TOOL_META.h1}
        lead={COLLECTION_RATE_TOOL_META.lead}
        speakableLead
        compactTop
      />

      <MarketingPageSection soft>
        <SectionReveal>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 sm:p-6">
              <label className="block text-[13px] font-semibold">
                School name
                <input
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2 text-[14px]"
                />
              </label>
              <label className="mt-4 block text-[13px] font-semibold">
                Fees billed in the period (₹)
                <input
                  type="number"
                  min={0}
                  value={billed}
                  onChange={(e) => setBilled(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                />
              </label>
              <label className="mt-4 block text-[13px] font-semibold">
                Fees collected in the period (₹)
                <input
                  type="number"
                  min={0}
                  value={collected}
                  onChange={(e) => setCollected(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                />
              </label>
              <label className="mt-4 block text-[13px] font-semibold">
                Overdue balance (₹)
                <input
                  type="number"
                  min={0}
                  value={overdue}
                  onChange={(e) => setOverdue(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                />
              </label>
              <label className="mt-4 block text-[13px] font-semibold">
                Period length (days)
                <input
                  type="number"
                  min={1}
                  value={periodDays}
                  onChange={(e) => setPeriodDays(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-[var(--mkt-line)] px-3 py-2"
                />
              </label>
            </div>

            <div className="rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 sm:p-6 print:border-0">
              <div className="flex items-center gap-2 text-[var(--mkt-green-deep)]">
                <Calculator className="h-5 w-5" aria-hidden />
                <span className="text-[13px] font-semibold uppercase tracking-wide">Results</span>
              </div>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-[var(--mkt-soft)]/50 p-4">
                  <dt className="text-[12px] font-semibold text-[var(--mkt-muted)]">Collection rate</dt>
                  <dd className="mt-1 text-2xl font-extrabold">{metrics.collectionRatePct.toFixed(1)}%</dd>
                </div>
                <div className="rounded-2xl bg-[var(--mkt-soft)]/50 p-4">
                  <dt className="text-[12px] font-semibold text-[var(--mkt-muted)]">DSO</dt>
                  <dd className="mt-1 text-2xl font-extrabold">{metrics.dsoDays.toFixed(1)} days</dd>
                </div>
                <div className="rounded-2xl bg-[var(--mkt-soft)]/50 p-4">
                  <dt className="text-[12px] font-semibold text-[var(--mkt-muted)]">Outstanding</dt>
                  <dd className="mt-1 text-2xl font-extrabold">{formatInr(metrics.outstanding)}</dd>
                </div>
                <div className="rounded-2xl bg-[var(--mkt-soft)]/50 p-4">
                  <dt className="text-[12px] font-semibold text-[var(--mkt-muted)]">
                    Annual cash trapped
                  </dt>
                  <dd className="mt-1 text-2xl font-extrabold">{formatInr(metrics.annualTrapped)}</dd>
                </div>
              </dl>
              <pre className="mt-4 whitespace-pre-wrap rounded-2xl border border-[var(--mkt-line)] p-3 text-[12.5px] leading-relaxed text-[var(--mkt-muted)]">
                {summary}
              </pre>
              <div className="mt-4 flex flex-wrap gap-2 print:hidden">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mkt-line)] px-3.5 py-2 text-[13px] font-semibold"
                >
                  <Copy className="h-4 w-4" aria-hidden />
                  {copied ? "Copied" : "Copy summary"}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--mkt-green)] px-3.5 py-2 text-[13px] font-semibold text-white"
                >
                  <Printer className="h-4 w-4" aria-hidden />
                  Print / PDF
                </button>
              </div>
              <p className="mt-4 text-[13px] text-[var(--mkt-muted)]">
                Related guide:{" "}
                <a
                  href={COLLECTION_RATE_TOOL_META.blogHref}
                  className="font-semibold text-[var(--mkt-green-deep)] underline"
                >
                  {COLLECTION_RATE_TOOL_META.blogLabel}
                </a>
              </p>
            </div>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection>
        <SectionReveal>
          <div className="mx-auto max-w-2xl">
            <MarketingPageH2 className="text-center">Collection-rate calculator FAQ</MarketingPageH2>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {COLLECTION_RATE_TOOL_FAQS.map((item, index) => (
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
          title="Raise collection rate with live dues, not a month-end sheet"
          body="Start a 14-day trial and measure the same formula after one fee cycle."
          location="features"
        />
      </MarketingPageSection>
    </MarketingPageChrome>
  );
}
