import { InlineText } from "@/components/marketing/ContentSections";
import {
  MarketingPageBody,
  MarketingPageChrome,
  MarketingPageH2,
  MarketingPageHero,
  MarketingPageSection,
  MarketingSeoBreadcrumbs,
} from "@/components/marketing/MarketingPageChrome";
import { TRUST_PAGE_CONTENT, TRUST_PAGE_SEO, type TrustPageKey } from "@/lib/seo/trust-pages";

/** /about and /editorial-policy — copy lives in trust-pages-content.json (shared with prerender). */
export function TrustPage({ page }: { page: TrustPageKey }) {
  const content = TRUST_PAGE_CONTENT[page];
  return (
    <MarketingPageChrome seo={TRUST_PAGE_SEO[page]}>
      <MarketingSeoBreadcrumbs items={[{ label: "Home", href: "/" }, { label: content.crumb }]} />
      <MarketingPageHero compactTop title={content.h1} lead={content.intro} speakableLead />
      <MarketingPageSection>
        <div className="mx-auto max-w-3xl space-y-10">
          {content.sections.map((section) => (
            <div key={section.h2}>
              <MarketingPageH2>{section.h2}</MarketingPageH2>
              {section.body ? (
                <MarketingPageBody>
                  <InlineText text={section.body} />
                </MarketingPageBody>
              ) : null}
              {section.items ? (
                <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-[var(--mkt-muted)] sm:text-[16px]">
                  {section.items.map((item) => (
                    <li key={item}>
                      <InlineText text={item} />
                    </li>
                  ))}
                </ul>
              ) : null}
              {section.footer ? (
                <MarketingPageBody>
                  <InlineText text={section.footer} />
                </MarketingPageBody>
              ) : null}
            </div>
          ))}
          <p className="flex flex-wrap gap-x-4 gap-y-2 text-[15px] font-medium">
            {content.links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-[var(--mkt-green-deep)] hover:underline"
              >
                {link.label}
              </a>
            ))}
          </p>
          <p className="text-[13px] text-[var(--mkt-muted)]">
            Last updated {TRUST_PAGE_CONTENT.updated}
          </p>
        </div>
      </MarketingPageSection>
    </MarketingPageChrome>
  );
}
