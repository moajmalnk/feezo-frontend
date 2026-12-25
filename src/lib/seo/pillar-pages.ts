import { CANONICAL_ORIGIN, canonicalUrl } from "./canonical";
import { ENTITY_IDS } from "./entityGraph";
import type { ContentSection } from "./content-blocks";
import PILLAR_PAGES_JSON from "./pillar-pages-content.json";

export type PillarPageKey = "schoolFeeManagement" | "schoolAccounting";

export type PillarPageCopy = {
  key: PillarPageKey;
  path: string;
  parentCrumb: { label: string; href: string };
  crumb: string;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  answerCapsule: string;
  roiDefaults: {
    students: number;
    monthlyFeeInr: number;
    lateRatePct: number;
    headline: string;
  };
  /** Optional prose sections shown directly under the hero (answer-first copy). */
  sections?: ContentSection[];
  /** Key capability cards. May be empty when `sections` covers the same ground. */
  highlights: { title: string; body: string }[];
  /** Optional prose sections shown directly after the ROI estimator. */
  bodySections?: ContentSection[];
  /** Optional prose sections shown after the comparison table. */
  afterSections?: ContentSection[];
  comparison: {
    h2: string;
    intro?: string;
    columns: string[];
    rows: string[][];
  };
  cluster: {
    h2: string;
    intro: string;
    category: string;
    keywords: string[];
    /** Guide slugs always shown on the page (in addition to the ranked guides). */
    pinnedSlugs?: string[];
  };
  faq: {
    h2: string;
    items: { q: string; a: string }[];
  };
  cta: { h2: string; body: string };
  relatedLinks: { href: string; label: string }[];
};

type PillarPagesData = { updated: string } & Record<PillarPageKey, PillarPageCopy>;

const PILLAR_PAGES = PILLAR_PAGES_JSON as PillarPagesData;

export const PILLAR_PAGE_CONTENT: PillarPagesData = PILLAR_PAGES;

export type PillarPageSeo = {
  path: string;
  canonical: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogUrl: string;
  ogImage: string;
  jsonLd: Record<string, unknown>[];
};

function pillarPageSeo(page: PillarPageCopy): PillarPageSeo {
  const canonical = canonicalUrl(page.path);
  return {
    path: page.path,
    canonical,
    title: page.title,
    description: page.description,
    ogTitle: page.title,
    ogDescription: page.description,
    ogUrl: canonical,
    ogImage: `${CANONICAL_ORIGIN}/og/feezo-share.jpg`,
    jsonLd: [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Feezo", item: `${CANONICAL_ORIGIN}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: page.parentCrumb.label,
            item: canonicalUrl(page.parentCrumb.href),
          },
          { "@type": "ListItem", position: 3, name: page.crumb, item: canonical },
        ],
      },
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: page.title,
        description: page.description,
        inLanguage: "en-IN",
        dateModified: PILLAR_PAGES.updated,
        isPartOf: { "@id": ENTITY_IDS.website },
        about: { "@id": ENTITY_IDS.software },
        mainEntity: { "@id": ENTITY_IDS.software },
        publisher: { "@id": ENTITY_IDS.organization },
      },
      {
        "@type": "FAQPage",
        "@id": `${canonical}#faq`,
        mainEntity: page.faq.items.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };
}

export const PILLAR_PAGE_SEO: Record<PillarPageKey, PillarPageSeo> = {
  schoolFeeManagement: pillarPageSeo(PILLAR_PAGES.schoolFeeManagement),
  schoolAccounting: pillarPageSeo(PILLAR_PAGES.schoolAccounting),
};
