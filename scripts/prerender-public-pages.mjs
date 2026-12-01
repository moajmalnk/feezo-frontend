/**
 * Post-build: inject per-route SEO head + crawlable body HTML for public pages.
 * Reads dist/index.html (Vite output) and writes prerendered routes + not-found.html.
 */
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");

const SITE = "https://www.feezo.app";
const OG_IMAGE = `${SITE}/og/feezo-share.jpg`;

const BRAND = {
  name: "Feezo",
  email: "info@feezo.app",
  supportEmail: "support@feezo.app",
  phoneDisplay: "+91 94473 39048",
  phoneE164: "+919447339048",
  whatsappDisplay: "+91 94473 39048",
  whatsappNumber: "919447339048",
  location: "Malappuram, Kerala",
  registeredAddress:
    "Building No. 15-566/G, Kuzhimanna, Melekeezhisseri, Malappuram, Kerala - 673641",
  operator: "MAC ADZ",
  hours: "Mon – Sat · 9:30 AM – 6:30 PM IST",
  responseTime: "Replies within 1 business day",
  playStoreUrl: "https://play.google.com/store/apps/details?id=com.bzole.feezo",
  appStoreUrl: "https://apps.apple.com/in/app/feezo/id6811416005",
  mark: "/icons/feezo-mark.webp",
};

const WA_PREFILL = "Hi Feezo team, I'd like to know more about Feezo for my school.";

/** Keep in sync with feezo-frontend/src/lib/plan-catalog.ts + backend lib/plan_catalog.php */
const PLANS = [
  {
    name: "Basic",
    monthlyInr: 899,
    annualInr: 9499,
    blurb: "Core school ops, fees, and reporting.",
    features: [
      "Financial module",
      "Student & class management",
      "Staff & vehicle management",
      "Analytical reporting",
      "Manual fee reminders",
    ],
  },
  {
    name: "Premium",
    monthlyInr: 1499,
    annualInr: 16499,
    blurb: "Fee collection, extra users, and branches.",
    features: ["Everything in Basic", "Fee collection", "Extra user access", "Multiple branches"],
  },
  {
    name: "Enterprise",
    monthlyInr: 2299,
    annualInr: 25499,
    blurb: "Full platform — payroll, WhatsApp, automation.",
    features: [
      "Everything in Premium",
      "Staff attendance & payroll",
      "Automatic fee collection",
      "WhatsApp integration",
    ],
  },
];

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const POSTAL_ADDRESS = {
  "@type": "PostalAddress",
  streetAddress: "Building No. 15-566/G, Kuzhimanna, Melekeezhisseri",
  addressLocality: "Malappuram",
  addressRegion: "Kerala",
  postalCode: "673641",
  addressCountry: "IN",
};

/** Homepage-only Corporation schema (not sitewide). */
function corporationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Corporation",
    name: "Feezo",
    url: `${SITE}/`,
    logo: `${SITE}${BRAND.mark}`,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+91-94473-39048",
      email: "info@feezo.app",
      contactType: "customer service",
      areaServed: ["IN", "SA", "AE", "QA", "BH", "OM"],
      availableLanguage: ["English", "Malayalam"],
    },
    sameAs: ["https://www.instagram.com/feezo.app/"],
  };
}

function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Feezo",
    url: `${SITE}/`,
  };
}

function softwareLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Feezo",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Android, iOS, Web",
    url: `${SITE}/`,
    description:
      "Feezo is a school management system and mini ERP for schools. Collect fees, issue online receipts and manage accounts. Try it free for 14 days.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
      description: "14-day free trial",
    },
    publisher: { "@type": "Organization", name: BRAND.operator },
  };
}

