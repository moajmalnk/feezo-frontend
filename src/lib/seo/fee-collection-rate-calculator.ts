import { CANONICAL_ORIGIN, canonicalUrl } from "./canonical";
import { ENTITY_IDS } from "./entityGraph";

export const COLLECTION_RATE_TOOL_META = {
  path: "/tools/fee-collection-rate-calculator",
  crumb: "Collection-rate calculator",
  title: "School Fee Collection Rate, DSO and Cash-Flow Calculator | Feezo",
  description:
    "Free school fee collection efficiency calculator. Compute collection rate, days sales outstanding and working capital trapped in overdue fees, then copy or print the summary.",
  h1: "School Fee Collection Efficiency and Cash-Flow Leak Calculator",
  lead: "Enter billed fees, collected fees and overdue balances. See collection rate, DSO and the cash sitting in unpaid fees — then use Feezo to close the leak.",
  updated: "2026-12-12",
  blogHref: "/blog/school-fee-collection-stop-chasing-payments",
  blogLabel: "Stop chasing school fee payments",
};

export const COLLECTION_RATE_TOOL_FAQS = [
  {
    q: "What is a school fee collection rate?",
    a: "Collection rate is fees collected divided by fees billed for the same period, shown as a percentage. A 92% rate means ₹8 of every ₹100 billed is still outstanding.",
  },
  {
    q: "How do we estimate days sales outstanding for school fees?",
    a: "A simple office DSO is overdue fees divided by average daily billed fees. If you billed ₹30,00,000 in 100 days and ₹4,50,000 is overdue, DSO is about 15 days.",
  },
  {
    q: "What does working capital trapped in overdue fees mean?",
    a: "It is cash the school has already earned on paper but cannot spend because parents have not paid. Salaries, vendor bills and bus diesel still go out on time.",
  },
  {
    q: "How does Feezo help raise collection rate?",
    a: "Feezo shows live pending dues, numbered receipts and parent reminders. WhatsApp integration is on Enterprise. Start a trial and measure the same collection-rate formula after one fee cycle.",
  },
];

export const COLLECTION_RATE_TOOL_SEO = (() => {
  const canonical = canonicalUrl(COLLECTION_RATE_TOOL_META.path);
  return {
    path: COLLECTION_RATE_TOOL_META.path,
    canonical,
    title: COLLECTION_RATE_TOOL_META.title,
    description: COLLECTION_RATE_TOOL_META.description,
    ogTitle: COLLECTION_RATE_TOOL_META.title,
    ogDescription: COLLECTION_RATE_TOOL_META.description,
    ogUrl: canonical,
    ogImage: `${CANONICAL_ORIGIN}/og/feezo-share.jpg`,
    jsonLd: [
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Feezo", item: `${CANONICAL_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: COLLECTION_RATE_TOOL_META.crumb, item: canonical },
        ],
      },
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: COLLECTION_RATE_TOOL_META.title,
        description: COLLECTION_RATE_TOOL_META.description,
        inLanguage: "en-IN",
        dateModified: COLLECTION_RATE_TOOL_META.updated,
        isPartOf: { "@id": ENTITY_IDS.website },
        about: { "@id": `${canonical}#webapp` },
        publisher: { "@id": ENTITY_IDS.organization },
        breadcrumb: { "@id": `${canonical}#breadcrumb` },
      },
      {
        "@type": "WebApplication",
        "@id": `${canonical}#webapp`,
        name: "Feezo School Fee Collection Rate and Cash-Flow Calculator",
        url: canonical,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        browserRequirements: "Requires JavaScript",
        inLanguage: "en-IN",
        description: COLLECTION_RATE_TOOL_META.description,
        isPartOf: { "@id": ENTITY_IDS.website },
        publisher: { "@id": ENTITY_IDS.organization },
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      },
      {
        "@type": "FAQPage",
        "@id": `${canonical}#faq`,
        mainEntity: COLLECTION_RATE_TOOL_FAQS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };
})();

export function calculateCollectionMetrics(input: {
  billed: number;
  collected: number;
  overdue: number;
  periodDays: number;
}): {
  collectionRatePct: number;
  outstanding: number;
  dsoDays: number;
  annualTrapped: number;
} {
  const billed = Math.max(0, input.billed);
  const collected = Math.max(0, input.collected);
  const overdue = Math.max(0, input.overdue);
  const periodDays = Math.max(1, input.periodDays);
  const collectionRatePct = billed > 0 ? (collected / billed) * 100 : 0;
  const outstanding = Math.max(0, billed - collected);
  const dailyBilled = billed / periodDays;
  const dsoDays = dailyBilled > 0 ? overdue / dailyBilled : 0;
  const annualTrapped = overdue * (365 / periodDays);
  return { collectionRatePct, outstanding, dsoDays, annualTrapped };
}

export function formatCollectionSummary(
  schoolName: string,
  input: { billed: number; collected: number; overdue: number; periodDays: number },
  metrics: ReturnType<typeof calculateCollectionMetrics>,
): string {
  return [
    `${schoolName.trim() || "School"} fee collection summary`,
    `Period: ${input.periodDays} days`,
    `Billed: ₹${Math.round(input.billed)}`,
    `Collected: ₹${Math.round(input.collected)}`,
    `Overdue: ₹${Math.round(input.overdue)}`,
    `Collection rate: ${metrics.collectionRatePct.toFixed(1)}%`,
    `Outstanding: ₹${Math.round(metrics.outstanding)}`,
    `DSO: ${metrics.dsoDays.toFixed(1)} days`,
    `Illustrative annual working capital in overdue fees: ₹${Math.round(metrics.annualTrapped)}`,
    "Calculated with Feezo: https://www.feezo.app/tools/fee-collection-rate-calculator",
  ].join("\n");
}
