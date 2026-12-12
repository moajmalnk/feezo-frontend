import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import "@/file-routes";

import {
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
import {
  SOLUTION_PAGES,
  SOLUTION_SLUGS,
  SOLUTIONS_HUB,
  SOLUTIONS_HUB_SEO,
} from "@/lib/seo/solutions-pages";

export function SolutionsHubPage() {
  return (
    <MarketingPageChrome seo={SOLUTIONS_HUB_SEO}>
      <MarketingSeoBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: SOLUTIONS_HUB.crumb },
        ]}
      />
      <MarketingPageHero
        eyebrow="Board, state and institute solutions"
        title={SOLUTIONS_HUB.h1}
        lead={SOLUTIONS_HUB.lead}
        speakableLead
        compactTop
      >
        <MarketingPageCtas location="features" />
      </MarketingPageHero>

      <MarketingPageSection>
        <SectionReveal>
          <MarketingPageH2>Choose the operating pattern that matches your office</MarketingPageH2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {SOLUTION_SLUGS.map((slug) => {
              const page = SOLUTION_PAGES[slug];
              return (
                <li key={slug}>
                  <Link
                    to="/solutions/$slug"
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
                        {page.answerCapsule}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--mkt-green-deep)]">
                      Open solution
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
            <MarketingPageH2 className="text-center">{SOLUTIONS_HUB.faq.h2}</MarketingPageH2>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {SOLUTIONS_HUB.faq.items.map((item, index) => (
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
