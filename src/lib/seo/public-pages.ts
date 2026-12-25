import { BRAND } from "@/lib/brand";
import { formatMoney } from "@/lib/money";
import { MARKETING } from "@/lib/marketing-content";
import {
  LOCATION_CONTENT_UPDATED,
  LOCATION_PAGES,
  WHERE_WE_SERVE_PAGE,
  type LocationCountryKey,
  type LocationCountryPage,
} from "@/lib/seo/location-pages-content";
import {
  CONTACT_PAGE_SEO,
  DOWNLOAD_PAGE,
  FEATURES_PAGE,
  HOME_PAGE,
  PRICING_PAGE,
  PRODUCT_PAGE,
  SETUP_PAGE,
  SIGNUP_PAGE_SEO,
  SUPPORT_PAGE_SEO,
  WHO_ITS_FOR_PAGE,
  WHY_FEEZO_PAGE,
} from "@/lib/seo/marketing-pages-content";
import { blogPath, canonicalUrl } from "@/lib/seo/canonical";
import { parseInlineLinks, type ContentBlock, type ContentSection } from "@/lib/seo/content-blocks";
import { DOWNLOAD_PAGE_CONTENT } from "@/lib/seo/download-page-content";
import { ENTITY_IDS, buildEntityGraph, localBusinessNode } from "@/lib/seo/entityGraph";
import { COMPARE_HUB_SEO, COMPARE_PAGE_SEO } from "@/lib/seo/compare-pages";
import { COLLECTION_RATE_TOOL_SEO } from "@/lib/seo/fee-collection-rate-calculator";
import { FEE_REMINDER_TOOL_SEO } from "@/lib/seo/fee-reminder-tool";
import { LATE_FEE_TOOL_SEO } from "@/lib/seo/late-fee-calculator";
import { PILLAR_PAGE_SEO } from "@/lib/seo/pillar-pages";
import { SOLUTION_PAGE_SEO, SOLUTIONS_HUB_SEO } from "@/lib/seo/solutions-pages";
import { TRUST_PAGE_SEO } from "@/lib/seo/trust-pages";

export const SITE_ORIGIN = "https://www.feezo.app";
export const OG_IMAGE_PATH = "/og/feezo-share.jpg";
export const OG_IMAGE_URL = `${SITE_ORIGIN}${OG_IMAGE_PATH}`;

export type PublicPageKey =
  | "home"
  | "whyFeezo"
  | "whoItsFor"
  | "product"
  | "features"
  | "setup"
  | "pricing"
  | "download"
  | "contact"
  | "support"
  | "signup"
  | "whereWeServe"
  | "about"
  | "editorialPolicy"
  | "pillarFeeManagement"
  | "pillarSchoolAccounting"
  | "pillarKeralaSchools"
  | "solutionsHub"
  | "solutionCbseSchools"
  | "solutionTamilNaduSchools"
  | "solutionKarnatakaSchools"
  | "solutionTuitionCoaching"
  | "compareHub"
  | "compareExcel"
  | "compareTally"
  | "compareTraditionalErp"
  | "toolFeeReminderGenerator"
  | "toolLateFeeCalculator"
  | "toolFeeCollectionRateCalculator"
  | "locationKerala"
  | "locationUae"
  | "locationSaudiArabia"
  | "locationQatar"
  | "locationKuwait"
  | "locationOman"
  | "locationBahrain"
  | "privacy"
  | "terms"
  | "refundPolicy"
  | "paymentPolicy"
  | "dataDeletion";

/** Keep in sync with LEGAL_PAGES in scripts/prerender-public-pages.mjs. */
export const LEGAL_PAGE_SEO = {
  privacy: {
    path: "/privacy",
    crumb: "Privacy Policy",
    title: "Privacy Policy | Feezo School Fee Software",
    description:
      "How Feezo collects, uses, stores and protects school, staff and parent information across the Feezo website, web app and iOS and Android apps.",
  },
  terms: {
    path: "/terms",
    crumb: "Terms of Use",
    title: "Terms of Use | Feezo School Fee Software",
    description:
      "The terms that govern access to and use of Feezo school fee management software by schools, staff, parents and other authorised users.",
  },
  refundPolicy: {
    path: "/refund-policy",
    crumb: "Refund Policy",
    title: "Refund Policy | Feezo Plans & Free Trial",
    description:
      "How the Feezo 14-day free trial, monthly and annual subscriptions, cancellations and refunds work for school and academy plans.",
  },
  paymentPolicy: {
    path: "/payment-policy",
    crumb: "Payment Policy",
    title: "Payment Policy | Feezo Billing & Settlements",
    description:
      "How payments, billing, invoices and settlements work on Feezo, including fee payments collected by schools and subscription billing by MAC ADZ.",
  },
  dataDeletion: {
    path: "/data-deletion",
    crumb: "Data Deletion",
    title: "Account & Data Deletion | Feezo",
    description:
      "Request deletion of your Feezo login and associated personal data: what is deleted, what schools must retain, and how to submit a request.",
  },
} as const;

export type PublicPageSeo = {
  path: string;
  canonical: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogUrl: string;
  ogImage: string;
  /** Open Graph locale override (default en_IN). */
  ogLocale?: string;
  /** HTML / schema language. Defaults from ogLocale or en-IN. */
  htmlLang?: string;
  /** Regional alternates. Emitted only on the homepage and location pages. */
  hreflang?: readonly { hreflang: string; href: string }[];
  noindex?: boolean;
  /** Overrides the robots directive when noindex is set. */
  robots?: string;
  jsonLd: Record<string, unknown>[];
};