function faqPageLd(items) {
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

const HOME_FAQ = [
  {
    q: "What is a school management system?",
    a: "A school management system is software that helps a school run daily administration in one place, such as fees, student records, receipts and accounts. Feezo focuses first on fee collection and school accounts, the work that takes most office time.",
  },
  {
    q: "How does Feezo help track pending fees?",
    a: "Feezo keeps a record of every fee, shows which payments are pending and helps send reminders to parents. Receipts are issued from the same system, so the school always has an up-to-date view of what has been collected and what is due.",
  },
  {
    q: "Can fees be managed without an accountant?",
    a: "Yes. Feezo is designed so a school office can handle fees, receipts and basic accounts without a separate accountant for daily entries. Schools that already have an accountant can use the reports to save time.",
  },
  {
    q: "How much does Feezo cost?",
    a: "Every new school can start with a free 14-day trial before choosing a plan.",
  },
  {
    q: "Is there a free trial?",
    a: "Yes. You can start a 14-day free trial from the Feezo website. Create a school account, add your fee details and try the system with your own data before you decide.",
  },
];

const WHO_ITS_FOR_FAQ = [
  {
    q: "Is Feezo only for schools?",
    a: "No. Feezo works for tuition centres, coaching institutes, language academies, madrasas, arts and sports academies, pre-schools, schools and colleges.",
  },
  {
    q: "Can Feezo manage monthly and installment fees?",
    a: "Yes. You can set up monthly, term or course-based fee structures and track dues for each student.",
  },
  {
    q: "Can parents pay fees online?",
    a: "Yes. When Parent Pay is enabled, guardians can pay online with Cashfree using UPI, card or net banking — in the parent app, via a WhatsApp pay link, or at the counter.",
  },
  {
    q: "Does Feezo send fee reminders?",
    a: "Yes. You can send fee due messages and fee reminder messages for students to parents on WhatsApp without calling each one.",
  },
  {
    q: "Do I need an accountant to use Feezo?",
    a: "No. Feezo records payments, issues receipts and generates reports, so your regular admin staff can manage fees.",
  },
  {
    q: "Is Feezo available for academies in the GCC?",
    a: "Yes. Academies serving Malayali and Indian communities in the UAE, Saudi Arabia, Qatar, Oman, Kuwait and Bahrain can use Feezo, with support from our team in Malappuram, Kerala.",
  },
  {
    q: "How long does setup take?",
    a: "Most academies finish setup in a single sitting: create the account, add students, set the fee structure and start collecting. A free 14-day trial is included.",
  },
];

const PRICING_FAQ = [
  {
    q: "How does billing work?",
    a: "Plans are billed in INR on a monthly or annual basis. Prices shown in other currencies on the site are approximate for display only.",
  },
  {
    q: "Can I change plans later?",
    a: "Yes. You can move between Basic, Premium and Enterprise as your school grows. Contact the Feezo team if you need help switching.",
  },
  {
    q: "What is included in every plan?",
    a: "Every plan includes a full 14-day evaluation period so you can try Feezo with your own students, fees and receipts before you subscribe.",
  },
  {
    q: "Do I need a card for the trial?",
    a: "No. You can start the 14-day free trial without entering a payment card.",
  },
];

function breadcrumbLd(items) {
  return {
    "@context": "https://schema.org/",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.path === "/" ? `${SITE}/` : `${SITE}${item.path}`,
    })),
  };
}

function contactPageLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Contact Feezo",
    url: `${SITE}/contact`,
    description:
      "Talk to the Feezo team in Malappuram, Kerala. Book a demo of our school management system or ask about fee collection software and setup.",
    mainEntity: {
      "@type": "Organization",
      name: BRAND.name,
      telephone: BRAND.phoneE164,
      email: BRAND.email,
      address: POSTAL_ADDRESS,
    },
  };
}

function headTags({ title, description, canonical, ogTitle, ogDescription, ogUrl, jsonLd, noindex }) {
  const robots = noindex
    ? `<meta name="robots" content="noindex, nofollow" />`
    : `<meta name="robots" content="index, follow" />`;
  const ld = (jsonLd || [])
    .map(
      (block) =>
        `<script type="application/ld+json">${JSON.stringify(block).replace(/</g, "\\u003c")}</script>`,
    )
    .join("\n    ");
  return `
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    ${robots}
    <link rel="canonical" href="${esc(canonical)}" />
    <meta property="og:title" content="${esc(ogTitle)}" />
    <meta property="og:description" content="${esc(ogDescription)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${esc(ogUrl)}" />
    <meta property="og:image" content="${esc(OG_IMAGE)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(ogTitle)}" />
    <meta name="twitter:description" content="${esc(ogDescription)}" />
    <meta name="twitter:image" content="${esc(OG_IMAGE)}" />
    <link rel="manifest" href="/manifest.webmanifest" />
    ${ld}`.trim();
}

function patchHead(html, tags) {
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/i, "");
  out = out.replace(/<meta\s+name="description"[^>]*>/gi, "");
  out = out.replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, "");
  out = out.replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, "");
  out = out.replace(/<link\s+rel="canonical"[^>]*>/gi, "");
  out = out.replace(/<meta\s+name="robots"[^>]*>/gi, "");
  // Drop any prior JSON-LD so re-prerender / Vite-injected blocks cannot duplicate.
  out = out.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");
  out = out.replace(/<\/head>/i, `    ${tags}\n  </head>`);
  return out;
}

function seoShell(inner) {
  return `
<main id="seo-content" style="max-width:40rem;margin:0 auto;padding:4.5rem 1.25rem 3rem;font-family:system-ui,sans-serif;color:#1a1c2c;line-height:1.5">
${inner}
  <p style="margin:2rem 0 0">
    <a href="/">Feezo home</a> ·
    <a href="/signup/school">Start a 14-day trial</a> ·
    <a href="/contact">Contact</a> ·
    <a href="/download">Download the app</a>
  </p>
</main>`;
}

