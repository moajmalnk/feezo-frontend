import { ContentSectionList } from "@/components/marketing/ContentSections";
import {
  MarketingCtaBand,
  MarketingPageChrome,
  MarketingPageCtas,
  MarketingPageHero,
  MarketingPageH2,
  MarketingPageSection,
  MarketingRelatedLinks,
  SectionReveal,
} from "@/components/marketing/MarketingPageChrome";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { WHO_ITS_FOR_PAGE } from "@/lib/seo/marketing-pages-content";
import { PUBLIC_PAGE_SEO } from "@/lib/seo/public-pages";
import "@/file-routes";

export function WhoItsForPage() {
  const p = WHO_ITS_FOR_PAGE;

  return (
    <MarketingPageChrome seo={PUBLIC_PAGE_SEO.whoItsFor}>
      <MarketingPageHero eyebrow={p.eyebrow} title={p.h1} lead={p.intro}>
        <MarketingPageCtas location="who_its_for" />
      </MarketingPageHero>

      <ContentSectionList sections={p.sections} startSoft />

      <MarketingPageSection>
        <SectionReveal>
          <div className="mx-auto max-w-2xl">
            <MarketingPageH2 className="text-center">{p.faq.h2}</MarketingPageH2>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {p.faq.items.map((item, index) => (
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
        <MarketingCtaBand title={p.finalCta.h2} body={p.finalCta.body} location="who_its_for" />
        <MarketingRelatedLinks
          links={[
            { to: "/why-feezo", label: "Why Feezo" },
            { to: "/product", label: "Product" },
            { to: "/features", label: "Features" },
            { to: "/pricing", label: "Pricing" },
          ]}
        />
        <nav className="mt-3 flex flex-wrap justify-center gap-2" aria-label="Locations">
          <a
            href="/where-we-serve"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mkt-line)] bg-white px-3.5 py-2 text-[13px] font-semibold text-[var(--mkt-ink)] transition hover:border-[var(--mkt-green)]/40 hover:text-[var(--mkt-green-deep)]"
          >
            Where we serve
          </a>
          <a
            href="/school-fee-management-software-kerala"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mkt-line)] bg-white px-3.5 py-2 text-[13px] font-semibold text-[var(--mkt-ink)] transition hover:border-[var(--mkt-green)]/40 hover:text-[var(--mkt-green-deep)]"
          >
            Kerala
          </a>
        </nav>
      </MarketingPageSection>
    </MarketingPageChrome>
  );
}