function ogLocaleToLang(locale: string): string {
  return locale.replace("_", "-");
}

export function locationHreflangCluster(): { hreflang: string; href: string }[] {
  const gulf = (Object.values(LOCATION_PAGES) as LocationCountryPage[])
    .filter((page) => page.key !== "kerala")
    .map((page) => ({
      hreflang: ogLocaleToLang(page.ogLocale),
      href: canonicalUrl(page.path),
    }));
  return [
    { hreflang: "en-IN", href: `${SITE_ORIGIN}/` },
    ...gulf,
    { hreflang: "x-default", href: `${SITE_ORIGIN}/` },
  ];
}

const JSON_LD_ATTR = "data-feezo-jsonld";

function faqPageLd(items: readonly { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}

function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org/",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${item.path}`,
    })),
  };
}

function contactPageLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: CONTACT_PAGE_SEO.h1,
    url: `${SITE_ORIGIN}/contact`,
    description: CONTACT_PAGE_SEO.description,
    mainEntity: { "@id": `${SITE_ORIGIN}/#localbusiness` },
  };
}

function speakableWebPageLd(opts: {
  path: string;
  name: string;
  headline: string;
  description: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${SITE_ORIGIN}${opts.path}#webpage`,
    url: `${SITE_ORIGIN}${opts.path}`,
    name: opts.name,
    headline: opts.headline,
    description: opts.description,
    isPartOf: { "@id": ENTITY_IDS.website },
    about: { "@id": ENTITY_IDS.software },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", "[data-speakable='intro']"],
    },
  };
}

function pageSeo(
  path: string,
  title: string,
  description: string,
  crumbName: string,
  extraLd: Record<string, unknown>[] = [],
): PublicPageSeo {
  const canonical = canonicalUrl(path);
  return {
    path,
    canonical,
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogUrl: canonical,
    ogImage: OG_IMAGE_URL,
    jsonLd: [
      breadcrumbLd([
        { name: "Feezo", path: "/" },
        { name: crumbName, path },
      ]),
      ...extraLd,
    ],
  };
}

function legalPageSeo(page: {
  path: string;
  crumb: string;
  title: string;
  description: string;
}): PublicPageSeo {
  return pageSeo(page.path, page.title, page.description, page.crumb);
}

function locationSoftwareLd(_page: LocationCountryPage) {
  return { "@id": ENTITY_IDS.software };
}

function locationWebPageLd(page: LocationCountryPage) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${SITE_ORIGIN}${page.path}#webpage`,
    url: `${SITE_ORIGIN}${page.path}`,
    name: page.title,
    headline: page.h1,
    description: page.description,
    inLanguage: ogLocaleToLang(page.ogLocale),
    dateModified: LOCATION_CONTENT_UPDATED,
    isPartOf: { "@id": ENTITY_IDS.website },
    about: { "@id": ENTITY_IDS.software },
    primaryImageOfPage: {
      "@type": "ImageObject",
      url: OG_IMAGE_URL,
    },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", "[data-speakable='intro']"],
    },
  };
}

function locationPageSeo(page: LocationCountryPage): PublicPageSeo {
  const canonical = canonicalUrl(page.path);
  return {
    path: page.path,
    canonical,
    title: page.title,
    description: page.description,
    ogTitle: page.title,
    ogDescription: page.description,
    ogUrl: canonical,
    ogImage: OG_IMAGE_URL,
    ogLocale: page.ogLocale,
    htmlLang: ogLocaleToLang(page.ogLocale),
    hreflang: locationHreflangCluster(),
    jsonLd: [
      breadcrumbLd([
        { name: "Feezo", path: "/" },
        { name: "Where We Serve", path: "/where-we-serve" },
        { name: page.crumbName, path: page.path },
      ]),
      locationWebPageLd(page),
      locationSoftwareLd(page),
      faqPageLd(page.faq.items),
      ...(page.key === "kerala"
        ? [
            localBusinessNode({
              url: `${SITE_ORIGIN}${page.path}`,
              name: "Feezo — Malappuram, Kerala",
            }),
          ]
        : []),
    ],
  };
}

function whereWeServeItemListLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Feezo school fee management locations",
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: WHERE_WE_SERVE_PAGE.locations.items.length,
    itemListElement: WHERE_WE_SERVE_PAGE.locations.items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      description: item.summary,
      url: `${SITE_ORIGIN}${LOCATION_PAGES[item.key].path}`,
    })),
  };
}

function whereWeServeWebPageLd() {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_ORIGIN}/where-we-serve#webpage`,
    url: `${SITE_ORIGIN}/where-we-serve`,
    name: WHERE_WE_SERVE_PAGE.title,
    headline: WHERE_WE_SERVE_PAGE.h1,
    description: WHERE_WE_SERVE_PAGE.description,
    inLanguage: "en",
    dateModified: LOCATION_CONTENT_UPDATED,
    isPartOf: { "@id": ENTITY_IDS.website },
    about: {
      "@type": "SoftwareApplication",
      name: "Feezo",
      applicationCategory: "BusinessApplication",
      areaServed: ["IN", "AE", "SA", "QA", "KW", "OM", "BH"],
    },
    primaryImageOfPage: {
      "@type": "ImageObject",
      url: OG_IMAGE_URL,
    },
  };
}