function homeBody() {
  // Real H1 here (boot-shell uses a visual-only heading to avoid duplicate H1 on blog bots).
  return seoShell(`
  <h1 style="margin:0;font-size:1.75rem;line-height:1.2">School Management System for Fees, Receipts &amp; Accounts</h1>
  <p style="margin:0.75rem 0 0;font-weight:600;color:#3f7a1f">School accounts simplified</p>
  <p style="margin:1rem 0 0">
    <a href="/signup/school">Start free 14-day trial</a> ·
    <a href="/contact">Book a demo</a> ·
    <a href="/download">Download the app</a>
  </p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Collection Problems Schools Face Every Month</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Late payments, handwritten receipts and scattered records make fee collection a monthly struggle. Staff chase parents one by one, and accounts are matched by hand at the month end. Feezo replaces this routine with one simple system for fees, receipts and follow-ups, so nothing slips through.</p>
  <p style="margin:0.5rem 0 0"><a href="/why-feezo">See why schools choose Feezo</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Management Software Built for Academies and Institutes</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Tuition centres, coaching institutes, language academies, madrasas, arts and sports academies, pre-schools, schools and colleges use Feezo to collect fees, send reminders and issue online receipts — without depending on an accountant.</p>
  <p style="margin:0.5rem 0 0"><a href="/who-is-feezo-for">See who Feezo is for</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Feezo: ERP for Schools That Runs Fees and Accounts</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo is a mini ERP for schools. It brings fee collection, online receipts, reports and day-to-day school accounts into one simple system, so your office does not depend on separate registers, spreadsheets and accounting software. Management sees income, expenses and cash position on one dashboard.</p>
  <p style="margin:0.5rem 0 0"><a href="/product">Explore the Feezo product overview</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">School Management Software Features: Fees, Receipts, Reminders &amp; Reports</h2>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Online Fee Receipts</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Issue a digital receipt as soon as a payment is recorded and find it in seconds.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Fee Reminder Messages for Students and Parents</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Send follow-ups for pending fees without calling each parent.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Fee Due Tracking</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">See who has paid and who has pending fees at a glance.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Reports and School Accounts</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Track income, expenses and cash position on one dashboard.</p>
  <p style="margin:0.75rem 0 0"><a href="/features">See all features</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Set Up Your School Management System in Minutes</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Create your school account, add your students, set up your fee structure and start collecting. Most schools can finish setup in a single sitting, and you do not need accounting knowledge to begin.</p>
  <p style="margin:0.5rem 0 0"><a href="/setup">See the four setup steps</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Feezo Pricing: Start a 14-Day Free Trial</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Try Feezo free for 14 days with your own school data, then choose the plan that fits your school. Compare plans, see what is included and start your free trial today.</p>
  <p style="margin:0.5rem 0 0"><a href="/pricing">Compare Feezo plans</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Frequently Asked Questions About School Management Software</h2>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">What is a school management system?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">A school management system is software that helps a school run daily administration in one place, such as fees, student records, receipts and accounts. Feezo focuses first on fee collection and school accounts, the work that takes most office time.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">How does Feezo help track pending fees?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Feezo keeps a record of every fee, shows which payments are pending and helps send reminders to parents. Receipts are issued from the same system, so the school always has an up-to-date view of what has been collected and what is due.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Can fees be managed without an accountant?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. Feezo is designed so a school office can handle fees, receipts and basic accounts without a separate accountant for daily entries. Schools that already have an accountant can use the reports to save time.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">How much does Feezo cost?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Every new school can start with a free 14-day trial before choosing a plan.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Is there a free trial?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. You can start a 14-day free trial from the Feezo website. Create a school account, add your fee details and try the system with your own data before you decide.</p>
`);
}

function whyFeezoBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Why Schools Choose Feezo for Fee Collection and Accounts</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">Collecting fees should not take over your school office. Feezo gives schools one simple system for fee collection, receipts, follow-ups and accounts, so staff spend less time on paperwork and management always knows where the money stands.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">The Monthly Fee Problem</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Every month, school offices repeat the same work. Parents pay late or forget the due date. Receipts are written by hand and sometimes lost. Payment records sit in registers, spreadsheets and phone messages, so nobody can say quickly which student has paid and which has not.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">How Feezo Fixes It</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    <li>Receipts are issued instantly and saved against each student.</li>
    <li>Reminder messages go to parents for pending fees.</li>
    <li>Pending fees are visible at a glance.</li>
    <li>Income, expenses and cash position sit on one dashboard.</li>
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Who Feezo Is For</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">School owners and principals who want clear numbers. Office staff who want less manual work. Academies and institutes that collect fees every month and need reliable records.</p>
  <p style="margin:0.5rem 0 0"><a href="/who-is-feezo-for">See every academy type Feezo supports</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Operated from Kerala</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo is operated by MAC ADZ in Malappuram, Kerala. Our team is available to help your school get started.</p>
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

function whoItsForBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Fee Management Software Built for Academies and Institutes</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">Chasing parents for pending fees, writing receipts by hand and reconciling registers every month? Feezo handles fees collection, reminders and receipts in one place, so your team can focus on teaching instead of accounts.</p>
  <p style="margin:1.25rem 0 0">
    <a href="/signup/school">Start free trial</a> ·
    <a href="/contact">Book a demo</a>
  </p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Collection Shouldn't Take Over Your Day</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    <li>Fees pile up as "pending" and no one knows exactly who owes what</li>
    <li>Staff spend hours calling and messaging parents for dues</li>
    <li>Receipts are handwritten, delayed or lost</li>
    <li>Monthly fee tracking lives in registers and Excel sheets</li>
    <li>You depend on an accountant just to know your collection status</li>
    <li>Parents pay late because they forget or find paying inconvenient</li>
  </ul>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo replaces all of this with one system anyone on your team can use.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Made for Every Kind of Academy</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">If you collect fees from students on a monthly, term or course basis, Feezo fits.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Tuition centres</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Track monthly fees across batches and classes without a single register.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Entrance and competitive coaching (NEET, JEE, KEAM, CUET)</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Manage installments and course fees for hundreds of students at once.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">PSC and government exam coaching</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Handle batch-wise fees and send due reminders automatically.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Language and skill academies (Spoken English, IELTS, Arabic, computer training)</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Keep short-course and monthly fees organised, with instant receipts.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Madrasas and Quran learning centres</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Simple monthly fee tracking for large student numbers.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Arts, music, dance and sports academies</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Manage recurring fees with clear dues and receipts.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Pre-schools and kindergartens</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Collect term and monthly fees and keep parents informed.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Schools and colleges</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Run fees alongside attendance, exams and student records.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Everything You Need to Collect Fees on Time</h2>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Fee collection and fee pay</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Set up fee structures once and collect payments quickly. Parents can pay online.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Automatic fee reminders</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Send fees due messages and fee reminder messages for students without calling anyone.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Online fee receipts</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Issue professional receipts the moment a payment is made.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Dues tracking</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">See pending, paid and overdue fees by student, batch or month.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Student management</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Keep student records, batches and fee history together.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Reports without an accountant</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Get daily and monthly collection reports in a few clicks.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Parent communication</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Keep parents updated on dues and payments, plus attendance alerts when you mark the roll.</p>
  <p style="margin:0.75rem 0 0"><a href="/features">See all features</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Designed for Academies in Kerala and the Gulf</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo is built by a team in Malappuram, Kerala, and shaped around how academies here actually work: monthly fee cycles, parent follow-ups over phone and WhatsApp, and admins who handle everything themselves.</p>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    <li><strong>Kerala</strong>: Local support from a team that understands your market and speaks your language.</li>
    <li><strong>GCC</strong>: Built for academies serving Malayali and Indian communities in the UAE, Saudi Arabia, Qatar, Oman, Kuwait and Bahrain.</li>
    <li><strong>Support</strong>: Mon–Sat, 9:30 AM – 6:30 PM IST, with replies within one business day.</li>
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Why Academy Owners Switch to Feezo</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    <li><strong>No accounting staff needed</strong>: Fees and accounts are handled by the system.</li>
    <li><strong>Quick setup</strong>: Get started in days, not weeks.</li>
    <li><strong>Fewer pending fees</strong>: Reminders and easy online payment improve collection.</li>
    <li><strong>Full visibility</strong>: Know your collection status anytime, from anywhere.</li>
    <li><strong>Grows with you</strong>: Start with fees, then add attendance, exams and more.</li>
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Frequently Asked Questions</h2>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Is Feezo only for schools?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">No. Feezo works for tuition centres, coaching institutes, language academies, madrasas, arts and sports academies, pre-schools, schools and colleges.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Can Feezo manage monthly and installment fees?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. You can set up monthly, term or course-based fee structures and track dues for each student.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Can parents pay fees online?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. When Parent Pay is enabled, guardians can pay online with Cashfree using UPI, card or net banking — in the parent app, via a WhatsApp pay link, or at the counter.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Does Feezo send fee reminders?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. You can send fee due messages and fee reminder messages for students to parents on WhatsApp without calling each one.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Do I need an accountant to use Feezo?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">No. Feezo records payments, issues receipts and generates reports, so your regular admin staff can manage fees.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Is Feezo available for academies in the GCC?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. Academies serving Malayali and Indian communities in the UAE, Saudi Arabia, Qatar, Oman, Kuwait and Bahrain can use Feezo, with support from our team in Malappuram, Kerala.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">How long does setup take?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Most academies finish setup in a single sitting: create the account, add students, set the fee structure and start collecting. A free 14-day trial is included.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Ready to Stop Chasing Fees?</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Start your free trial or book a demo with our team in Malappuram, Kerala.</p>
  <p style="margin:1rem 0 0">
    <a href="/signup/school">Start free trial</a> ·
    <a href="/contact">Book a demo</a> ·
    <a href="/why-feezo">Why Feezo</a> ·
    <a href="/product">Product</a> ·
    <a href="/features">Features</a>
  </p>
