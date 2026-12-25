import { CANONICAL_ORIGIN, canonicalUrl } from "./canonical";
import type { ContentSection } from "./content-blocks";
import { ENTITY_IDS } from "./entityGraph";
import FEE_REMINDER_JSON from "./fee-reminder-tool-content.json";

export type ReminderTone = "polite" | "firm" | "final";
export type ReminderChannel = "whatsapp" | "sms" | "email";

export type ReminderVariables = {
  schoolName: string;
  parentName: string;
  studentName: string;
  className: string;
  amount: string;
  dueDate: string;
  lateFee: string;
  payLink: string;
};

const CONTENT = FEE_REMINDER_JSON as unknown as {
  updated: string;
  meta: {
    title: string;
    description: string;
    eyebrow: string;
    h1: string;
    lead: string;
    generatorH2: string;
  };
  enterpriseNote: { text: string; linkLabel: string; href: string };
  sections: ContentSection[];
  faqs: { q: string; a: string }[];
  faqH2: string;
  cta: { title: string; body: string };
  relatedLinks: { href: string; label: string }[];
};

export const FEE_REMINDER_TOOL_META = {
  path: "/tools/fee-reminder-generator",
  crumb: "Fee Reminder Generator",
  title: CONTENT.meta.title,
  description: CONTENT.meta.description,
  eyebrow: CONTENT.meta.eyebrow,
  h1: CONTENT.meta.h1,
  lead: CONTENT.meta.lead,
  generatorH2: CONTENT.meta.generatorH2,
  updated: CONTENT.updated,
};

export const FEE_REMINDER_ENTERPRISE_NOTE = CONTENT.enterpriseNote;
export const FEE_REMINDER_TOOL_SECTIONS = CONTENT.sections;
export const FEE_REMINDER_TOOL_FAQ_H2 = CONTENT.faqH2;
export const FEE_REMINDER_TOOL_CTA = CONTENT.cta;
export const FEE_REMINDER_TOOL_RELATED = CONTENT.relatedLinks;

export const FEE_REMINDER_TOOL_FAQS = CONTENT.faqs;

export const FEE_REMINDER_TOOL_SEO = (() => {
  const canonical = canonicalUrl(FEE_REMINDER_TOOL_META.path);
  return {
    path: FEE_REMINDER_TOOL_META.path,
    canonical,
    title: FEE_REMINDER_TOOL_META.title,
    description: FEE_REMINDER_TOOL_META.description,
    ogTitle: FEE_REMINDER_TOOL_META.title,
    ogDescription: FEE_REMINDER_TOOL_META.description,
    ogUrl: canonical,
    ogImage: `${CANONICAL_ORIGIN}/og/feezo-share.jpg`,
    jsonLd: [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Feezo", item: `${CANONICAL_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Tools", item: canonical },
          { "@type": "ListItem", position: 3, name: FEE_REMINDER_TOOL_META.crumb, item: canonical },
        ],
      },
      {
        "@type": "WebApplication",
        "@id": `${canonical}#webapp`,
        name: "Feezo School Fee Reminder Message Generator",
        url: canonical,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        browserRequirements: "Requires JavaScript",
        inLanguage: "en-IN",
        description: FEE_REMINDER_TOOL_META.description,
        isPartOf: { "@id": ENTITY_IDS.website },
        publisher: { "@id": ENTITY_IDS.organization },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${canonical}#faq`,
        mainEntity: FEE_REMINDER_TOOL_FAQS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };
})();

