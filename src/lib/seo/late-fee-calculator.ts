import { CANONICAL_ORIGIN, canonicalUrl } from "./canonical";
import { ENTITY_IDS } from "./entityGraph";

export type LateFeeMode = "per-day" | "per-week" | "slab";

export type LateFeeInstallment = {
  name: string;
  amount: number;
  dueDate: string;
  paidDate: string;
};

export const LATE_FEE_TOOL_META = {
  path: "/tools/late-fee-calculator",
  crumb: "Late-fee calculator",
  title: "School Late-Fee and Installment Fine Calculator (India) | Feezo",
  description:
    "Free school late-fee calculator for Indian offices. Compute per-day, per-week or slab fines across term installments, then copy or WhatsApp the breakdown.",
  h1: "School Late-Fee and Installment Fine Calculator for India",
  lead: "Enter each installment, due date and payment date. Choose a per-day, per-week or slab fine. Copy the breakdown for the parent or the office register, then record the adjustment and send a staff-triggered follow-up from Feezo.",
  updated: "2026-12-12",
};

export const LATE_FEE_TOOL_FAQS = [
  {
    q: "How do Indian schools usually calculate late fees?",
    a: "Most offices use a flat amount after the due date, a per-day or per-week fine, or slabs such as ₹50 after 7 days and ₹150 after 15 days. Publish the rule with the fee notice before you apply it.",
  },
  {
    q: "Should a late fee apply to each installment separately?",
    a: "Yes. If Term 1 is paid and Term 2 is late, fine only Term 2. Mixing installments is how parents dispute the total.",
  },
  {
    q: "Can I share this breakdown on WhatsApp?",
    a: "Yes. After you calculate, copy the summary or open WhatsApp with the same text. This tool does not send the message for you.",
  },
  {
    q: "Does Feezo apply late-fee rules automatically?",
    a: "Feezo tracks overdue status from due dates and lets the office record fee adjustments on the student balance. It does not apply a per-day or slab late-fee engine automatically. Use this calculator for instant slab or per-day fines, then record the adjustment and send a staff-triggered follow-up from Feezo.",
  },
];

export const LATE_FEE_TOOL_SEO = (() => {
  const canonical = canonicalUrl(LATE_FEE_TOOL_META.path);
  return {
    path: LATE_FEE_TOOL_META.path,
    canonical,
    title: LATE_FEE_TOOL_META.title,
    description: LATE_FEE_TOOL_META.description,
    ogTitle: LATE_FEE_TOOL_META.title,
    ogDescription: LATE_FEE_TOOL_META.description,
    ogUrl: canonical,
    ogImage: `${CANONICAL_ORIGIN}/og/feezo-share.jpg`,
    jsonLd: [
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Feezo", item: `${CANONICAL_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: LATE_FEE_TOOL_META.crumb, item: canonical },
        ],
      },
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: LATE_FEE_TOOL_META.title,
        description: LATE_FEE_TOOL_META.description,
        inLanguage: "en-IN",
        dateModified: LATE_FEE_TOOL_META.updated,
        isPartOf: { "@id": ENTITY_IDS.website },
        about: { "@id": `${canonical}#webapp` },
        publisher: { "@id": ENTITY_IDS.organization },
        breadcrumb: { "@id": `${canonical}#breadcrumb` },
      },
      {
        "@type": "WebApplication",
        "@id": `${canonical}#webapp`,
        name: "Feezo School Late-Fee and Installment Fine Calculator",
        url: canonical,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        browserRequirements: "Requires JavaScript",
        inLanguage: "en-IN",
        description: LATE_FEE_TOOL_META.description,
        isPartOf: { "@id": ENTITY_IDS.website },
        publisher: { "@id": ENTITY_IDS.organization },
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      },
      {
        "@type": "FAQPage",
        "@id": `${canonical}#faq`,
        mainEntity: LATE_FEE_TOOL_FAQS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };
})();

function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00`);
  const to = Date.parse(`${toIso}T00:00:00`);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  return Math.max(0, Math.round((to - from) / 86_400_000));
}

export function calculateLateFee(input: {
  mode: LateFeeMode;
  perDay: number;
  perWeek: number;
  slabAfterDays: number;
  slabAmount: number;
  slabAfterDays2: number;
  slabAmount2: number;
  installments: LateFeeInstallment[];
}): {
  rows: Array<LateFeeInstallment & { daysLate: number; fine: number; total: number }>;
  fineTotal: number;
  amountTotal: number;
  grandTotal: number;
} {
  const rows = input.installments.map((row) => {
    const daysLate = row.paidDate && row.dueDate ? daysBetween(row.dueDate, row.paidDate) : 0;
    let fine = 0;
    if (daysLate > 0) {
      if (input.mode === "per-day") fine = daysLate * Math.max(0, input.perDay);
      else if (input.mode === "per-week") fine = Math.ceil(daysLate / 7) * Math.max(0, input.perWeek);
      else {
        if (daysLate >= input.slabAfterDays2) fine = Math.max(0, input.slabAmount2);
        else if (daysLate >= input.slabAfterDays) fine = Math.max(0, input.slabAmount);
      }
    }
    const amount = Math.max(0, row.amount);
    return { ...row, daysLate, fine, total: amount + fine };
  });
  const fineTotal = rows.reduce((sum, row) => sum + row.fine, 0);
  const amountTotal = rows.reduce((sum, row) => sum + Math.max(0, row.amount), 0);
  return { rows, fineTotal, amountTotal, grandTotal: amountTotal + fineTotal };
}

export function formatLateFeeSummary(
  schoolName: string,
  result: ReturnType<typeof calculateLateFee>,
): string {
  const lines = [
    `${schoolName.trim() || "School"} late-fee breakdown`,
    ...result.rows.map(
      (row) =>
        `${row.name || "Installment"}: ₹${Math.round(row.amount)} + late fee ₹${Math.round(row.fine)} (${row.daysLate} day(s) late) = ₹${Math.round(row.total)}`,
    ),
    `Installments: ₹${Math.round(result.amountTotal)}`,
    `Late fees: ₹${Math.round(result.fineTotal)}`,
    `Total payable: ₹${Math.round(result.grandTotal)}`,
    "Calculated with Feezo: https://www.feezo.app/tools/late-fee-calculator",
  ];
  return lines.join("\n");
}
