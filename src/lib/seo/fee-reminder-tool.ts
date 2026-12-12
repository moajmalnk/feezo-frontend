import { CANONICAL_ORIGIN, canonicalUrl } from "./canonical";
import { ENTITY_IDS } from "./entityGraph";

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

export const FEE_REMINDER_TOOL_META = {
  path: "/tools/fee-reminder-generator",
  crumb: "Fee Reminder Generator",
  title: "Free School Fee Reminder Message Generator (WhatsApp, SMS & Email) | Feezo",
  description:
    "Generate polite, firm or final-notice school fee reminder messages for parents on WhatsApp, SMS and Email. Free 1-click copyable templates with due date, amount and late fee.",
  h1: "School Fee Reminder Message Generator for Parents",
  lead: "Create ready-to-send fee due and overdue reminder messages for WhatsApp, SMS and Email in seconds. Choose a tone, enter your school details and copy — or send staff-triggered WhatsApp follow-ups with UPI pay links in Feezo.",
  updated: "2026-12-12",
};

export const FEE_REMINDER_TOOL_FAQS = [
  {
    q: "How do I write a polite school fee reminder message to parents?",
    a: "Keep it brief and respectful: address the parent by name, mention the student and class, state the exact amount and due date, and include a clear payment option (UPI link or office hours). Avoid blaming language in the first reminder.",
  },
  {
    q: "When should schools send fee due messages?",
    a: "Most schools get the best on-time collection by sending three messages: a polite reminder 3–5 days before the due date, a due-date notice on the morning it is due, and a firm follow-up 5–7 days after the due date.",
  },
  {
    q: "What is the ideal length for a fee reminder SMS to parents?",
    a: "Aim for under 160 characters for a single-segment SMS (or under 306 characters for two segments) so DLT templates stay affordable and parents can read the amount and due date at a glance.",
  },
  {
    q: "Can Feezo send these WhatsApp fee reminders automatically?",
    a: "Feezo does not run unattended scheduled WhatsApp or SMS reminders. Staff send 1-click and bulk WhatsApp follow-ups pre-filled with exact pending dues and Cashfree UPI/card payment links. When the parent pays, Feezo issues a numbered PDF receipt.",
  },
];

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

export function buildFeeReminderMessage(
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
          link ? `Pay securely via UPI/Card: ${link}` : "You can pay at the school office or via UPI.",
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
          link ? `Please clear the dues today using this link: ${link}` : "Kindly clear the pending fee at the school office at the earliest.",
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
        link ? `Clear immediately via UPI/Card: ${link}` : "Please settle the balance at the school office within 3 working days.",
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
    polite: "If you have already paid, please disregard this email. Thank you for your timely support.",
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
      link ? `Pay online here: ${link}` : "Payment may be made at the school accounts counter or via UPI/bank transfer.",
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
