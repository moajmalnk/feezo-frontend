import { Link } from "@tanstack/react-router";
import { ArrowRight, Calculator, CheckCircle2, IndianRupee } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  MarketingCtaBand,
  MarketingPageBody,
  MarketingPageChrome,
  MarketingPageCtas,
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
import { applyNoindex } from "@/lib/seo/public-pages";
import {
  COMPARE_HUB,
  COMPARE_HUB_SEO,
  COMPARE_PAGE_SEO,
  COMPARE_PAGES,
  COMPARE_SLUGS,
  isCompareSlug,
  type CompareSlug,
} from "@/lib/seo/compare-pages";
import "@/file-routes";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function CompareHubPage() {
  return (
    <MarketingPageChrome seo={COMPARE_HUB_SEO}>
      <MarketingSeoBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: COMPARE_HUB.crumb },
        ]}
      />
      <MarketingPageHero
        eyebrow="Buyer comparisons"
        title={COMPARE_HUB.h1}
        lead={COMPARE_HUB.lead}
        speakableLead
        compactTop
      >
        <MarketingPageCtas location="features" />
      </MarketingPageHero>

      <MarketingPageSection>
        <SectionReveal>
          <MarketingPageH2>Pick the comparison that matches your current system</MarketingPageH2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {COMPARE_SLUGS.map((slug) => {
              const page = COMPARE_PAGES[slug];
              return (
                <li key={slug}>
                  <Link
                    to="/compare/$slug"
                    params={() => ({ slug })}
                    className="group flex h-full flex-col justify-between gap-3 rounded-2xl border border-[var(--mkt-line)] bg-white p-5 transition hover:border-[var(--mkt-green)]/40"
                  >
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--mkt-green-deep)]">
                        {page.crumb}
                      </p>
                      <h2 className="mt-2 text-[16px] font-bold leading-snug text-[var(--mkt-ink)] group-hover:text-[var(--mkt-green-deep)]">
                        {page.h1}
                      </h2>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--mkt-muted)]">
                        {page.verdict}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--mkt-green-deep)]">
                      Read comparison
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection soft>
        <SectionReveal>
          <div className="mx-auto max-w-2xl">
            <MarketingPageH2 className="text-center">{COMPARE_HUB.faq.h2}</MarketingPageH2>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {COMPARE_HUB.faq.items.map((item, index) => (
                <AccordionItem
                  key={item.q}
                  value={`hub-faq-${index}`}
                  className="border-[var(--mkt-line)]"
                >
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
    </MarketingPageChrome>
  );
}

export function ComparePage({ slug }: { slug: string }) {
  if (!isCompareSlug(slug)) {
    return <CompareNotFound />;
  }
  return <ComparePageView slug={slug} />;
}

function CompareNotFound() {
  useEffect(() => {
    document.title = "Page not found · Feezo";
    applyNoindex();
  }, []);
  return (
    <MarketingPageChrome
      seo={{
        ...COMPARE_HUB_SEO,
        title: "Page not found · Feezo",
        noindex: true,
        jsonLd: [],
      }}
    >
      <MarketingPageSection>
        <h1 className="text-3xl font-bold text-[var(--mkt-ink)]">Comparison not found</h1>
        <p className="mt-3 text-[var(--mkt-muted)]">
          That comparison URL is not published. Choose a live comparison from the hub.
        </p>
        <a
          href="/compare"
          className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--mkt-green-deep)]"
        >
          All comparisons
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </a>
      </MarketingPageSection>
    </MarketingPageChrome>
  );
}

