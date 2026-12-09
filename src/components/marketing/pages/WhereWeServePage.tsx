import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileText,
  LineChart,
  MapPin,
  Receipt,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  MarketingCtaBand,
  MarketingIconCard,
  MarketingPageBody,
  MarketingPageChrome,
  MarketingPageCtas,
  MarketingPageHero,
  MarketingPageH2,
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
import {
  LOCATION_PAGES,
  WHERE_WE_SERVE_PAGE,
} from "@/lib/seo/location-pages-content";
import { PUBLIC_PAGE_SEO } from "@/lib/seo/public-pages";

const ESSENTIAL_ICONS: LucideIcon[] = [
  Wallet,
  Receipt,
  FileText,
  ClipboardList,
  BellRing,
  LineChart,
  Building2,
];

export function WhereWeServePage() {
  const p = WHERE_WE_SERVE_PAGE;

  return (
    <MarketingPageChrome seo={PUBLIC_PAGE_SEO.whereWeServe}>
      <MarketingSeoBreadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Where we serve" }]}
      />
      <MarketingPageHero
        eyebrow={p.eyebrow}
        title={p.h1}
        lead={p.intro}
        speakableLead
        compactTop
      >
        <MarketingPageCtas location="locations" />
      </MarketingPageHero>

      <MarketingPageSection soft>
        <SectionReveal>
          <div className="mx-auto max-w-2xl text-center">
            <MarketingPageH2>{p.locations.h2}</MarketingPageH2>
          </div>
        </SectionReveal>
        <StaggerReveal className="mt-8 grid gap-4 sm:grid-cols-2">
          {p.locations.items.map((item, index) => {
            const country = LOCATION_PAGES[item.key];
            return (
              <a
                key={item.key}
                href={country.path}
                className="group block rounded-[24px] border border-[var(--mkt-line)] bg-white/90 p-5 shadow-[0_14px_40px_-32px_rgba(26,28,44,0.45)] transition hover:border-[var(--mkt-green)]/40 sm:p-6"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--mkt-soft)] text-[var(--mkt-green-deep)]">
                  <MapPin className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-[16px] font-bold tracking-tight text-[var(--mkt-ink)] group-hover:text-[var(--mkt-green-deep)]">
                  {item.label}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--mkt-muted)]">
                  {item.summary}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--mkt-green-deep)]">
                  {item.linkLabel}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </span>
                <span className="sr-only"> ({index + 1} of {p.locations.items.length})</span>
              </a>
            );
          })}
        </StaggerReveal>
      </MarketingPageSection>

      <MarketingPageSection>
        <SectionReveal>
          <MarketingPageH2 className="text-center sm:text-left">{p.essentials.h2}</MarketingPageH2>
          <MarketingPageBody>{p.essentials.intro}</MarketingPageBody>
        </SectionReveal>
        <StaggerReveal className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {p.essentials.items.map((item, index) => (
            <MarketingIconCard
              key={item.title}
              icon={ESSENTIAL_ICONS[index] ?? CheckCircle2}
              title={item.title}
              body={item.body}
              index={index}
            />
          ))}
        </StaggerReveal>
        <SectionReveal>
          <div className="mt-8 flex justify-center">
            <a
              href="/features"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--mkt-green-deep)] underline-offset-2 hover:underline"
            >
              {p.essentials.featuresLinkLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection soft>
        <SectionReveal>
          <MarketingPageH2>{p.differences.h2}</MarketingPageH2>
          <MarketingPageBody>{p.differences.body}</MarketingPageBody>
          <MarketingPageBody>{p.differences.detail}</MarketingPageBody>
          <MarketingPageBody className="font-medium text-[var(--mkt-ink)]">
            {p.differences.closing}
          </MarketingPageBody>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection>
        <SectionReveal>
          <MarketingPageH2 className="text-center sm:text-left">{p.builtFor.h2}</MarketingPageH2>
        </SectionReveal>
        <StaggerReveal className="mt-8 grid gap-4 sm:grid-cols-2">
          {p.builtFor.items.map((item, index) => (
            <MarketingIconCard
              key={item.title}
              icon={Building2}
              title={item.title}
              body={item.body}
              index={index}
            />
          ))}
        </StaggerReveal>
        <SectionReveal>
          <div className="mt-6 flex justify-center sm:justify-start">
            <a
              href="/who-is-feezo-for"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--mkt-green-deep)] underline-offset-2 hover:underline"
            >
              {p.builtFor.whoLinkLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection soft>
        <SectionReveal>
          <MarketingPageH2>{p.setup.h2}</MarketingPageH2>
          <MarketingPageBody>{p.setup.body}</MarketingPageBody>
          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href="/setup"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--mkt-green-deep)] underline-offset-2 hover:underline"
            >
              Setup guide
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </a>
            <a
              href="/pricing"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--mkt-green-deep)] underline-offset-2 hover:underline"
            >
              Pricing
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection>
        <SectionReveal>
          <div className="mx-auto max-w-2xl">
            <MarketingPageH2 className="text-center">{p.faq.h2}</MarketingPageH2>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {p.faq.items.map((item, index) => (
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
        <SectionReveal>
          <MarketingPageH2 className="text-center">Related reading</MarketingPageH2>
          <ul className="mx-auto mt-6 max-w-2xl space-y-3">
            {p.blogLinks.map((blog) => (
              <li key={blog.slug}>
                <Link
                  to="/blog/$slug"
                  params={{ slug: blog.slug }}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--mkt-line)] bg-white px-4 py-3.5 text-left transition hover:border-[var(--mkt-green)]/40"
                >
                  <span className="text-[14.5px] font-semibold text-[var(--mkt-ink)] group-hover:text-[var(--mkt-green-deep)]">
                    {blog.title}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-[var(--mkt-muted)] transition group-hover:text-[var(--mkt-green-deep)]"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection>
        <MarketingCtaBand
          title={p.finalCta.h2}
          body={p.finalCta.body}
          location="locations"
        />
        <nav className="mt-8 flex flex-wrap justify-center gap-2" aria-label="Related pages">
          {p.relatedLinks.map((link) => (
            <a
              key={link.to}
              href={link.to}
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
