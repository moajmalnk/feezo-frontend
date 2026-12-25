import { CANONICAL_ORIGIN, canonicalUrl } from "./canonical";
import { ENTITY_IDS } from "./entityGraph";
import type { ContentSection } from "./content-blocks";
import COMPARE_JSON from "./compare-pages-content.json";

export type CompareSlug = "feezo-vs-excel" | "feezo-vs-tally" | "feezo-vs-traditional-erp";

export type CompareFaq = { q: string; a: string };

export type ComparePageCopy = {
  slug: CompareSlug;
  path: string;
  crumb: string;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  verdict: string;
  matrix: {
    h2: string;
    intro: string;
    columns: string[];
    rows: string[][];
  };
  whenToChoose: {
    h2: string;
    chooseThemTitle: string;
    chooseThem: string[];
    chooseFeezoTitle: string;
    chooseFeezo: string[];
  };
  calculator: {
    headline: string;
    intro: string;
    students: number;
    monthlyFeeInr: number;
    lateRatePct: number;
    hoursPerMonth: number;
  };
  faq: { h2: string; items: CompareFaq[] };
  cta: { h2: string; body: string };
  relatedLinks: { href: string; label: string }[];
};

export type CompareHubCopy = {
  path: string;
  crumb: string;
  title: string;
  description: string;
  eyebrow?: string;
  h1: string;
  lead: string;
  sections?: ContentSection[];
  faq: { h2: string; items: CompareFaq[] };
  cta?: { h2: string; body: string; links: { label: string; href: string }[] };
};

type ComparePagesData = {
  updated: string;
  hub: CompareHubCopy;
  pages: Record<CompareSlug, ComparePageCopy>;
};

const COMPARE = COMPARE_JSON as unknown as ComparePagesData;

export const COMPARE_UPDATED = COMPARE.updated;
export const COMPARE_HUB = COMPARE.hub;
export const COMPARE_PAGES = COMPARE.pages;
export const COMPARE_SLUGS = Object.keys(COMPARE.pages) as CompareSlug[];

export function isCompareSlug(value: string): value is CompareSlug {
  return value in COMPARE.pages;
}

export type ComparePageSeo = {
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

function faqLd(canonical: string, items: readonly CompareFaq[]) {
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

function comparePageSeo(page: ComparePageCopy): ComparePageSeo {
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
          { "@type": "ListItem", position: 2, name: "Compare", item: canonicalUrl("/compare") },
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
        dateModified: COMPARE.updated,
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

export const COMPARE_HUB_SEO: ComparePageSeo = (() => {
  const canonical = canonicalUrl(COMPARE.hub.path);
  return {
    path: COMPARE.hub.path,
    canonical,
    title: COMPARE.hub.title,
    description: COMPARE.hub.description,
    ogTitle: COMPARE.hub.title,
    ogDescription: COMPARE.hub.description,
    ogUrl: canonical,
    ogImage: `${CANONICAL_ORIGIN}/og/feezo-share.jpg`,
    jsonLd: [
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Feezo", item: `${CANONICAL_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: COMPARE.hub.crumb, item: canonical },
        ],
      },
      {
        "@type": "CollectionPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: COMPARE.hub.title,
        description: COMPARE.hub.description,
        inLanguage: "en-IN",
        dateModified: COMPARE.updated,
        isPartOf: { "@id": ENTITY_IDS.website },
        about: { "@id": ENTITY_IDS.software },
        publisher: { "@id": ENTITY_IDS.organization },
        breadcrumb: { "@id": `${canonical}#breadcrumb` },
      },
      faqLd(canonical, COMPARE.hub.faq.items),
    ],
  };
})();

export const COMPARE_PAGE_SEO: Record<CompareSlug, ComparePageSeo> = {
  "feezo-vs-excel": comparePageSeo(COMPARE.pages["feezo-vs-excel"]),
  "feezo-vs-tally": comparePageSeo(COMPARE.pages["feezo-vs-tally"]),
  "feezo-vs-traditional-erp": comparePageSeo(COMPARE.pages["feezo-vs-traditional-erp"]),
};