const LOCATION_SEO_KEYS: Record<LocationCountryKey, PublicPageKey> = {
  kerala: "locationKerala",
  uae: "locationUae",
  saudiArabia: "locationSaudiArabia",
  qatar: "locationQatar",
  kuwait: "locationKuwait",
  oman: "locationOman",
  bahrain: "locationBahrain",
};

export function publicPageKeyForLocation(key: LocationCountryKey): PublicPageKey {
  return LOCATION_SEO_KEYS[key];
}

export const PUBLIC_PAGE_SEO: Record<PublicPageKey, PublicPageSeo> = {
  home: {
    path: "/",
    canonical: `${SITE_ORIGIN}/`,
    title: HOME_PAGE.title,
    description: HOME_PAGE.description,
    ogTitle: HOME_PAGE.title,
    ogDescription: HOME_PAGE.description,
    ogUrl: `${SITE_ORIGIN}/`,
    ogImage: OG_IMAGE_URL,
    htmlLang: "en-IN",
    // Full regional cluster so Gulf location pages stay reciprocal with home.
    hreflang: locationHreflangCluster(),
    // Organization / WebSite / SoftwareApplication come from the shared entity graph.
    jsonLd: [faqPageLd(HOME_PAGE.sections.faq.items)],
  },
  whyFeezo: pageSeo("/why-feezo", WHY_FEEZO_PAGE.title, WHY_FEEZO_PAGE.description, "Why Feezo", [
    speakableWebPageLd({
      path: "/why-feezo",
      name: WHY_FEEZO_PAGE.title,
      headline: WHY_FEEZO_PAGE.h1,
      description: WHY_FEEZO_PAGE.answerCapsule,
    }),
    faqPageLd(WHY_FEEZO_PAGE.faq.items),
  ]),
  whoItsFor: pageSeo(
    "/who-is-feezo-for",
    WHO_ITS_FOR_PAGE.title,
    WHO_ITS_FOR_PAGE.description,
    "Who It's For",
    [faqPageLd(WHO_ITS_FOR_PAGE.faq.items)],
  ),
  product: pageSeo("/product", PRODUCT_PAGE.title, PRODUCT_PAGE.description, "Product", [
    speakableWebPageLd({
      path: "/product",
      name: PRODUCT_PAGE.title,
      headline: PRODUCT_PAGE.h1,
      description: PRODUCT_PAGE.answerCapsule,
    }),
    faqPageLd(PRODUCT_PAGE.faq.items),
  ]),
  features: pageSeo("/features", FEATURES_PAGE.title, FEATURES_PAGE.description, "Features", [
    speakableWebPageLd({
      path: "/features",
      name: FEATURES_PAGE.title,
      headline: FEATURES_PAGE.h1,
      description: FEATURES_PAGE.answerCapsule,
    }),
    faqPageLd(FEATURES_PAGE.faq.items),
  ]),
  setup: pageSeo("/setup", SETUP_PAGE.title, SETUP_PAGE.description, "Setup"),
  pricing: pageSeo("/pricing", PRICING_PAGE.title, PRICING_PAGE.description, "Pricing", [
    faqPageLd(PRICING_PAGE.questions.items),
  ]),
  download: pageSeo("/download", DOWNLOAD_PAGE.title, DOWNLOAD_PAGE.description, "Download", [
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_ORIGIN}/download#app`,
      name: "Feezo",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Android, iOS",
      url: `${SITE_ORIGIN}/download`,
      description: DOWNLOAD_PAGE.description,
      downloadUrl: [
        "https://play.google.com/store/apps/details?id=com.bzole.feezo",
        "https://apps.apple.com/app/id6811416005",
      ],
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
        description: "14-day free trial",
      },
    },
    faqPageLd(DOWNLOAD_PAGE_CONTENT.faqs),
  ]),
  contact: {
    ...pageSeo("/contact", CONTACT_PAGE_SEO.title, CONTACT_PAGE_SEO.description, "Contact", [
      contactPageLd(),
      localBusinessNode({ url: `${SITE_ORIGIN}/contact` }),
      faqPageLd(CONTACT_PAGE_SEO.faq.items),
    ]),
  },
  support: pageSeo("/support", SUPPORT_PAGE_SEO.title, SUPPORT_PAGE_SEO.description, "Support", [
    faqPageLd(SUPPORT_PAGE_SEO.faq.items),
  ]),
  signup: {
    path: "/signup/school",
    canonical: `${SITE_ORIGIN}/signup/school`,
    title: SIGNUP_PAGE_SEO.title,
    description: SIGNUP_PAGE_SEO.description,
    ogTitle: SIGNUP_PAGE_SEO.title,
    ogDescription: SIGNUP_PAGE_SEO.description,
    ogUrl: `${SITE_ORIGIN}/signup/school`,
    ogImage: OG_IMAGE_URL,
    noindex: true,
    robots: "noindex, follow",
    jsonLd: [],
  },
  whereWeServe: pageSeo(
    "/where-we-serve",
    WHERE_WE_SERVE_PAGE.title,
    WHERE_WE_SERVE_PAGE.description,
    "Where We Serve",
    [whereWeServeWebPageLd(), faqPageLd(WHERE_WE_SERVE_PAGE.faq.items), whereWeServeItemListLd()],
  ),
  about: TRUST_PAGE_SEO.about,
  editorialPolicy: TRUST_PAGE_SEO.editorialPolicy,
  pillarFeeManagement: PILLAR_PAGE_SEO.schoolFeeManagement,
  pillarSchoolAccounting: PILLAR_PAGE_SEO.schoolAccounting,
  pillarKeralaSchools: SOLUTION_PAGE_SEO["kerala-schools"],
  solutionsHub: SOLUTIONS_HUB_SEO,
  solutionCbseSchools: SOLUTION_PAGE_SEO["cbse-schools"],
  solutionTamilNaduSchools: SOLUTION_PAGE_SEO["tamil-nadu-schools"],
  solutionKarnatakaSchools: SOLUTION_PAGE_SEO["karnataka-schools"],
  solutionTuitionCoaching: SOLUTION_PAGE_SEO["tuition-and-coaching-centres"],
  compareHub: COMPARE_HUB_SEO,
  compareExcel: COMPARE_PAGE_SEO["feezo-vs-excel"],
  compareTally: COMPARE_PAGE_SEO["feezo-vs-tally"],
  compareTraditionalErp: COMPARE_PAGE_SEO["feezo-vs-traditional-erp"],
  toolFeeReminderGenerator: FEE_REMINDER_TOOL_SEO,
  toolLateFeeCalculator: LATE_FEE_TOOL_SEO,
  toolFeeCollectionRateCalculator: COLLECTION_RATE_TOOL_SEO,
  locationKerala: locationPageSeo(LOCATION_PAGES.kerala),
  locationUae: locationPageSeo(LOCATION_PAGES.uae),
  locationSaudiArabia: locationPageSeo(LOCATION_PAGES.saudiArabia),
  locationQatar: locationPageSeo(LOCATION_PAGES.qatar),
  locationKuwait: locationPageSeo(LOCATION_PAGES.kuwait),
  locationOman: locationPageSeo(LOCATION_PAGES.oman),
  locationBahrain: locationPageSeo(LOCATION_PAGES.bahrain),
  privacy: legalPageSeo(LEGAL_PAGE_SEO.privacy),
  terms: legalPageSeo(LEGAL_PAGE_SEO.terms),
  refundPolicy: legalPageSeo(LEGAL_PAGE_SEO.refundPolicy),
  paymentPolicy: legalPageSeo(LEGAL_PAGE_SEO.paymentPolicy),
  dataDeletion: legalPageSeo(LEGAL_PAGE_SEO.dataDeletion),
};