function ComparePageView({ slug }: { slug: CompareSlug }) {
  const content = COMPARE_PAGES[slug];
  const seo = COMPARE_PAGE_SEO[slug];
  const [students, setStudents] = useState(content.calculator.students);
  const [monthlyFee, setMonthlyFee] = useState(content.calculator.monthlyFeeInr);
  const [latePct, setLatePct] = useState(content.calculator.lateRatePct);
  const [hours, setHours] = useState(content.calculator.hoursPerMonth);

  useEffect(() => {
    setStudents(content.calculator.students);
    setMonthlyFee(content.calculator.monthlyFeeInr);
    setLatePct(content.calculator.lateRatePct);
    setHours(content.calculator.hoursPerMonth);
  }, [content.calculator]);

  const savings = useMemo(() => {
    const lateStudents = Math.round((students * latePct) / 100);
    const recovered = Math.round(lateStudents * 0.55);
    const cashUnlocked = recovered * monthlyFee;
    const hoursSaved = Math.max(4, Math.round(hours * 0.45));
    const annualLeak = Math.round(students * monthlyFee * (latePct / 100) * 0.35 * 10);
    return { lateStudents, recovered, cashUnlocked, hoursSaved, annualLeak };
  }, [hours, latePct, monthlyFee, students]);

  return (
    <MarketingPageChrome seo={seo}>
      <MarketingSeoBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Compare", href: "/compare" },
          { label: content.crumb },
        ]}
      />

      <MarketingPageHero
        eyebrow={content.eyebrow}
        title={content.h1}
        lead={content.verdict}
        speakableLead
        compactTop
      >
        <MarketingPageCtas location="features" />
      </MarketingPageHero>

      <MarketingPageSection>
        <SectionReveal>
          <div className="rounded-[24px] border border-[var(--mkt-green)]/25 bg-[var(--mkt-soft)]/50 p-5 sm:p-6">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--mkt-green-deep)]">
              Which is better for Indian schools?
            </p>
            <p className="mt-2 text-[16px] font-medium leading-relaxed text-[var(--mkt-ink)]">
              {content.verdict}
            </p>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection soft>
        <SectionReveal>
          <MarketingPageH2>{content.matrix.h2}</MarketingPageH2>
          <MarketingPageBody>{content.matrix.intro}</MarketingPageBody>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-[var(--mkt-line)] bg-white">
            <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-[var(--mkt-line)] bg-[var(--mkt-soft)]/60">
                  {content.matrix.columns.map((col, idx) => (
                    <th
                      key={col}
                      scope="col"
                      className={`px-4 py-3.5 font-bold ${
                        idx === content.matrix.columns.length - 1
                          ? "text-[var(--mkt-green-deep)]"
                          : "text-[var(--mkt-ink)]"
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {content.matrix.rows.map((row) => (
                  <tr key={row[0]} className="border-b border-[var(--mkt-line)] last:border-b-0">
                    {row.map((cell, idx) =>
                      idx === 0 ? (
                        <th
                          key={cell}
                          scope="row"
                          className="px-4 py-3.5 font-semibold text-[var(--mkt-ink)]"
                        >
                          {cell}
                        </th>
                      ) : (
                        <td
                          key={`${row[0]}-${idx}`}
                          className={`px-4 py-3.5 ${
                            idx === row.length - 1
                              ? "bg-[var(--mkt-soft)]/25 font-medium text-[var(--mkt-ink)]"
                              : "text-[var(--mkt-muted)]"
                          }`}
                        >
                          {cell}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection>
        <SectionReveal>
          <MarketingPageH2>{content.whenToChoose.h2}</MarketingPageH2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[var(--mkt-line)] bg-white p-5">
              <h3 className="text-[15px] font-bold text-[var(--mkt-ink)]">
                {content.whenToChoose.chooseThemTitle}
              </h3>
              <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-[var(--mkt-muted)]">
                {content.whenToChoose.chooseThem.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-[var(--mkt-green)]/25 bg-[var(--mkt-soft)]/40 p-5">
              <h3 className="text-[15px] font-bold text-[var(--mkt-ink)]">
                {content.whenToChoose.chooseFeezoTitle}
              </h3>
              <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-[var(--mkt-muted)]">
                {content.whenToChoose.chooseFeezo.map((item) => (
                  <li key={item} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mkt-green-deep)]" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection soft>
        <SectionReveal>
          <div className="rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 shadow-[0_18px_50px_-36px_rgba(26,28,44,0.35)] sm:p-7">
            <div className="flex items-center gap-2.5 text-[var(--mkt-green-deep)]">
              <Calculator className="h-5 w-5" aria-hidden />
              <span className="text-[13px] font-semibold uppercase tracking-wide">
                Migration and savings calculator
              </span>
            </div>
            <h2 className="mt-2 text-[clamp(1.2rem,2.6vw,1.5rem)] font-bold tracking-tight text-[var(--mkt-ink)]">
              {content.calculator.headline}
            </h2>
            <p className="mt-1 text-[14px] text-[var(--mkt-muted)]">{content.calculator.intro}</p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="block">
                <span className="flex items-center justify-between text-[13px] font-semibold text-[var(--mkt-ink)]">
                  <span>Students</span>
                  <span className="text-[var(--mkt-green-deep)]">{students}</span>
                </span>
                <input
                  type="range"
                  min={50}
                  max={2500}
                  step={50}
                  value={students}
                  onChange={(e) => setStudents(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--mkt-green)]"
                />
              </label>
              <label className="block">
                <span className="flex items-center justify-between text-[13px] font-semibold text-[var(--mkt-ink)]">
                  <span>Avg. monthly fee</span>
                  <span className="text-[var(--mkt-green-deep)]">{formatInr(monthlyFee)}</span>
                </span>
                <input
                  type="range"
                  min={500}
                  max={6000}
                  step={100}
                  value={monthlyFee}
                  onChange={(e) => setMonthlyFee(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--mkt-green)]"
                />
              </label>
              <label className="block">
                <span className="flex items-center justify-between text-[13px] font-semibold text-[var(--mkt-ink)]">
                  <span>Late or unmatched fees</span>
                  <span className="text-[var(--mkt-green-deep)]">{latePct}%</span>
                </span>
                <input
                  type="range"
                  min={5}
                  max={50}
                  step={1}
                  value={latePct}
                  onChange={(e) => setLatePct(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--mkt-green)]"
                />
              </label>
              <label className="block">
                <span className="flex items-center justify-between text-[13px] font-semibold text-[var(--mkt-ink)]">
                  <span>Office hours / month on the old system</span>
                  <span className="text-[var(--mkt-green-deep)]">{hours} hrs</span>
                </span>
                <input
                  type="range"
                  min={8}
                  max={80}
                  step={2}
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--mkt-green)]"
                />
              </label>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--mkt-line)] bg-[var(--mkt-soft)]/50 p-4">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--mkt-muted)]">
                  <IndianRupee className="h-4 w-4 text-[var(--mkt-green-deep)]" aria-hidden />
                  Faster monthly cash flow
                </div>
                <p className="mt-1 text-2xl font-extrabold text-[var(--mkt-ink)]">
                  {formatInr(savings.cashUnlocked)}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--mkt-muted)]">
                  ~{savings.recovered} of {savings.lateStudents} late payers paying on time
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--mkt-line)] bg-[var(--mkt-soft)]/50 p-4">
                <p className="text-[12.5px] font-semibold text-[var(--mkt-muted)]">Hours you can save</p>
                <p className="mt-1 text-2xl font-extrabold text-[var(--mkt-ink)]">
                  ~{savings.hoursSaved} hrs / mo
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--mkt-muted)]">
                  Less matching, calling and month-end rebuild
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--mkt-line)] bg-[var(--mkt-soft)]/50 p-4">
                <p className="text-[12.5px] font-semibold text-[var(--mkt-muted)]">
                  Illustrative annual leakage
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[var(--mkt-ink)]">
                  {formatInr(savings.annualLeak)}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--mkt-muted)]">
                  Conservative share of late fees still outstanding after 10 months
                </p>
              </div>
            </div>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection>
        <SectionReveal>
          <div className="mx-auto max-w-2xl">
            <MarketingPageH2 className="text-center">{content.faq.h2}</MarketingPageH2>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {content.faq.items.map((item, index) => (
                <AccordionItem
                  key={item.q}
                  value={`faq-${index}`}
                  className="border-[var(--mkt-line)]"
                >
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
        <MarketingCtaBand title={content.cta.h2} body={content.cta.body} location="features" />
        <nav className="mt-8 flex flex-wrap justify-center gap-2" aria-label="Related pages">
          {content.relatedLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mkt-line)] bg-white px-3.5 py-2 text-[13px] font-semibold text-[var(--mkt-ink)] transition hover:border-[var(--mkt-green)]/40 hover:text-[var(--mkt-green-deep)]"
            >
              {link.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          ))}
        </nav>
      </MarketingPageSection>
    </MarketingPageChrome>
  );
}