`);
}

function productBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Feezo: Mini ERP for School Fees and Accounts</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">Feezo is a mini ERP for schools. It brings fee collection, online receipts, reports and day-to-day school accounts into one simple system, so your office does not depend on separate registers, spreadsheets and accounting software.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">What You Can Do With Feezo</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    <li>Record student fees and payments</li>
    <li>Issue online receipts</li>
    <li>Send fee follow-ups to parents</li>
    <li>Track pending fees</li>
    <li>See income, expenses and cash position</li>
  </ul>
  <p style="margin:0.75rem 0 0"><a href="/features">See all features</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">One System for Management and Office Staff</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Management sees income, expenses and cash position on one dashboard. Office staff record payments and issue receipts in a few steps, without keeping separate registers.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Web and Mobile App</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Use Feezo on the web and download the app from the App Store or Google Play. Check fee dues, view receipts and stay updated from your phone.</p>
  <p style="margin:0.5rem 0 0"><a href="/download">Download the Feezo app</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Made for Schools and Academies</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo suits schools and academies that collect fees every month. Start with a 14-day free trial or book a demo.</p>
`);
}

function featuresBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Feezo Features for School Fee Management</h1>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Online Fee Receipts</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Issue a digital receipt as soon as a payment is recorded. Receipts are saved against each student, so you can find, reprint or share them in seconds.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Reminder Messages</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Send WhatsApp follow-ups to parents for pending fees without calling each one. Timely reminders reduce late payments and save staff hours every month.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Due Tracking</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">See who has paid and who has pending fees at a glance. Spot late payers early and follow up before dues pile up at the month end.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Reports and School Accounts</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Track income, expenses and cash position on one dashboard. Management can check the numbers at any time, without waiting for month-end accounts.</p>
`);
}

function setupBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Set Up Feezo for Your School in Minutes</h1>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Four Steps to Start</h2>
  <ol style="margin:0.75rem 0 0;padding-left:1.25rem">
    <li style="margin:0.5rem 0"><strong>Create your school account.</strong> Sign up and start the 14-day free trial.</li>
    <li style="margin:0.5rem 0"><strong>Add your classes and students.</strong> Enter the details of the students whose fees you collect.</li>
    <li style="margin:0.5rem 0"><strong>Set up your fee structure.</strong> Add fee types and due dates for each class.</li>
    <li style="margin:0.5rem 0"><strong>Start collecting.</strong> Record payments, issue receipts and send reminders to parents.</li>
  </ol>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">What to Keep Ready</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">A student list, class details and your fee structure for the year.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Need Help Getting Started?</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Book a demo and our team in Malappuram will walk you through the setup step by step.</p>
  <p style="margin:1rem 0 0"><a href="/contact">Book a demo</a> · <a href="/signup/school">Start free 14-day trial</a></p>
`);
}

function pricingBody() {
  const planHtml = PLANS.map(
    (plan) => `
  <h3 style="margin:1.25rem 0 0;font-size:1.1rem">${esc(plan.name)} — ₹${plan.monthlyInr}/month or ₹${plan.annualInr}/year</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">${esc(plan.blurb)}</p>
  <ul style="margin:0.5rem 0 0;padding-left:1.25rem">
    ${plan.features.map((f) => `<li>${esc(f)}</li>`).join("\n    ")}
  </ul>
  <p style="margin:0.5rem 0 0"><a href="/signup/school">Start free 14-day trial</a></p>`,
  ).join("\n");

  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Feezo Pricing: Start with a 14-Day Free Trial</h1>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Choose a Plan</h2>
  ${planHtml}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Your 14-Day Free Trial</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Try Feezo with your own school data before you decide. No card is required to start. When the trial ends, choose a plan to keep your school workspace active.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Pricing Questions</h2>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">How does billing work?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Plans are billed in INR on a monthly or annual basis. Prices shown in other currencies on the site are approximate for display only.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Can I change plans later?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. You can move between Basic, Premium and Enterprise as your school grows. Contact the Feezo team if you need help switching.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">What is included in every plan?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Every plan includes a full 14-day evaluation period so you can try Feezo with your own students, fees and receipts before you subscribe.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Do I need a card for the trial?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">No. You can start the 14-day free trial without entering a payment card.</p>
`);
}

function blogBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">School fee management insights</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">Practical guides for schools and academies collecting fees, issuing receipts, and running accounts with Feezo.</p>
  <p style="margin:1.25rem 0 0"><a href="/blog">Browse the Feezo blog</a> · <a href="/pricing">Pricing</a> · <a href="/contact">Contact</a></p>
`);
}