export const WHATSAPP_PREFILL = "Hi Feezo team, I'd like to know more about Feezo for my school.";

export function whatsappChatUrl(text: string = WHATSAPP_PREFILL): string {
  return `https://wa.me/${BRAND.contact.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function seoMain(inner: string): string {
  return `
<div id="seo-content">
<header style="max-width:40rem;margin:0 auto;padding:1.25rem 1.25rem 0;font-family:system-ui,sans-serif">
  <nav aria-label="Main" style="display:flex;flex-wrap:wrap;gap:0.75rem 1rem;align-items:center;font-size:0.9rem;line-height:1.4">
    <a href="/" style="font-weight:700;color:#1a1c2c;text-decoration:none">Feezo</a>
    <a href="/why-feezo">Why Feezo</a>
    <a href="/who-is-feezo-for">Who It's For</a>
    <a href="/product">Product</a>
    <a href="/features">Features</a>
    <a href="/setup">Setup</a>
    <a href="/pricing">Pricing</a>
    <a href="/blog">Blog</a>
    <a href="/solutions">Solutions</a>
    <a href="/compare">Compare</a>
    <a href="/features/school-fee-management">Fee management</a>
    <a href="/where-we-serve">Locations</a>
    <a href="/download">Download</a>
    <a href="/contact">Contact</a>
    <a href="/signup/school" style="font-weight:600">Start free trial</a>
  </nav>
</header>
<main style="max-width:40rem;margin:0 auto;padding:2rem 1.25rem 3rem;font-family:system-ui,sans-serif;color:#1a1c2c;line-height:1.5">
${inner}
  <p style="margin:2rem 0 0">
    <a href="/">Feezo home</a> ·
    <a href="/signup/school">Start a 14-day trial</a> ·
    <a href="/contact">Contact</a> ·
    <a href="/download">Download the app</a>
  </p>
</main>
</div>`.trim();
}

export function homePrerenderBodyHtml(): string {
  const s = HOME_PAGE.sections;
  return seoMain(`
  <p style="margin:0;font-size:0.875rem;font-weight:600;color:#64748b">${escapeHtml(HOME_PAGE.eyebrow)}</p>
  <h1 style="margin:0.75rem 0 0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(HOME_PAGE.h1)}</h1>
  <p style="margin:0.75rem 0 0;font-size:1.1rem;font-weight:600">${escapeHtml(HOME_PAGE.tagline)}</p>
  <p style="margin:1rem 0 0;font-size:1.05rem;color:#3f3f46">${escapeHtml(HOME_PAGE.intro)}</p>
  <p style="margin:1.25rem 0 0">
    <a href="/signup/school">${escapeHtml(HOME_PAGE.primaryCta)}</a> ·
    <a href="/contact">${escapeHtml(HOME_PAGE.secondaryCta)}</a> ·
    <a href="/download">${escapeHtml(HOME_PAGE.tertiaryCta)}</a>
  </p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(s.whyFeezo.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(s.whyFeezo.body)}</p>
  <p style="margin:0.5rem 0 0"><a href="${s.whyFeezo.href}">${escapeHtml(s.whyFeezo.linkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(s.whoItsFor.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(s.whoItsFor.body)}</p>
  <p style="margin:0.5rem 0 0"><a href="${s.whoItsFor.href}">${escapeHtml(s.whoItsFor.linkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(s.product.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(s.product.body)}</p>
  <p style="margin:0.5rem 0 0"><a href="${s.product.href}">${escapeHtml(s.product.linkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(s.features.h2)}</h2>
  ${s.features.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.h3)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.body)}</p>`,
    )
    .join("\n  ")}
  <p style="margin:0.75rem 0 0"><a href="${s.features.href}">${escapeHtml(s.features.linkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(s.setup.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(s.setup.body)}</p>
  <p style="margin:0.5rem 0 0"><a href="${s.setup.href}">${escapeHtml(s.setup.linkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(s.pricing.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(s.pricing.body)}</p>
  <p style="margin:0.5rem 0 0"><a href="${s.pricing.href}">${escapeHtml(s.pricing.linkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(s.faq.h2)}</h2>
  ${s.faq.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
`);
}

export function whyFeezoPrerenderBodyHtml(): string {
  const p = WHY_FEEZO_PAGE;
  return seoMain(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(p.h1)}</h1>
  <p data-speakable="intro" style="margin:1rem 0 0;color:#3f3f46">${escapeHtml(p.answerCapsule)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.monthlyProblem.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.monthlyProblem.capsule)}</p>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.monthlyProblem.body)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.howFeezoFixes.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.howFeezoFixes.capsule)}</p>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${p.howFeezoFixes.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("\n    ")}
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.whoFor.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.whoFor.capsule)}</p>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.whoFor.body)}</p>
  <p style="margin:0.5rem 0 0"><a href="${p.whoFor.href}">${escapeHtml(p.whoFor.linkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.operatedFrom.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.operatedFrom.capsule)}</p>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.operatedFrom.body)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.faq.h2)}</h2>
  ${p.faq.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
  <p style="margin:1.25rem 0 0">
    <a href="/signup/school">Start free 14-day trial</a> ·
    <a href="/contact">Book a demo</a> ·
    <a href="/who-is-feezo-for">Who It's For</a> ·
    <a href="/product">Product</a> ·
    <a href="/features">Features</a> ·
    <a href="/pricing">Pricing</a>
  </p>
`);
}

export function whoItsForPrerenderBodyHtml(): string {
  const p = WHO_ITS_FOR_PAGE;
  return seoMain(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(p.h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">${escapeHtml(p.intro)}</p>
  <p style="margin:1.25rem 0 0">
    <a href="/signup/school">Start 14-day free trial</a> ·
    <a href="/contact">Book a demo</a>
  </p>
  ${contentSectionsHtml(p.sections)}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.faq.h2)}</h2>
  ${p.faq.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.finalCta.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.finalCta.body)}</p>
  <p style="margin:1rem 0 0">
    <a href="/signup/school">Start 14-day free trial</a> ·
    <a href="/contact">Book a demo</a> ·
    <a href="/why-feezo">Why Feezo</a> ·
    <a href="/product">Product</a> ·
    <a href="/features">Features</a>
  </p>
`);
}

