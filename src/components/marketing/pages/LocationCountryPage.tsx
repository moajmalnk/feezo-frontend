import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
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

import { ContentSectionList } from "@/components/marketing/ContentSections";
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
  siblingLocationPages,
  type LocationCountryPage as LocationCountryContent,
} from "@/lib/seo/location-pages-content";
import type { PublicPageSeo } from "@/lib/seo/public-pages";

const HELP_ICONS: LucideIcon[] = [
  Wallet,
  Banknote,
  Receipt,
  ClipboardList,
  BellRing,
  FileText,
  LineChart,
];

export function LocationCountryPage({
  page,
  seo,
  ctaLocation,
}: {
  page: LocationCountryContent;
  seo: PublicPageSeo;
  ctaLocation: "locations";
}) {
  const siblings = siblingLocationPages(page.key);

  return (
    <MarketingPageChrome seo={seo}>
      <MarketingSeoBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Where we serve", href: "/where-we-serve" },
          { label: page.crumbName },
        ]}
      />
      <MarketingPageHero
        eyebrow={page.eyebrow}
        title={page.h1}
        lead={page.intro}
        speakableLead
        compactTop
      >
        <MarketingPageCtas location={ctaLocation} />
      </MarketingPageHero>

      {page.paymentMethods || page.termDates ? (
        <MarketingPageSection>
          <SectionReveal>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-[15px] font-semibold text-[var(--mkt-ink)]">Currency</dt>
                <dd className="mt-1 text-[15px] text-[var(--mkt-muted)]">{page.currency}</dd>
              </div>
              {page.paymentMethods ? (
                <div>
                  <dt className="text-[15px] font-semibold text-[var(--mkt-ink)]">
                    Payment methods
                  </dt>
                  <dd className="mt-1 text-[15px] text-[var(--mkt-muted)]">
                    {page.paymentMethods}
                  </dd>
                </div>
              ) : null}
              {page.termDates ? (
                <div>
                  <dt className="text-[15px] font-semibold text-[var(--mkt-ink)]">Term dates</dt>
                  <dd className="mt-1 text-[15px] text-[var(--mkt-muted)]">{page.termDates}</dd>
                </div>
              ) : null}
            </dl>
          </SectionReveal>
        </MarketingPageSection>
      ) : null}

      {page.sections?.length ? (
        <ContentSectionList sections={page.sections} startSoft />
      ) : page.problems && page.helps && page.audience && page.insight && page.setup ? (
        <>
          <MarketingPageSection soft>
            <SectionReveal>
              <MarketingPageH2>{page.problems.h2}</MarketingPageH2>
              {page.problems.intro ? (
                <MarketingPageBody>{page.problems.intro}</MarketingPageBody>
              ) : null}
              <ul className="mt-6 space-y-3">
                {page.problems.items.map((item) => (
                  <li
                    key={item}
                    className="flex gap-3 text-[15px] leading-relaxed text-[var(--mkt-muted)] sm:text-[16px]"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--mkt-green)]"
                      aria-hidden
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </SectionReveal>
          </MarketingPageSection>

          <MarketingPageSection>
            <SectionReveal>
              <MarketingPageH2 className="text-center sm:text-left">
                {page.helps.h2}
              </MarketingPageH2>
            </SectionReveal>
            <StaggerReveal className="mt-8 grid gap-4 sm:grid-cols-2">
              {page.helps.items.map((item, index) => (
                <MarketingIconCard
                  key={item.title}
                  icon={HELP_ICONS[index] ?? CheckCircle2}
                  title={item.title}
                  body={item.body}
                  index={index}
                />
              ))}
            </StaggerReveal>
            <SectionReveal>
              <div className="mt-8 flex justify-center">
                <a
                  href={page.helps.featuresHref}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--mkt-green-deep)] underline-offset-2 hover:underline"
                >
                  {page.helps.featuresLinkLabel}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </a>
              </div>
            </SectionReveal>
          </MarketingPageSection>

          <MarketingPageSection soft>
            <SectionReveal>
              <MarketingPageH2>{page.audience.h2}</MarketingPageH2>
              {page.audience.intro ? (
                <MarketingPageBody>{page.audience.intro}</MarketingPageBody>
              ) : null}
            </SectionReveal>
            <StaggerReveal className="mt-8 grid gap-4 sm:grid-cols-2">
              {page.audience.items.map((item, index) => (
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
                  {page.audience.whoLinkLabel}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </a>
              </div>
            </SectionReveal>
          </MarketingPageSection>

          <MarketingPageSection>
            <SectionReveal>
              <MarketingPageH2>{page.insight.h2}</MarketingPageH2>
              <MarketingPageBody>{page.insight.body}</MarketingPageBody>
            </SectionReveal>
          </MarketingPageSection>

          <MarketingPageSection soft>
            <SectionReveal>
              <MarketingPageH2>{page.setup.h2}</MarketingPageH2>
              <MarketingPageBody>{page.setup.body}</MarketingPageBody>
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
        </>
      ) : null}

      <MarketingPageSection>
        <SectionReveal>
          <div className="mx-auto max-w-2xl">
            <MarketingPageH2 className="text-center">{page.faq.h2}</MarketingPageH2>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {page.faq.items.map((item, index) => (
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
        <SectionReveal>
          <MarketingPageH2 className="text-center">Related reading</MarketingPageH2>
          <ul className="mx-auto mt-6 max-w-2xl space-y-3">
            {page.blogLinks.map((blog) => (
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
        <SectionReveal>
          <div className="mx-auto max-w-2xl text-center">
            <MarketingPageH2>Fee management in nearby regions</MarketingPageH2>
            <MarketingPageBody className="mx-auto">
              Feezo also serves schools, tuition centres and academies across India and the Gulf.
              Explore related locations or return to the{" "}
              <a
                href="/where-we-serve"
                className="font-semibold text-[var(--mkt-green-deep)] underline-offset-2 hover:underline"
              >
                Where we serve
              </a>{" "}
              hub.
            </MarketingPageBody>
          </div>
        </SectionReveal>
        <StaggerReveal className="mt-8 grid gap-3 sm:grid-cols-2">
          {siblings.map((sibling, index) => (
            <a
              key={sibling.key}
              href={sibling.path}
              className="group flex items-start gap-3 rounded-2xl border border-[var(--mkt-line)] bg-white px-4 py-4 transition hover:border-[var(--mkt-green)]/40"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--mkt-soft)] text-[var(--mkt-green-deep)]">
                <MapPin className="h-4 w-4" aria-hidden />
              </span>
              <span>
                <span className="block text-[14.5px] font-semibold text-[var(--mkt-ink)] group-hover:text-[var(--mkt-green-deep)]">
                  {sibling.crumbName} ({sibling.currency})
                </span>
                <span className="mt-1 block text-[13px] leading-relaxed text-[var(--mkt-muted)]">
                  School fee management software in {sibling.crumbName}
                </span>
              </span>
              <ArrowRight
                className="ml-auto mt-1 h-4 w-4 shrink-0 text-[var(--mkt-muted)] transition group-hover:text-[var(--mkt-green-deep)]"
                aria-hidden
              />
              <span className="sr-only"> ({index + 1})</span>
            </a>
          ))}
        </StaggerReveal>
      </MarketingPageSection>

      <MarketingPageSection soft>
        <MarketingCtaBand
          title={page.finalCta.h2}
          body={page.finalCta.body}
          location={ctaLocation}
        />
        <nav className="mt-8 flex flex-wrap justify-center gap-2" aria-label="Related pages">
          {page.relatedLinks.map((link) => (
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
