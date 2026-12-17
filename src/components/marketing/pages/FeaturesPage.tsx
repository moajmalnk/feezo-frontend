import { BellRing, ClipboardList, LineChart, Receipt } from "lucide-react";

import {
  MarketingCtaBand,
  MarketingFeatureRow,
  MarketingPageChrome,
  MarketingPageHero,
  MarketingPageH2,
  MarketingPageSection,
  MarketingRelatedLinks,
} from "@/components/marketing/MarketingPageChrome";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { FEATURES_PAGE } from "@/lib/seo/marketing-pages-content";
import { PUBLIC_PAGE_SEO } from "@/lib/seo/public-pages";

const FEATURE_ICONS = [Receipt, BellRing, ClipboardList, LineChart] as const;

export function FeaturesPage() {
  const p = FEATURES_PAGE;

  return (
    <MarketingPageChrome seo={PUBLIC_PAGE_SEO.features}>
      <MarketingPageHero eyebrow="Features" title={p.h1} lead={p.answerCapsule} speakableLead />

      <MarketingPageSection soft>
        <MarketingPageH2 className="text-center">What Feezo includes</MarketingPageH2>
        <div className="mx-auto mt-6 max-w-3xl space-y-4">
          {p.features.map((feature, index) => (
            <MarketingFeatureRow
              key={feature.h2}
              icon={FEATURE_ICONS[index] ?? Receipt}
              title={feature.h2}
              body={feature.body}
              headingLevel="h3"
            />
          ))}
        </div>
      </MarketingPageSection>

      <MarketingPageSection>
        <MarketingPageH2 className="text-center">{p.faq.h2}</MarketingPageH2>
        <Accordion type="single" collapsible className="mx-auto mt-6 max-w-3xl">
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
      </MarketingPageSection>

      <MarketingPageSection>
        <MarketingCtaBand
          title="Try these features with your school data"
          body="Start a free 14-day trial, or book a demo and we will walk you through receipts, reminders and reports."
          location="features"
        />
        <MarketingRelatedLinks
          links={[
            { to: "/features/school-fee-management", label: "Fee management pillar" },
            { to: "/features/school-accounting", label: "School accounting" },
            { to: "/product", label: "Product" },
            { to: "/pricing", label: "Pricing" },
            { to: "/blog", label: "Blog" },
            { to: "/download", label: "Download app" },
          ]}
        />
      </MarketingPageSection>
    </MarketingPageChrome>
  );
}