export function productPrerenderBodyHtml(): string {
  const p = PRODUCT_PAGE;
  return seoMain(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(p.h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">${escapeHtml(p.intro)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.whatYouCanDo.h2)}</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${p.whatYouCanDo.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("\n    ")}
  </ul>
  <p style="margin:0.75rem 0 0"><a href="/features">See all features</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.oneSystem.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.oneSystem.body)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.webAndMobile.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.webAndMobile.body)}</p>
  <p style="margin:0.5rem 0 0"><a href="/download">Download the Feezo app</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.faq.h2)}</h2>
  ${p.faq.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.madeFor.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.madeFor.body)}</p>
`);
}

export function featuresPrerenderBodyHtml(): string {
  const p = FEATURES_PAGE;
  return seoMain(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(p.h1)}</h1>
  ${p.features
    .map(
      (f) =>
        `<h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(f.h2)}</h2><p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(f.body)}</p>`,
    )
    .join("\n  ")}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.faq.h2)}</h2>
  ${p.faq.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
`);
}

export function setupPrerenderBodyHtml(): string {
  const p = SETUP_PAGE;
  return seoMain(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(p.h1)}</h1>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.steps.h2)}</h2>
  <ol style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${p.steps.items
      .map(
        (step) =>
          `<li style="margin:0.5rem 0"><strong>${escapeHtml(step.title)}</strong>. ${escapeHtml(step.body)}</li>`,
      )
      .join("\n    ")}
  </ol>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.keepReady.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.keepReady.body)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.needHelp.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.needHelp.body)}</p>
  <p style="margin:1rem 0 0"><a href="/contact">Book a demo</a> · <a href="/signup/school">Start free 14-day trial</a></p>
