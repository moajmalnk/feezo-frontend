import { CANONICAL_ORIGIN, canonicalUrl } from "./canonical";
import { ENTITY_IDS } from "./entityGraph";
import TRUST_PAGES_JSON from "./trust-pages-content.json";

export type TrustPageKey = "about" | "editorialPolicy";

export type TrustPageSection = { h2: string; body?: string; items?: string[]; footer?: string };

export type TrustPageCopy = {
  path: string;
  crumb: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections: TrustPageSection[];
  links: { label: string; href: string }[];
};

type TrustPagesData = { updated: string } & Record<TrustPageKey, TrustPageCopy>;

const TRUST_PAGES: TrustPagesData = TRUST_PAGES_JSON;

/** /about and /editorial-policy copy (JSON shared with scripts/prerender-public-pages.mjs). */
export const TRUST_PAGE_CONTENT: TrustPagesData = {
  about: TRUST_PAGES.about,
  editorialPolicy: TRUST_PAGES.editorialPolicy,
  updated: TRUST_PAGES.updated,
};

/** Same shape as PublicPageSeo in public-pages.ts (kept structural to avoid an import cycle). */
export type TrustPageSeo = {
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

function trustPageSeo(page: TrustPageCopy, type: "AboutPage" | "WebPage"): TrustPageSeo {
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
          { "@type": "ListItem", position: 2, name: page.crumb, item: canonical },
        ],
      },
      {
        "@type": type,
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: page.title,
        description: page.description,
        inLanguage: "en-IN",
        dateModified: TRUST_PAGES.updated,
        isPartOf: { "@id": ENTITY_IDS.website },
        about: { "@id": ENTITY_IDS.organization },
        publisher: { "@id": ENTITY_IDS.organization },
      },
    ],
  };
}

export const TRUST_PAGE_SEO: Record<TrustPageKey, TrustPageSeo> = {
  about: trustPageSeo(TRUST_PAGES.about, "AboutPage"),
  editorialPolicy: trustPageSeo(TRUST_PAGES.editorialPolicy, "WebPage"),
};