function buildRawReminderMessage(
  tone: ReminderTone,
  channel: ReminderChannel,
  vars: ReminderVariables,
): { subject?: string; body: string } {
  const school = vars.schoolName.trim() || "[School Name]";
  const parent = vars.parentName.trim() || "Parent";
  const student = vars.studentName.trim() || "[Student Name]";
  const cls = vars.className.trim() ? ` (${vars.className.trim()})` : "";
  const amount = vars.amount.trim() || "₹2,500";
  const due = vars.dueDate.trim() || "10th of this month";
  const late = vars.lateFee.trim();
  const link = vars.payLink.trim();

  const lateLine = late ? ` A late fee of ${late} applies after the due date.` : "";
  const payLine = link ? `Pay online: ${link}` : "Please pay at the school office or via UPI.";

  if (channel === "sms") {
    if (tone === "polite") {
      return {
        body: `${school}: Gentle reminder — fee of ${amount} for ${student}${cls} is due on ${due}.${lateLine} ${payLine} Ignore if paid.`,
      };
    }
    if (tone === "firm") {
      return {
        body: `${school}: Fee of ${amount} for ${student}${cls} was due on ${due} and is pending.${lateLine} Please clear at the earliest. ${payLine}`,
      };
    }
    return {
      body: `${school} FINAL NOTICE: Overdue fee of ${amount} for ${student}${cls} (due ${due}).${lateLine} Clear within 3 days to avoid late action. ${payLine}`,
    };
  }

  if (channel === "whatsapp") {
    if (tone === "polite") {
      return {
        body: [
          `Dear ${parent},`,
          "",
          `Warm greetings from *${school}*.`,
          `This is a gentle reminder that the school fee of *${amount}* for *${student}${cls}* is due on *${due}*.`,
          late ? `Note: A late fee of *${late}* applies after ${due}.` : "",
          "",
          link
            ? `Pay securely via UPI/Card: ${link}`
            : "You can pay at the school office or via UPI.",
          "",
          "Please ignore this message if you have already paid. Thank you!",
          `— Accounts Office, ${school}`,
        ]
          .filter((l, i, a) => !(l === "" && (a[i - 1] === "" || i === a.length - 1)))
          .join("\n"),
      };
    }
    if (tone === "firm") {
      return {
        body: [
          `Dear ${parent},`,
          "",
          `Our records show that the school fee of *${amount}* for *${student}${cls}* (due *${due}*) is still pending.`,
          late ? `A late fee of *${late}* is applicable on overdue balances.` : "",
          "",
          link
            ? `Please clear the dues today using this link: ${link}`
            : "Kindly clear the pending fee at the school office at the earliest.",
          "",
          "If you have already made the payment, please share the receipt so we can update our records.",
          `— Accounts Office, ${school}`,
        ]
          .filter((l, i, a) => !(l === "" && (a[i - 1] === "" || i === a.length - 1)))
          .join("\n"),
      };
    }
    return {
      body: [
        `Dear ${parent},`,
        "",
        `*FINAL FEE REMINDER — ${school}*`,
        `Despite earlier reminders, the fee of *${amount}* for *${student}${cls}* (due *${due}*) remains unpaid.`,
        late ? `Please note that a late fee of *${late}* now applies.` : "",
        "",
        link
          ? `Clear immediately via UPI/Card: ${link}`
          : "Please settle the balance at the school office within 3 working days.",
        "",
        "If you are facing any difficulty, please contact the school office directly so we can assist.",
        `— Principal & Accounts Office, ${school}`,
      ]
        .filter((l, i, a) => !(l === "" && (a[i - 1] === "" || i === a.length - 1)))
        .join("\n"),
    };
  }

  // Email
  const subjects: Record<ReminderTone, string> = {
    polite: `Fee Reminder: ${student}${cls} — Due ${due} | ${school}`,
    firm: `Pending School Fee Notice: ${student}${cls} (${amount}) | ${school}`,
    final: `Final Notice: Overdue School Fee for ${student}${cls} | ${school}`,
  };
  const openings: Record<ReminderTone, string> = {
    polite: `This is a friendly reminder that the tuition/school fee of ${amount} for ${student}${cls} is due on ${due}.`,
    firm: `Our accounts register indicates that the school fee of ${amount} for ${student}${cls}, due on ${due}, is still pending.`,
    final: `This is a final reminder regarding the overdue school fee of ${amount} for ${student}${cls} (original due date: ${due}).`,
  };
  const closings: Record<ReminderTone, string> = {
    polite:
      "If you have already paid, please disregard this email. Thank you for your timely support.",
    firm: "Kindly settle the pending amount at the earliest, or reply with your payment receipt if already paid.",
    final:
      "Please clear the outstanding balance within 3 working days, or contact the school office immediately to discuss a payment schedule.",
  };

  return {
    subject: subjects[tone],
    body: [
      `Dear ${parent},`,
      "",
      openings[tone],
      late ? `Please note that a late fee of ${late} applies after the due date.` : "",
      "",
      link
        ? `Pay online here: ${link}`
        : "Payment may be made at the school accounts counter or via UPI/bank transfer.",
      "",
      closings[tone],
      "",
      "Regards,",
      `Accounts Office, ${school}`,
    ]
      .filter((l, i, a) => !(l === "" && (a[i - 1] === "" || i === a.length - 1)))
      .join("\n"),
  };
}

/** SMS stays at 160 characters only with GSM-7 text: "₹" and dashes push it to the 70-character limit. */
export function toSmsSafe(text: string): string {
  return text
    // eslint-disable-next-line no-restricted-syntax -- converts the rupee glyph for GSM-7 SMS text
    .replace(/₹\s?/g, "Rs.")
    .replace(/[—–]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

export function buildFeeReminderMessage(
  tone: ReminderTone,
  channel: ReminderChannel,
  vars: ReminderVariables,
): { subject?: string; body: string } {
  const message = buildRawReminderMessage(tone, channel, vars);
  return channel === "sms" ? { ...message, body: toSmsSafe(message.body) } : message;
}