`);
}

export function pricingPrerenderBodyHtml(): string {
  const p = PRICING_PAGE;
  const plans = MARKETING.pricing.plans;
  return seoMain(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(p.h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">${escapeHtml(p.lead)}</p>
  ${contentSectionsHtml(p.costSections)}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.choosePlan.h2)}</h2>
  ${plans
    .map(
      (plan) => `
  <h3 style="margin:1.25rem 0 0;font-size:1.1rem">${escapeHtml(plan.name)} — ${formatMoney(plan.monthlyInr, "INR")}/month or ${formatMoney(plan.annualInr, "INR")}/year</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(plan.blurb)}</p>
  <ul style="margin:0.5rem 0 0;padding-left:1.25rem">
    ${plan.features.map((f) => `<li>${escapeHtml(f)}</li>`).join("\n    ")}
  </ul>
  <p style="margin:0.5rem 0 0"><a href="/signup/school">Start free 14-day trial</a></p>`,
    )
    .join("\n")}
  ${contentSectionsHtml(p.sections)}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.questions.h2)}</h2>
  ${p.questions.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.cta.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.cta.body)} <a href="/signup/school">Start the 14-day free trial</a></p>
`);
}

export function contactPrerenderBodyHtml(): string {
  const wa = whatsappChatUrl();
  const tel = `tel:${BRAND.contact.phoneE164}`;
  const c = CONTACT_PAGE_SEO;
  return `
<main id="seo-content" style="max-width:40rem;margin:0 auto;padding:4.5rem 1.25rem 3rem;font-family:system-ui,sans-serif;color:#1a1c2c;line-height:1.5">
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(c.h1)}</h1>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(c.bookDemo.h2)}</h2>
  <p style="margin:0.75rem 0 0;font-size:1.05rem;color:#3f3f46">${escapeHtml(c.bookDemo.body)}</p>
  <p style="margin:1rem 0 0"><a href="#demo-form">Book a demo</a> · <a href="/signup/school">Start free trial</a></p>
  ${contentSectionsHtml(c.sections)}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(c.details.h2)}</h2>
  <address style="margin:1rem 0 0;font-style:normal">
    <strong>${escapeHtml(BRAND.legal.operator)}</strong><br />
    ${escapeHtml(BRAND.contact.registeredAddress)}
  </address>
  <ul style="margin:1.25rem 0 0;padding:0;list-style:none">
    <li style="margin:0.5rem 0"><a href="${tel}">Phone: ${escapeHtml(BRAND.contact.phoneDisplay)}</a></li>
    <li style="margin:0.5rem 0"><a href="mailto:${escapeHtml(BRAND.contact.email)}">Email: ${escapeHtml(BRAND.contact.email)}</a></li>
    <li style="margin:0.5rem 0"><a href="${wa}" rel="noopener" target="_blank">WhatsApp: ${escapeHtml(BRAND.contact.whatsappDisplay)}</a></li>
  </ul>
  <p style="margin:1rem 0 0;font-size:0.9rem;color:#64748b">${escapeHtml(BRAND.contact.hours)}. ${escapeHtml(BRAND.contact.responseTime)}.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(c.form.h2)}</h2>
  <form method="post" action="https://api.feezo.app/api/public/contact.php" style="margin-top:1rem;display:grid;gap:0.75rem">
    <label>Name <input name="name" required maxlength="120" autocomplete="name" /></label>
    <label>School / academy name <input name="school" required maxlength="200" autocomplete="organization" /></label>
    <label>Phone <input name="phone" type="tel" required maxlength="32" autocomplete="tel" /></label>
    <label>Email <input name="email" type="email" required maxlength="255" autocomplete="email" /></label>
    <label>City / country <input name="cityCountry" maxlength="120" autocomplete="address-level2" /></label>
    <label>Institute type
      <select name="instituteType">
        <option value="school">School</option>
        <option value="academy">Academy</option>
        <option value="tuition">Tuition</option>
        <option value="other">Other</option>
      </select>
    </label>
    <label>Message <textarea name="message" required maxlength="4000" rows="4"></textarea></label>
    <input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true" />
    <input type="hidden" name="topic" value="demo" />
    <input type="hidden" name="page" value="/contact" />
    <p style="margin:0;font-size:0.8rem;color:#64748b">
      By submitting, you agree to our <a href="/privacy">Privacy Policy</a>.
    </p>
    <button type="submit">Send message</button>
  </form>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(c.faq.h2)}</h2>
  ${c.faq.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
  <p style="margin:2rem 0 0">
    <a href="/">Feezo home</a> ·
    <a href="/signup/school">Start a 14-day trial</a> ·
    <a href="/download">Download the app</a>
  </p>
</main>`.trim();
}

export function downloadPrerenderBodyHtml(): string {
  const p = DOWNLOAD_PAGE;
  const content = DOWNLOAD_PAGE_CONTENT;
  return `
<main id="seo-content" style="max-width:28rem;margin:0 auto;padding:4.5rem 1.25rem 3rem;font-family:system-ui,sans-serif;color:#0B1B33;text-align:center;line-height:1.5">
  <h1 style="margin:0;font-size:1.75rem;letter-spacing:-0.02em">${escapeHtml(p.h1)}</h1>
  <p style="margin:0.75rem 0 0;color:#64748B">${escapeHtml(p.intro)}</p>
  <p style="margin:1.5rem 0 0;display:flex;flex-direction:column;gap:0.75rem;align-items:center">
    <a href="${escapeHtml(BRAND.appStoreUrl)}" rel="noopener" target="_blank">Download Feezo on the App Store</a>
    <a href="${escapeHtml(BRAND.playStoreUrl)}" rel="noopener" target="_blank">Get Feezo on Google Play</a>
  </p>
  <div style="text-align:left">
  ${contentSectionsHtml(content.sections)}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Frequently asked questions</h2>
  ${content.faqs
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
  </div>
  <p style="margin:2rem 0 0">
    <a href="/">Feezo home</a> ·
    <a href="/contact">Contact</a> ·
    <a href="/signup/school">Start a 14-day trial</a>
  </p>
</main>`.trim();
}