function contactBody() {
  const wa = `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(WA_PREFILL)}`;
  return `
<main id="seo-content" style="max-width:40rem;margin:0 auto;padding:4.5rem 1.25rem 3rem;font-family:system-ui,sans-serif;color:#1a1c2c;line-height:1.5">
  <h1 style="margin:0;font-size:2rem">Contact Feezo</h1>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Book a Demo of Feezo</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Want to see how Feezo handles fee collection, receipts and school accounts? Book a demo, ask a question or get help with setup. Our team is based in Malappuram, Kerala.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Contact Details</h2>
  <address style="margin:1rem 0 0;font-style:normal">
    <strong>${esc(BRAND.operator)}</strong><br />
    ${esc(BRAND.registeredAddress)}
  </address>
  <ul style="margin:1.25rem 0 0;padding:0;list-style:none">
    <li style="margin:0.5rem 0"><a href="tel:${esc(BRAND.phoneE164)}">Phone: ${esc(BRAND.phoneDisplay)}</a></li>
    <li style="margin:0.5rem 0"><a href="mailto:${esc(BRAND.email)}">Email: ${esc(BRAND.email)}</a></li>
    <li style="margin:0.5rem 0"><a href="${esc(wa)}" rel="noopener" target="_blank">WhatsApp: ${esc(BRAND.whatsappDisplay)}</a></li>
  </ul>
  <p style="margin:1rem 0 0;font-size:0.9rem;color:#64748b">${esc(BRAND.hours)}. ${esc(BRAND.responseTime)}.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Send Us a Message</h2>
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
  <p style="margin:2rem 0 0">
    <a href="/">Feezo home</a> ·
    <a href="/signup/school">Start a 14-day trial</a> ·
    <a href="/download">Download the app</a>
  </p>
</main>`;
}

function supportBody() {
  const wa = `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent("Hi Feezo support, I need help with my school workspace.")}`;
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Feezo Support</h1>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Need help with your school workspace, login, billing, or day-to-day Feezo use? Reach the support team directly — we reply within one business day.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Ways to reach support</h2>
  <ul style="margin:1rem 0 0;padding:0;list-style:none">
    <li style="margin:0.5rem 0"><a href="mailto:${esc(BRAND.supportEmail)}">Email: ${esc(BRAND.supportEmail)}</a></li>
    <li style="margin:0.5rem 0"><a href="${esc(wa)}" rel="noopener" target="_blank">WhatsApp: ${esc(BRAND.whatsappDisplay)}</a></li>
    <li style="margin:0.5rem 0"><a href="tel:${esc(BRAND.phoneE164)}">Phone: ${esc(BRAND.phoneDisplay)}</a></li>
  </ul>
  <p style="margin:1rem 0 0;font-size:0.9rem;color:#64748b">${esc(BRAND.hours)}. ${esc(BRAND.responseTime)}.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Common help topics</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    <li><a href="/forgot-password">Sign-in &amp; passwords</a></li>
    <li><a href="/pricing">Billing &amp; trials</a></li>
    <li><a href="/data-deletion">Account &amp; data deletion</a></li>
    <li><a href="/privacy">Privacy &amp; security</a></li>
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Support FAQ</h2>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">How fast will support reply?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">We aim to reply within one business day. During working hours WhatsApp and phone are usually answered much faster.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">I already use Feezo — where do I get help?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Signed-in school admins can open Settings → Support inside the app. You can also email ${esc(BRAND.supportEmail)} or message us on WhatsApp.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Is this the same as booking a demo?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">No. Support is for existing customers and account help. For demos and sales, use the <a href="/contact">Contact</a> page.</p>
  <p style="margin:2rem 0 0">
    <a href="/">Feezo home</a> ·
    <a href="/login">Sign in</a> ·
    <a href="/contact">Contact sales</a> ·
    <a href="/signup/school">Start a 14-day trial</a>
  </p>
`);
}

function downloadBody() {
  return `
<main id="seo-content" style="max-width:28rem;margin:0 auto;padding:4.5rem 1.25rem 3rem;font-family:system-ui,sans-serif;color:#0B1B33;text-align:center;line-height:1.5">
  <h1 style="margin:0;font-size:1.75rem">Download the Feezo App for Schools and Parents</h1>
  <p style="margin:0.75rem 0 0;color:#64748B">Get the Feezo app on your phone to check fee dues, view receipts and stay updated. Download it from the App Store or Google Play and log in with your school details.</p>
  <h2 style="margin:1.5rem 0 0;font-size:1.15rem">What You Can Do in the Feezo App</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem;text-align:left">
    <li>Check fee dues and payment status</li>
    <li>View and share fee receipts</li>
    <li>Stay updated on pending follow-ups</li>
    <li>Manage school fees and accounts on the go</li>
  </ul>
  <p style="margin:1.5rem 0 0;display:flex;flex-direction:column;gap:0.75rem;align-items:center">
    <a href="${esc(BRAND.appStoreUrl)}" rel="noopener" target="_blank">Download Feezo on the App Store</a>
    <a href="${esc(BRAND.playStoreUrl)}" rel="noopener" target="_blank">Get Feezo on Google Play</a>
  </p>
  <p style="margin:2rem 0 0">
    <a href="/">Feezo home</a> ·
    <a href="/contact">Contact</a> ·
    <a href="/signup/school">Start a 14-day trial</a>
  </p>
</main>`;
}

function notFoundBody() {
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
</main>`;
}

