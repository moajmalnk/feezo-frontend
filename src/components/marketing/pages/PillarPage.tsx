import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  IndianRupee,
  TrendingDown,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ContentSectionList } from "@/components/marketing/ContentSections";
import {
  MarketingCtaBand,
  MarketingIconCard,
  MarketingPageBody,
  MarketingPageChrome,
  MarketingPageCtas,
  MarketingPageH2,
  MarketingPageHero,
  MarketingPageSection,
  MarketingSeoBreadcrumbs,
  SectionReveal,
  StaggerReveal,
} from "@/components/marketing/MarketingPageChrome";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { fetchPublicBlogs, type BlogAdmin } from "@/lib/api/blogs";
import {
  PILLAR_PAGE_CONTENT,
  PILLAR_PAGE_SEO,
  type PillarPageCopy,
  type PillarPageKey,
} from "@/lib/seo/pillar-pages";
import type { PublicPageSeo } from "@/lib/seo/public-pages";
import type { SolutionPageCopy } from "@/lib/seo/solutions-pages";

type PillarViewCopy = PillarPageCopy | SolutionPageCopy;

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

function rankClusterPosts(blogs: BlogAdmin[], cluster: PillarViewCopy["cluster"]): BlogAdmin[] {
  const pinned = (cluster.pinnedSlugs ?? [])
    .map((slug) => blogs.find((blog) => blog.slug === slug))
    .filter((blog): blog is BlogAdmin => Boolean(blog));
  const pinnedSlugs = new Set(pinned.map((blog) => blog.slug));
  const catLower = cluster.category.toLowerCase();
  const kws = cluster.keywords.map((k) => k.toLowerCase());
  const scored = blogs.map((blog) => {
    const hay =
      `${blog.title} ${blog.slug} ${blog.focusKeyword ?? ""} ${blog.excerpt ?? ""}`.toLowerCase();
    let score = blog.category?.name?.toLowerCase() === catLower ? 3 : 0;
    for (const kw of kws) {
      if (hay.includes(kw)) score += 2;
    }
    return { blog, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const ranked = scored
    .filter((s) => !pinnedSlugs.has(s.blog.slug))
    .slice(0, 6)
    .map((s) => s.blog);
  return [...ranked, ...pinned];
}

export function PillarPage({ page }: { page: PillarPageKey }) {
  return <PillarPageView content={PILLAR_PAGE_CONTENT[page]} seo={PILLAR_PAGE_SEO[page]} />;
}

export function PillarPageView({ content, seo }: { content: PillarViewCopy; seo: PublicPageSeo }) {
  const [students, setStudents] = useState(content.roiDefaults.students);
  const [monthlyFee, setMonthlyFee] = useState(content.roiDefaults.monthlyFeeInr);
  const [latePct, setLatePct] = useState(content.roiDefaults.lateRatePct);
  const [clusterPosts, setClusterPosts] = useState<BlogAdmin[]>([]);
  const [clusterLoading, setClusterLoading] = useState(true);

  useEffect(() => {
    setStudents(content.roiDefaults.students);
    setMonthlyFee(content.roiDefaults.monthlyFeeInr);
    setLatePct(content.roiDefaults.lateRatePct);
  }, [
    content.roiDefaults.lateRatePct,
    content.roiDefaults.monthlyFeeInr,
    content.roiDefaults.students,
  ]);

  useEffect(() => {
    let active = true;
    setClusterLoading(true);
    fetchPublicBlogs({ limit: 50 })
      .then((res) => {
        if (!active) return;
        setClusterPosts(rankClusterPosts(res.data ?? [], content.cluster));
      })
      .catch(() => {
        if (active) setClusterPosts([]);
      })
      .finally(() => {
        if (active) setClusterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [content.cluster]);

  const roi = useMemo(() => {
    const lateStudents = Math.round((students * latePct) / 100);
    // Conservative 55% reduction in late payers with staff-triggered WhatsApp follow-ups and Cashfree pay links.
    const recoveredStudents = Math.round(lateStudents * 0.55);
    const cashFlowUnlocked = recoveredStudents * monthlyFee;
    // ~4 min manual follow-up/receipt work saved per student per month.
    const hoursSaved = Math.max(4, Math.round((students * 4) / 60));
    return { lateStudents, recoveredStudents, cashFlowUnlocked, hoursSaved };
  }, [latePct, monthlyFee, students]);

  return (
    <MarketingPageChrome seo={seo}>
      <MarketingSeoBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: content.parentCrumb.label, href: content.parentCrumb.href },
          { label: content.crumb },
        ]}
      />

      <MarketingPageHero
        eyebrow={content.eyebrow}
        title={content.h1}
        lead={content.answerCapsule}
        speakableLead
        compactTop
      >
        <MarketingPageCtas location="features" />
      </MarketingPageHero>

      {content.sections?.length ? <ContentSectionList sections={content.sections} /> : null}

      <MarketingPageSection soft>
        <SectionReveal>
          <div className="rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 shadow-[0_18px_50px_-36px_rgba(26,28,44,0.35)] sm:p-7">
            <div className="flex items-center gap-2.5 text-[var(--mkt-green-deep)]">
              <Calculator className="h-5 w-5" aria-hidden />
              <span className="text-[13px] font-semibold uppercase tracking-wide">
                Interactive ROI Estimator
              </span>
            </div>
            <h2 className="mt-2 text-[clamp(1.2rem,2.6vw,1.5rem)] font-bold tracking-tight text-[var(--mkt-ink)]">
              {content.roiDefaults.headline}
            </h2>
            <p className="mt-1 text-[14px] text-[var(--mkt-muted)]">
              Adjust your student strength, average monthly fee and typical late-payment rate to see
              estimated cash flow unlocked and staff hours saved.
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-3">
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
                  <span>Late payers / month</span>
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
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--mkt-line)] bg-[var(--mkt-soft)]/50 p-4">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--mkt-muted)]">
                  <IndianRupee className="h-4 w-4 text-[var(--mkt-green-deep)]" aria-hidden />
                  Faster monthly cash flow
                </div>
                <p className="mt-1 text-2xl font-extrabold text-[var(--mkt-ink)]">
                  {formatInr(roi.cashFlowUnlocked)}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--mkt-muted)]">
                  ~{roi.recoveredStudents} of {roi.lateStudents} late payers paying on time
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--mkt-line)] bg-[var(--mkt-soft)]/50 p-4">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--mkt-muted)]">
                  <Clock className="h-4 w-4 text-[var(--mkt-green-deep)]" aria-hidden />
                  Office time saved
                </div>
                <p className="mt-1 text-2xl font-extrabold text-[var(--mkt-ink)]">
                  ~{roi.hoursSaved} hrs / mo
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--mkt-muted)]">
                  Less receipt writing, calling & Excel matching
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--mkt-line)] bg-[var(--mkt-soft)]/50 p-4">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--mkt-muted)]">
                  <TrendingDown className="h-4 w-4 text-[var(--mkt-green-deep)]" aria-hidden />
                  Feezo starting plan
                </div>
                <p className="mt-1 text-2xl font-extrabold text-[var(--mkt-ink)]">₹899 / mo</p>
                <p className="mt-0.5 text-[12px] text-[var(--mkt-muted)]">
                  14-day free trial · no card required
                </p>
              </div>
            </div>
            <p className="mt-3 text-[12px] text-[var(--mkt-muted)]">
              Estimates are illustrative, not a guarantee.
            </p>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      {content.bodySections?.length ? <ContentSectionList sections={content.bodySections} /> : null}

      {content.highlights.length > 0 ? (
        <MarketingPageSection>
          <SectionReveal>
            <MarketingPageH2>Key capabilities included</MarketingPageH2>
          </SectionReveal>
          <StaggerReveal className="mt-8 grid gap-4 sm:grid-cols-2">
            {content.highlights.map((item, index) => (
              <MarketingIconCard
                key={item.title}
                icon={CheckCircle2}
                title={item.title}
                body={item.body}
                index={index}
              />
            ))}
          </StaggerReveal>
        </MarketingPageSection>
      ) : null}

      {"spec" in content && content.spec ? (
        <MarketingPageSection>
          <SectionReveal>
            <MarketingPageH2>{content.spec.h2}</MarketingPageH2>
            <dl className="mt-6 grid gap-3 sm:grid-cols-2">
              {content.spec.items.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-[var(--mkt-line)] bg-white p-4"
                >
                  <dt className="text-[12px] font-semibold uppercase tracking-wide text-[var(--mkt-green-deep)]">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-[14.5px] leading-relaxed text-[var(--mkt-ink)]">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </SectionReveal>
        </MarketingPageSection>
      ) : null}

      {"complianceNotes" in content && content.complianceNotes ? (
        <MarketingPageSection>
          <SectionReveal>
            <MarketingPageH2>{content.complianceNotes.h2}</MarketingPageH2>
            <MarketingPageBody>{content.complianceNotes.intro}</MarketingPageBody>
            <StaggerReveal className="mt-8 grid gap-4 sm:grid-cols-3">
              {content.complianceNotes.items.map((item, index) => (
                <MarketingIconCard
                  key={item.title}
                  icon={CheckCircle2}
                  title={item.title}
                  body={item.body}
                  index={index}
                />
              ))}
            </StaggerReveal>
          </SectionReveal>
        </MarketingPageSection>
      ) : null}

      <MarketingPageSection soft>
        <SectionReveal>
          <MarketingPageH2>{content.comparison.h2}</MarketingPageH2>
          {content.comparison.intro ? (
            <MarketingPageBody>{content.comparison.intro}</MarketingPageBody>
          ) : null}
          <div className="mt-6 overflow-x-auto rounded-2xl border border-[var(--mkt-line)] bg-white">
            <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-[var(--mkt-line)] bg-[var(--mkt-soft)]/60">
                  {content.comparison.columns.map((col, idx) => (
                    <th
                      key={col}
                      scope="col"
                      className={`px-4 py-3.5 font-bold ${
                        idx === content.comparison.columns.length - 1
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
                {content.comparison.rows.map((row) => (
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
                              ? "font-medium text-[var(--mkt-ink)] bg-[var(--mkt-soft)]/25"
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

      {content.afterSections?.length ? (
        <ContentSectionList sections={content.afterSections} />
      ) : null}

      <MarketingPageSection>
        <SectionReveal>
          <div className="flex items-center gap-2 text-[var(--mkt-green-deep)]">
            <BookOpen className="h-4 w-4" aria-hidden />
            <span className="text-[13px] font-semibold uppercase tracking-wide">
              Topic Cluster Hub
            </span>
          </div>
          <MarketingPageH2 className="mt-1">{content.cluster.h2}</MarketingPageH2>
          <MarketingPageBody>{content.cluster.intro}</MarketingPageBody>

          {clusterLoading ? (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-24 animate-pulse rounded-2xl border border-[var(--mkt-line)] bg-[var(--mkt-soft)]/40"
                />
              ))}
            </div>
          ) : clusterPosts.length > 0 ? (
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {clusterPosts.map((post) => (
                <li key={post.slug}>
                  <Link
                    to="/blog/$slug"
                    params={{ slug: post.slug }}
                    className="group flex h-full flex-col justify-between gap-2 rounded-2xl border border-[var(--mkt-line)] bg-white p-4 transition hover:border-[var(--mkt-green)]/40"
                  >
                    <div>
                      <span className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--mkt-green-deep)]">
                        {post.category?.name || "Guide"}
                      </span>
                      <h3 className="mt-1 text-[15px] font-bold leading-snug text-[var(--mkt-ink)] group-hover:text-[var(--mkt-green-deep)]">
                        {post.title}
                      </h3>
                      {post.excerpt ? (
                        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--mkt-muted)]">
                          {post.excerpt}
                        </p>
                      ) : null}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--mkt-green-deep)]">
                      Read guide
                      <ArrowRight
                        className="h-3.5 w-3.5 transition group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[14px] text-[var(--mkt-muted)]">
              Explore all guides on the{" "}
              <Link to="/blog" className="font-semibold text-[var(--mkt-green-deep)] underline">
                Feezo Blog
              </Link>
              .
            </p>
          )}
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection soft>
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

      <MarketingPageSection>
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