export function notFoundPrerenderBodyHtml(): string {
  return `
<main style="max-width:28rem;margin:0 auto;padding:5rem 1.25rem;font-family:system-ui,sans-serif;color:#1a1c2c;text-align:center;line-height:1.5">
  <p style="margin:0;font-size:0.875rem;font-weight:600;color:#64748b">404</p>
  <h1 style="margin:0.75rem 0 0;font-size:1.75rem">Page not found</h1>
  <p style="margin:0.75rem 0 0;color:#64748b">
    That URL is not part of Feezo. Head home or start a free trial.
  </p>
  <p style="margin:1.5rem 0 0;display:flex;gap:1rem;justify-content:center;flex-wrap:wrap">
    <a href="/">Go to homepage</a>
    <a href="/signup/school">Start 14-day trial</a>
  </p>
</main>`.trim();
}

export function whereWeServePrerenderBodyHtml(): string {
  const p = WHERE_WE_SERVE_PAGE;
  return seoMain(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(p.h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">${escapeHtml(p.intro)}</p>
  <p style="margin:1.25rem 0 0">
    <a href="/signup/school">Start your free 14-day trial</a> ·
    <a href="/contact">Contact</a>
  </p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.locations.h2)}</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${p.locations.items
      .map((item) => {
        const country = LOCATION_PAGES[item.key];
        return `<li style="margin:0.5rem 0"><strong>${escapeHtml(item.label)}</strong>: ${escapeHtml(item.summary)} <a href="${country.path}">${escapeHtml(item.linkLabel)}</a></li>`;
      })
      .join("\n    ")}
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.essentials.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.essentials.intro)}</p>
  ${p.essentials.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.title)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.body)}</p>`,
    )
    .join("\n  ")}
  <p style="margin:0.75rem 0 0"><a href="/features">${escapeHtml(p.essentials.featuresLinkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.differences.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.differences.body)}</p>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.differences.detail)}</p>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.differences.closing)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.builtFor.h2)}</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${p.builtFor.items.map((item) => `<li><strong>${escapeHtml(item.title)}</strong>: ${escapeHtml(item.body)}</li>`).join("\n    ")}
  </ul>
  <p style="margin:0.75rem 0 0"><a href="/who-is-feezo-for">${escapeHtml(p.builtFor.whoLinkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.setup.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.setup.body)}</p>
  <p style="margin:0.5rem 0 0"><a href="/setup">Setup</a> · <a href="/pricing">Pricing</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.faq.h2)}</h2>
  ${p.faq.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Related reading</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${p.blogLinks.map((blog) => `<li><a href="${blogPath(blog.slug)}">${escapeHtml(blog.title)}</a></li>`).join("\n    ")}
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(p.finalCta.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(p.finalCta.body)}</p>
  <p style="margin:1rem 0 0">
    <a href="/signup/school">Start free 14-day trial</a> ·
    <a href="/contact">Contact</a> ·
    <a href="/product">Product</a> ·
    <a href="/features">Features</a>
  </p>
`);
}

function inlineLinksHtml(text: string): string {
  return parseInlineLinks(text)
    .map((part) =>
      part.kind === "link"
        ? `<a href="${escapeHtml(part.href)}">${escapeHtml(part.text)}</a>`
        : escapeHtml(part.text),
    )
    .join("");
}

function contentBlocksHtml(blocks: readonly ContentBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === "p") {
        return `<p style="margin:0.75rem 0 0;color:#3f3f46">${inlineLinksHtml(block.text)}</p>`;
      }
      if (block.type === "h3") {
        return `<h3 style="margin:1rem 0 0;font-size:1rem">${escapeHtml(block.text)}</h3>`;
      }
      if (block.type === "list") {
        const tag = block.ordered ? "ol" : "ul";
        return `<${tag} style="margin:0.75rem 0 0;padding-left:1.25rem">${block.items
          .map((item) => `<li>${inlineLinksHtml(item)}</li>`)
          .join("")}</${tag}>`;
      }
      const cell = "padding:0.5rem;border:1px solid #e2e8f0";
      return `<table style="margin:1rem 0 0;width:100%;border-collapse:collapse;font-size:0.9rem"><thead><tr>${block.columns
        .map((c) => `<th style="text-align:left;${cell}">${escapeHtml(c)}</th>`)
        .join("")}</tr></thead><tbody>${block.rows
        .map(
          (row) =>
            `<tr>${row
              .map((c, i) =>
                i === 0
                  ? `<th style="text-align:left;${cell}">${escapeHtml(c)}</th>`
                  : `<td style="${cell}">${escapeHtml(c)}</td>`,
              )
              .join("")}</tr>`,
        )
        .join("")}</tbody></table>`;
    })
    .join("\n  ");
}

function contentSectionsHtml(sections: readonly ContentSection[]): string {
  return sections
    .map(
      (section) =>
        `<h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(section.h2)}</h2>\n  ${contentBlocksHtml(section.blocks)}`,
    )
    .join("\n  ");
}