function stripBootShell(html) {
  return html
    .replace(/<!--feezo-boot-start-->[\s\S]*?<!--feezo-boot-end-->\s*/i, "")
    .replace(/<div id="boot-shell">[\s\S]*?<div id="root"><\/div>/i, '<div id="root"></div>')
    .replace(
      /var marketing = path === "\/" \|\| path === "\/home" \|\| path === "\/index\.html";/,
      "var marketing = false;",
    );
}

function injectSeoBody(html, bodyHtml) {
  return html.replace(
    /<div id="root"><\/div>/i,
    `${bodyHtml}\n    <div id="root"></div>
    <script>
      (function () {
        function spaReady() {
          var root = document.getElementById("root");
          return !!(root && root.childElementCount > 0);
        }
        function hideSeo() {
          // Keep crawlable SEO HTML if the SPA never painted — avoids a blank white page.
          if (!spaReady()) return;
          var el = document.getElementById("seo-content");
          if (el) el.setAttribute("hidden", "");
        }
        // App routes that fall back to this HTML must never flash marketing copy.
        if (document.documentElement.classList.contains("app-boot")) {
          hideSeo();
          return;
        }
        window.addEventListener("feezo:hydrated", hideSeo);
        setTimeout(hideSeo, 8000);
        setTimeout(hideSeo, 12000);
      })();
    </script>`,
  );
}

function pageHtml(base, seo, bodyHtml, { stripBoot = true } = {}) {
  let html = patchHead(base, headTags(seo));
  if (stripBoot) html = stripBootShell(html);
  if (bodyHtml) html = injectSeoBody(html, bodyHtml);
  if (stripBoot) {
    html = html.replace('<html lang="en">', '<html lang="en" class="no-boot">');
  }
  return html;
}

function pageSeo(pathName, title, description, crumbName, extraLd = []) {
  const canonical = pathName === "/" ? `${SITE}/` : `${SITE}${pathName}`;
  return {
    title,
    description,
    canonical,
    ogTitle: title,
    ogDescription: description,
    ogUrl: canonical,
    jsonLd: [
      breadcrumbLd([
        { name: "Feezo", path: "/" },
        { name: crumbName, path: pathName },
      ]),
      ...extraLd,
    ],
  };
}

