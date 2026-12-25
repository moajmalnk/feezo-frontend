import { CANONICAL_ORIGIN, canonicalUrl } from "./canonical";
import { ENTITY_IDS } from "./entityGraph";
import type { ContentSection } from "./content-blocks";
import SOLUTIONS_JSON from "./solutions-content.json";

export type SolutionSlug =
  | "kerala-schools"
  | "cbse-schools"
  | "tamil-nadu-schools"
  | "karnataka-schools"
  | "tuition-and-coaching-centres";

export type SolutionFaq = { q: string; a: string };

export type SolutionPageCopy = {
  slug: SolutionSlug;
  key: string;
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
  spec?: {
    h2: string;
    items: { label: string; value: string }[];
  };
  complianceNotes?: {
    h2: string;
    intro: string;
    items: { title: string; body: string }[];
  };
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
  faq: { h2: string; items: SolutionFaq[] };
  cta: { h2: string; body: string };
  relatedLinks: { href: string; label: string }[];
};

export type SolutionsHubCopy = {
  path: string;
  crumb: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  faq: { h2: string; items: SolutionFaq[] };
};

type SolutionsData = {
  updated: string;
  hub: SolutionsHubCopy;
  pages: Record<SolutionSlug, SolutionPageCopy>;
};

const SOLUTIONS = SOLUTIONS_JSON as SolutionsData;

export const SOLUTIONS_UPDATED = SOLUTIONS.updated;
export const SOLUTIONS_HUB = SOLUTIONS.hub;
export const SOLUTION_PAGES = SOLUTIONS.pages;
export const SOLUTION_SLUGS = Object.keys(SOLUTIONS.pages) as SolutionSlug[];

export function isSolutionSlug(value: string): value is SolutionSlug {
  return value in SOLUTIONS.pages;
}

export type SolutionPageSeo = {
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

function faqLd(canonical: string, items: readonly SolutionFaq[]) {
  return {
    "@type": "FAQPage",
    "@id": `${canonical}#faq`,
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

function solutionPageSeo(page: SolutionPageCopy): SolutionPageSeo {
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
        "@id": `${canonical}#breadcrumb`,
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
        dateModified: SOLUTIONS.updated,
        isPartOf: { "@id": ENTITY_IDS.website },
        about: { "@id": ENTITY_IDS.software },
        mainEntity: { "@id": ENTITY_IDS.software },
        publisher: { "@id": ENTITY_IDS.organization },
        breadcrumb: { "@id": `${canonical}#breadcrumb` },
      },
      faqLd(canonical, page.faq.items),
    ],
  };
}

export const SOLUTIONS_HUB_SEO: SolutionPageSeo = (() => {
  const canonical = canonicalUrl(SOLUTIONS.hub.path);
  return {
    path: SOLUTIONS.hub.path,
    canonical,
    title: SOLUTIONS.hub.title,
    description: SOLUTIONS.hub.description,
    ogTitle: SOLUTIONS.hub.title,
    ogDescription: SOLUTIONS.hub.description,
    ogUrl: canonical,
    ogImage: `${CANONICAL_ORIGIN}/og/feezo-share.jpg`,
    jsonLd: [
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Feezo", item: `${CANONICAL_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: SOLUTIONS.hub.crumb, item: canonical },
        ],
      },
      {
        "@type": "CollectionPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: SOLUTIONS.hub.title,
        description: SOLUTIONS.hub.description,
        inLanguage: "en-IN",
        dateModified: SOLUTIONS.updated,
        isPartOf: { "@id": ENTITY_IDS.website },
        about: { "@id": ENTITY_IDS.software },
        publisher: { "@id": ENTITY_IDS.organization },
        breadcrumb: { "@id": `${canonical}#breadcrumb` },
      },
      faqLd(canonical, SOLUTIONS.hub.faq.items),
    ],
  };
})();

export const SOLUTION_PAGE_SEO: Record<SolutionSlug, SolutionPageSeo> = {
  "kerala-schools": solutionPageSeo(SOLUTIONS.pages["kerala-schools"]),
  "cbse-schools": solutionPageSeo(SOLUTIONS.pages["cbse-schools"]),
  "tamil-nadu-schools": solutionPageSeo(SOLUTIONS.pages["tamil-nadu-schools"]),
  "karnataka-schools": solutionPageSeo(SOLUTIONS.pages["karnataka-schools"]),
  "tuition-and-coaching-centres": solutionPageSeo(SOLUTIONS.pages["tuition-and-coaching-centres"]),
};