function legacyLocationBlocksHtml(page: LocationCountryPage): string {
  if (!page.problems || !page.helps || !page.audience || !page.insight || !page.setup) return "";
  return `
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(page.problems.h2)}</h2>
  ${page.problems.intro ? `<p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(page.problems.intro)}</p>` : ""}
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${page.problems.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("\n    ")}
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(page.helps.h2)}</h2>
  ${page.helps.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.title)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.body)}</p>`,
    )
    .join("\n  ")}
  <p style="margin:0.75rem 0 0"><a href="${page.helps.featuresHref}">${escapeHtml(page.helps.featuresLinkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(page.audience.h2)}</h2>
  ${page.audience.intro ? `<p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(page.audience.intro)}</p>` : ""}
  ${page.audience.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.title)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.body)}</p>`,
    )
    .join("\n  ")}
  <p style="margin:0.75rem 0 0"><a href="/who-is-feezo-for">${escapeHtml(page.audience.whoLinkLabel)}</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(page.insight.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(page.insight.body)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(page.setup.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(page.setup.body)}</p>
  <p style="margin:0.5rem 0 0"><a href="/setup">Setup</a> · <a href="/pricing">Pricing</a></p>
`;
}

export function locationCountryPrerenderBodyHtml(page: LocationCountryPage): string {
  return seoMain(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${escapeHtml(page.h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">${escapeHtml(page.intro)}</p>
  <p style="margin:1.25rem 0 0">
    <a href="/signup/school">Start your free 14-day trial</a> ·
    <a href="/contact">Contact</a>
  </p>
  ${page.sections?.length ? contentSectionsHtml(page.sections) : legacyLocationBlocksHtml(page)}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(page.faq.h2)}</h2>
  ${page.faq.items
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${escapeHtml(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${escapeHtml(item.a)}</p>`,
    )
    .join("\n  ")}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Related reading</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${page.blogLinks.map((blog) => `<li><a href="${blogPath(blog.slug)}">${escapeHtml(blog.title)}</a></li>`).join("\n    ")}
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${escapeHtml(page.finalCta.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${escapeHtml(page.finalCta.body)}</p>
  <p style="margin:1rem 0 0">
    <a href="/signup/school">Start free 14-day trial</a> ·
    <a href="/contact">Contact</a> ·
    <a href="/where-we-serve">Where we serve</a> ·
    <a href="/product">Product</a> ·
    <a href="/features">Features</a>
  </p>
`);
}

/** Apply public-page meta tags + JSON-LD in the browser after client navigations. */
function applyHreflang(alternates: PublicPageSeo["hreflang"]): void {
  document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
  if (!alternates?.length) return;
  for (const item of alternates) {
    const link = document.createElement("link");
    link.setAttribute("rel", "alternate");
    link.setAttribute("hreflang", item.hreflang);
    link.setAttribute("href", item.href);
    document.head.appendChild(link);
  }
}

export function applyDocumentSeo(page: PublicPageSeo): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = page.htmlLang ?? ogLocaleToLang(page.ogLocale ?? "en_IN");
  document.title = page.title;
  setMeta('meta[name="description"]', "content", page.description);
  setMeta('meta[property="og:title"]', "content", page.ogTitle);
  setMeta('meta[property="og:description"]', "content", page.ogDescription);
  setMeta('meta[property="og:url"]', "content", page.ogUrl);
  setMeta('meta[property="og:image"]', "content", page.ogImage);
  setMeta('meta[property="og:type"]', "content", "website");
  setMeta('meta[property="og:site_name"]', "content", "Feezo");
  setMeta('meta[property="og:locale"]', "content", page.ogLocale ?? "en_IN");
  setMeta('meta[name="twitter:card"]', "content", "summary_large_image");
  setMeta('meta[name="twitter:image"]', "content", page.ogImage);
  setMeta('meta[name="twitter:title"]', "content", page.ogTitle);
  setMeta('meta[name="twitter:description"]', "content", page.ogDescription);
  setLinkCanonical(page.canonical);
  applyHreflang(page.hreflang);
  if (page.noindex) {
    setMeta('meta[name="robots"]', "content", page.robots ?? "noindex, nofollow");
  } else {
    setMeta(
      'meta[name="robots"]',
      "content",
      "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    );
  }
  applyJsonLd(page.jsonLd);
}

function applyJsonLd(blocks: Record<string, unknown>[]): void {
  // Replace prerendered and prior SPA JSON-LD so client navigations never duplicate.
  document
    .querySelectorAll(`script[type="application/ld+json"], script[${JSON_LD_ATTR}]`)
    .forEach((el) => el.remove());
  // Empty = the page injects its own graph (blog post, author profile).
  if (!blocks.length) return;
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.setAttribute(JSON_LD_ATTR, "1");
  script.text = JSON.stringify(buildEntityGraph(blocks)).replace(/</g, "\\u003c");
  document.head.appendChild(script);
}

export function applyNoindex(): void {
  if (typeof document === "undefined") return;
  setMeta('meta[name="robots"]', "content", "noindex, nofollow");
}

/** Utility pages that Google may crawl, then keep out of the index. */
export function applyNoindexFollow(): void {
  if (typeof document === "undefined") return;
  setMeta('meta[name="robots"]', "content", "noindex, follow");
  document.querySelector('link[rel="canonical"]')?.remove();
}

function setMeta(selector: string, attr: string, value: string): void {
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    if (selector.includes("property=")) {
      const prop = selector.match(/property="([^"]+)"/)?.[1];
      if (prop) el.setAttribute("property", prop);
    } else {
      const name = selector.match(/name="([^"]+)"/)?.[1];
      if (name) el.setAttribute("name", name);
    }
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

function setLinkCanonical(href: string): void {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
}