const pages = {
  home: {
    title: "Feezo | School Management System with Fees Collection",
    description:
      "Feezo is a school management system and mini ERP for schools. Collect fees, issue online receipts and manage accounts. Try it free for 14 days.",
    canonical: `${SITE}/`,
    ogTitle: "Feezo | School Management System with Fees Collection",
    ogDescription:
      "Feezo is a school management system and mini ERP for schools. Collect fees, issue online receipts and manage accounts. Try it free for 14 days.",
    ogUrl: `${SITE}/`,
    jsonLd: [corporationLd(), websiteLd(), softwareLd(), faqPageLd(HOME_FAQ)],
  },
  whyFeezo: pageSeo(
    "/why-feezo",
    "Why Choose Feezo | Fee Collection & School Accounts",
    "See why schools choose Feezo to replace paper receipts, spreadsheets and manual follow-ups with one simple system for fees and school accounts.",
    "Why Feezo",
  ),
  whoItsFor: pageSeo(
    "/who-is-feezo-for",
    "Fee Management Software for Academies | Feezo",
    "Feezo helps academies and institutes in Kerala and the GCC collect fees on time, send reminders and issue online receipts, without an accountant.",
    "Who It's For",
    [faqPageLd(WHO_ITS_FOR_FAQ)],
  ),
  product: pageSeo(
    "/product",
    "Feezo Product Overview | Mini ERP for Schools",
    "Feezo is a mini ERP for schools. See what is inside: fee collection, online receipts, reminders, reports and school accounts in one system.",
    "Product",
  ),
  features: pageSeo(
    "/features",
    "Fee Management Features for Schools | Feezo",
    "Explore Feezo features: online fee receipts, fee reminder messages, fee due tracking, reports and school accounts, all in one place.",
    "Features",
  ),
  setup: pageSeo(
    "/setup",
    "How to Set Up Feezo for Your School | Feezo",
    "Set up Feezo in four simple steps: create your account, add students, set fees and start collecting. Free for 14 days.",
    "Setup",
  ),
  pricing: pageSeo(
    "/pricing",
    "Feezo Pricing | Plans for Schools & Academies",
    "See Feezo plans for schools and academies and start with a free 14-day trial. Pick the plan that fits your school when you are ready.",
    "Pricing",
    [faqPageLd(PRICING_FAQ)],
  ),
  blog: pageSeo(
    "/blog",
    "Feezo Blog | School Fee Management Insights",
    "Guides and insights on school fee collection, receipts, reminders, and accounts from the Feezo team.",
    "Blog",
  ),
  download: pageSeo(
    "/download",
    "Feezo App Download | Student App for Schools & Parents",
    "Download the Feezo app, a student app for schools and parents. Check fee dues, get receipts and stay updated from your phone.",
    "Download",
  ),
  contact: pageSeo(
    "/contact",
    "Contact Feezo | School ERP Demo & Support in Kerala",
    "Talk to the Feezo team in Malappuram, Kerala. Book a demo of our school management system or ask about fee collection software and setup.",
    "Contact",
    [contactPageLd()],
  ),
  support: pageSeo(
    "/support",
    "Feezo Support | Help with School Accounts, Login & Billing",
    "Get help with Feezo school accounts, sign-in, billing, and product support. Email support@feezo.app, WhatsApp, or call the Malappuram team.",
    "Support",
  ),
};

async function writeRoute(base, routePath, seo, bodyHtml) {
  const dir = path.join(dist, routePath.replace(/^\//, ""));
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "index.html"), pageHtml(base, seo, bodyHtml), "utf8");
}

async function main() {
  const base = await readFile(path.join(dist, "index.html"), "utf8");

  // Home: keep boot shell, patch head, inject crawlable body for no-JS crawlers
  let homeHtml = pageHtml(base, pages.home, homeBody(), { stripBoot: false });
  homeHtml = homeHtml.replace(
    /var marketing = path === "\/" \|\| path === "\/home" \|\| path === "\/index\.html";/,
    'var marketing = path === "/" || path === "/index.html";',
  );
  await writeFile(path.join(dist, "index.html"), homeHtml, "utf8");

  await writeRoute(base, "/why-feezo", pages.whyFeezo, whyFeezoBody());
  await writeRoute(base, "/who-is-feezo-for", pages.whoItsFor, whoItsForBody());
  await writeRoute(base, "/product", pages.product, productBody());
  await writeRoute(base, "/features", pages.features, featuresBody());
  await writeRoute(base, "/setup", pages.setup, setupBody());
  await writeRoute(base, "/pricing", pages.pricing, pricingBody());
  await writeRoute(base, "/blog", pages.blog, blogBody());
  await writeRoute(base, "/contact", pages.contact, contactBody());
  await writeRoute(base, "/support", pages.support, supportBody());
  await writeRoute(base, "/download", pages.download, downloadBody());

  const notFound = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Page not found · Feezo</title>
    <meta name="robots" content="noindex, nofollow" />
    <link rel="canonical" href="${SITE}/404" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <style>
      html,body{margin:0;background:#fff;color:#1a1c2c}
    </style>
  </head>
  <body>
    ${notFoundBody()}
  </body>
</html>
`;
  await writeFile(path.join(dist, "not-found.html"), notFound, "utf8");
  await unlink(path.join(dist, "404.html")).catch(() => undefined);

  console.log(
    "Prerendered public pages: /, /why-feezo, /who-is-feezo-for, /product, /features, /setup, /pricing, /blog, /contact, /support, /download, not-found.html",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
