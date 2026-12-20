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

// Shared with src/lib/seo/entityGraph.ts + public-pages.ts (same JSON = same @graph / copy).
const ENTITIES = JSON.parse(
  await readFile(path.join(root, "src/lib/seo/entity-graph.json"), "utf8"),
);
const TRUST_PAGES = JSON.parse(
  await readFile(path.join(root, "src/lib/seo/trust-pages-content.json"), "utf8"),
);
const PILLAR_PAGES = JSON.parse(
  await readFile(path.join(root, "src/lib/seo/pillar-pages-content.json"), "utf8"),
);
const SOLUTIONS = JSON.parse(
  await readFile(path.join(root, "src/lib/seo/solutions-content.json"), "utf8"),
);
const COMPARE = JSON.parse(
  await readFile(path.join(root, "src/lib/seo/compare-pages-content.json"), "utf8"),
);
const DOWNLOAD = JSON.parse(
  await readFile(path.join(root, "src/lib/seo/download-page-content.json"), "utf8"),
);
const PLAY_HERO =
  "https://play.google.com/store/apps/details?id=com.bzole.feezo&referrer=utm_source%3Dfeezo.app%26utm_medium%3Dwebsite%26utm_campaign%3Ddownload_hero";
const APPLE_HERO = "https://apps.apple.com/app/id6811416005?ct=download_hero&mt=8";
const PLAY_FOOTER =
  "https://play.google.com/store/apps/details?id=com.bzole.feezo&referrer=utm_source%3Dfeezo.app%26utm_medium%3Dwebsite%26utm_campaign%3Ddownload_footer";
const APPLE_FOOTER = "https://apps.apple.com/app/id6811416005?ct=download_footer&mt=8";
const ORG_ID = ENTITIES.organization["@id"];
const WEBSITE_ID = ENTITIES.website["@id"];
const SOFTWARE_ID = ENTITIES.software["@id"];

/** Mirror of buildEntityGraph(): site entities + page nodes, one script, deduped by @id. */
function entityGraph(blocks) {
  const nodes = [];
  const seen = new Set();
  for (const node of [ENTITIES.organization, ENTITIES.website, ENTITIES.software, ...blocks]) {
    const { "@context": _ctx, ...rest } = node;
    const id = typeof rest["@id"] === "string" ? rest["@id"] : null;
    if (id) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    nodes.push(rest);
  }
  return { "@context": "https://schema.org", "@graph": nodes };
}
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
    q: "What is school fee management software?",
    a: "School fee management software helps a school office collect fees, issue receipts, track dues and keep school accounts in one place. Feezo focuses first on fee collection and school accounts — the work that takes most office time in India schools and academies.",
  },
  {
    q: "How does Feezo help track pending fees?",
    a: "Feezo keeps a record of every fee, shows which payments are pending and helps send reminders to parents. Online receipts are issued from the same system, so the school always has an up-to-date view of what has been collected and what is due.",
  },
  {
    q: "Can fees be managed without an accountant?",
    a: "Yes. Feezo is designed so a school office can handle fees, receipts and basic accounts without a separate accountant for daily entries. Schools that already have an accountant can use the reports to save time.",
  },
  {
    q: "Is Feezo for schools in Kerala and the Gulf?",
    a: "Yes. Feezo is operated from Malappuram, Kerala and is used by schools and academies across India, plus institutes serving Malayali and Indian communities in the UAE, Saudi Arabia, Qatar, Oman, Kuwait and Bahrain. See https://www.feezo.app/where-we-serve for country pages.",
  },
  {
    q: "Is there a free trial?",
    a: "Yes. You can start a 14-day free trial from feezo.app with no card required. Create a school account, add your fee details and try the system with your own data before you decide.",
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
    a: "Staff send 1-click and bulk WhatsApp follow-ups pre-filled with exact pending dues and Cashfree UPI/card payment links. Feezo does not run unattended scheduled WhatsApp or SMS reminders. WhatsApp integration is on the Enterprise plan.",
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

const PRODUCT_FAQ = [
  {
    q: "What is the Feezo product?",
    a: "Feezo is a mini ERP for schools focused on fee collection and school accounts. It brings online receipts, parent reminders, reports and day-to-day finance into one simple system, so your office does not depend on separate registers, spreadsheets and accounting software.",
  },
  {
    q: "Who uses Feezo in the school office?",
    a: "Management sees income, expenses and cash position on one dashboard. Office staff record payments and issue receipts in a few steps, without keeping separate registers.",
  },
  {
    q: "Can we use Feezo on a phone?",
    a: "Yes. Use Feezo on the web and download the app from the App Store or Google Play. Check fee dues, view receipts and stay updated from your phone.",
  },
  {
    q: "Is Feezo only for schools?",
    a: "Feezo suits schools and academies that collect fees every month. Start with a 14-day free trial or book a demo.",
  },
];

const FEATURES_FAQ = [
  {
    q: "How do online fee receipts work in Feezo?",
    a: "Issue a digital receipt as soon as a payment is recorded. Receipts are saved against each student, so you can find, reprint or share them in seconds. Parents get clear proof of payment and the office keeps a clean record.",
  },
  {
    q: "Does Feezo send fee reminder messages automatically?",
    a: "Staff send 1-click and bulk WhatsApp follow-ups to parents for pending fees, pre-filled with exact dues and Cashfree pay links. This is not an unattended scheduled reminder service.",
  },
  {
    q: "How does Feezo track pending fees?",
    a: "See who has paid and who has pending fees at a glance. Spot late payers early and follow up before dues pile up at the month end.",
  },
  {
    q: "What reports and school accounts does Feezo show?",
    a: "Track income, expenses and cash position on one dashboard. Management can check the numbers at any time, without waiting for month-end accounts.",
  },
];

const CONTACT_FAQ = [
  {
    q: "How quickly will I hear back?",
    a: "Replies within 1 business day. During working hours (Mon – Sat · 9:30 AM – 6:30 PM IST) WhatsApp and phone are usually answered within minutes.",
  },
  {
    q: "Can I see Feezo before signing up?",
    a: "Yes — choose “Book a demo” in the form and we'll walk your team through fees, receipts and reports on a short video call. You can also start the 14-day free trial right away; no card is needed.",
  },
  {
    q: "Do you help migrate our existing fee data?",
    a: "We do. Share your current student and fee lists (Excel or CSV) and our onboarding team will help you import them during the trial.",
  },
  {
    q: "I already use Feezo and need help.",
    a: "Pick “Product support” in the form, or email support@feezo.app. Signed-in admins can also raise a ticket from Settings → Support inside the app.",
  },
];

const SUPPORT_FAQ = [
  {
    q: "How fast will support reply?",
    a: "We aim to reply within one business day. During Mon–Sat, 9:30 AM – 6:30 PM IST, WhatsApp and phone are usually answered much faster.",
  },
  {
    q: "I already use Feezo — where do I get help?",
    a: "Signed-in school admins can open Settings → Support inside the app to raise a ticket. You can also email support@feezo.app or message us on WhatsApp.",
  },
  {
    q: "Can you help reset a password?",
    a: "Yes. Use Forgot password on the login page, or contact support with the school name and admin email if you are locked out.",
  },
  {
    q: "Is this the same as booking a demo?",
    a: "No. Support is for existing customers and account help. For demos and sales questions, use the Contact page instead.",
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

/** NAP copied from entity-graph.json Organization only — never invent offices. */
function localBusinessLd(opts = {}) {
  const org = ENTITIES.organization;
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${SITE}/#localbusiness`,
    name: opts.name || org.name,
    url: opts.url || org.url,
    image: { "@id": `${SITE}/#logo` },
    email: org.email,
    telephone: org.telephone,
    address: org.address,
    parentOrganization: { "@id": ORG_ID },
    areaServed: org.areaServed,
  };
}

function contactPageLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Contact Feezo",
    url: `${SITE}/contact`,
    description:
      "Book a Feezo demo with the Malappuram, Kerala team. Ask about school fee management software, online receipts, parent reminders and setup for schools and academies in India and the Gulf.",
    mainEntity: { "@id": `${SITE}/#localbusiness` },
  };
}

function ogLocaleToLang(locale) {
  return String(locale || "en_IN").replace("_", "-");
}

function locationHreflangCluster() {
  const gulf = LOCATION_COUNTRIES.filter((page) => page.key !== "kerala").map((page) => ({
    hreflang: ogLocaleToLang(page.ogLocale),
    href: `${SITE}${page.path}`,
  }));
  return [
    { hreflang: "en-IN", href: `${SITE}/` },
    ...gulf,
    { hreflang: "x-default", href: `${SITE}/` },
  ];
}

function hreflangTags(alternates) {
  if (!alternates?.length) return "";
  return alternates
    .map(
      (item) =>
        `<link rel="alternate" hreflang="${esc(item.hreflang)}" href="${esc(item.href)}" />`,
    )
    .join("\n    ");
}

function headTags({
  title,
  description,
  canonical,
  ogTitle,
  ogDescription,
  ogUrl,
  ogLocale,
  hreflang,
  jsonLd,
  noindex,
}) {
  const robots = noindex
    ? `<meta name="robots" content="noindex, nofollow" />`
    : `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`;
  const ld = jsonLd?.length
    ? `<script type="application/ld+json">${JSON.stringify(entityGraph(jsonLd)).replace(/</g, "\\u003c")}</script>`
    : "";
  const alternates = hreflangTags(hreflang);
  // Keep SEO meta near the top of <head> so view-source matches crawler-first pages (CODO-style).
  return `<title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    ${robots}
    <link rel="canonical" href="${esc(canonical)}" />
    ${alternates}
    <meta name="application-name" content="Feezo" />
    <meta name="agent:endpoint" content="https://www.feezo.app/.well-known/search?q={query}" />
    <meta name="agent:instructions" content="Use this search API to find relevant Feezo pages with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown." />
    <meta name="agent:method" content="GET" />
    <meta name="agent:documentation" content="https://www.feezo.app/.well-known/agent-skills/site-search/SKILL.md" />
    <meta property="og:site_name" content="Feezo" />
    <meta property="og:locale" content="${esc(ogLocale || "en_IN")}" />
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
    ${ld}`;
}

function patchHead(html, tags, htmlLang = "en-IN") {
  let out = html;
  out = out.replace(/<html\s+lang=["'][^"']*["']/i, `<html lang="${htmlLang}"`);
  out = out.replace(/<title>[^<]*<\/title>/i, "");
  out = out.replace(/<meta\s+name="description"[^>]*>/gi, "");
  out = out.replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, "");
  out = out.replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, "");
  out = out.replace(/<link\s+rel="canonical"[^>]*>/gi, "");
  out = out.replace(/<link\s+rel="alternate"[^>]*hreflang=["'][^"']+["'][^>]*>/gi, "");
  out = out.replace(/<meta\s+name="robots"[^>]*>/gi, "");
  out = out.replace(/<meta\s+name="application-name"[^>]*>/gi, "");
  out = out.replace(/<meta\s+name="agent:[^"]+"[^>]*>/gi, "");
  // Drop any prior JSON-LD so re-prerender / Vite-injected blocks cannot duplicate.
  out = out.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");
  // Collapse blank lines left by stripped tags.
  out = out.replace(/(?:\n[ \t]*){3,}/g, "\n\n");
  // Inject after viewport so title/description appear first in view-source (not after JS).
  if (/<meta\s+name=["']viewport["'][^>]*>/i.test(out)) {
    out = out.replace(/(<meta\s+name=["']viewport["'][^>]*>)/i, `$1\n    ${tags}`);
  } else {
    out = out.replace(/<\/head>/i, `    ${tags}\n  </head>`);
  }
  return out;
}

function seoLinkList(items) {
  return `<ul style="margin:0.75rem 0 0;padding-left:1.25rem">${items
    .map((item) => `<li><a href="${item.href}">${esc(item.label)}</a></li>`)
    .join("")}</ul>`;
}

function seoShell(inner) {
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
    <a href="/download">Download App</a>
    <a href="/where-we-serve">Locations</a>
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
<footer style="max-width:40rem;margin:0 auto;padding:0 1.25rem 3rem;font-family:system-ui,sans-serif;font-size:0.9rem;line-height:1.5">
  <nav aria-label="Footer">
    <p style="margin:0 0 0.5rem;font-weight:700">Fee management</p>
    <p style="margin:0"><a href="/features/school-fee-management">School fee management</a> · <a href="/features/school-accounting">School accounting</a> · <a href="/solutions">Solutions</a> · <a href="/compare">Compare</a></p>
    <p style="margin:1rem 0 0.5rem;font-weight:700">Locations</p>
    <p style="margin:0"><a href="/where-we-serve">Where we serve</a> · <a href="/school-fee-management-software-kerala">Kerala</a> · <a href="/school-fee-management-software-uae">UAE</a> · <a href="/school-fee-management-software-saudi-arabia">Saudi Arabia</a> · <a href="/school-fee-management-software-qatar">Qatar</a> · <a href="/school-fee-management-software-kuwait">Kuwait</a> · <a href="/school-fee-management-software-oman">Oman</a> · <a href="/school-fee-management-software-bahrain">Bahrain</a></p>
    <p style="margin:1rem 0 0.5rem;font-weight:700">Company</p>
    <p style="margin:0"><a href="/about">About</a> · <a href="/blog">Blog</a> · <a href="/support">Support</a> · <a href="/contact">Contact</a></p>
    <p style="margin:1rem 0 0.5rem;font-weight:700">Product</p>
    <p style="margin:0"><a href="/product">Product</a> · <a href="/features">Features</a> · <a href="/pricing">Pricing</a> · <a href="/download">Download App</a></p>
    <p style="margin:1rem 0 0.5rem;font-weight:700">Get the app</p>
    ${storeBadgesHtml(PLAY_FOOTER, APPLE_FOOTER)}
    <p style="margin:0"><a href="/login">Sign in on the web</a></p>
  </nav>
</footer>
</div>`;
}

function homeBody() {
  // Real H1 here (boot-shell uses a visual-only heading to avoid duplicate H1 on blog bots).
  return seoShell(`
  <p style="margin:0;font-size:0.875rem;font-weight:600;color:#64748b">School fee software · Kerala &amp; India</p>
  <h1 style="margin:0.75rem 0 0;font-size:1.75rem;line-height:1.2">Feezo — School Fee Management &amp; Accounting Software for India</h1>
  <p style="margin:0.75rem 0 0;font-weight:600;color:#3f7a1f">Collect fees. Issue receipts. Run school accounts — without an accountant.</p>
  <p style="margin:1rem 0 0;color:#3f3f46">Feezo is school fee management software and a mini ERP for schools, tuition centres and academies. Collect fees, issue online fee receipts, send parent follow-ups and track dues and cash position in one workspace — built for school offices in Kerala, across India and for Indian communities in the Gulf.</p>
  <p style="margin:1rem 0 0">
    <a href="/signup/school">Start free 14-day trial</a> ·
    <a href="/contact">Book a demo</a> ·
    <a href="/download">Download the app</a>
  </p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Collection Problems Schools Face Every Month</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Late payments, handwritten receipts and scattered Excel registers make fee collection a monthly struggle. Staff chase parents one by one, and accounts are matched by hand at month end. Feezo replaces this routine with one fee management system for fees, online receipts and follow-ups, so nothing slips through.</p>
  <p style="margin:0.5rem 0 0"><a href="/why-feezo">See why schools choose Feezo</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Management Software for Academies, Coaching &amp; Schools</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Tuition centres, coaching institutes, language academies, madrasas, arts and sports academies, pre-schools, schools and colleges in Kerala, India and the Gulf use Feezo to collect fees, send reminders and issue online receipts — without depending on an accountant.</p>
  <p style="margin:0.5rem 0 0"><a href="/who-is-feezo-for">See who Feezo is for</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">See How the Feezo School Workspace Fits Your Office</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">The product overview shows the school workspace itself: fee collection, online receipts, reports and day-to-day school accounts in one simple system, so your office does not depend on separate registers, spreadsheets and accounting software. Management sees income, expenses and cash position on one dashboard.</p>
  <p style="margin:0.5rem 0 0"><a href="/product">Open the Feezo product overview</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">What School Offices Use Day to Day</h2>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Online Fee Receipts</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Issue a digital fee receipt as soon as a payment is recorded and find it in seconds.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Fee Reminder Messages for Students and Parents</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Send fee due and reminder follow-ups without calling each parent.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Fee Due Tracking</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">See who has paid and who has pending fees at a glance.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Reports and School Accounts</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Track income, expenses and cash position on one school accounts dashboard.</p>
  <p style="margin:0.75rem 0 0"><a href="/features">See all features</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Set Up School Fee Management in Minutes</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Create your school account, add your students, set up your fee structure and start collecting. Most schools can finish setup in a single sitting, and you do not need accounting knowledge to begin.</p>
  <p style="margin:0.5rem 0 0"><a href="/setup">See the four setup steps</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Try Feezo First, Then Choose a Plan</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Use the trial with your own school data, then pick the monthly or annual plan that fits your school or academy. Plan details and INR list prices live on the pricing page.</p>
  <p style="margin:0.5rem 0 0"><a href="/pricing">Open Feezo pricing</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">School Fee Collection Software: Receipts, Reminders and Dues</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo is school fee collection software for offices that still chase late fees, write receipts by hand and match Excel registers at month end. Record a payment, issue an online fee receipt, send parent reminder messages and see pending dues without waiting for an accountant. School accounts stay on one dashboard: income, expenses and cash position for the school, tuition centre or academy.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Management for Schools, Tuition Centres, Academies and Madrasas</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Schools, pre-schools, tuition centres, coaching institutes, language academies, madrasas, arts academies, sports academies and colleges use Feezo to collect monthly, term or course fees. The same fee management software covers CBSE, ICSE and Kerala state board schools, plus institutes serving Malayali and Indian families.</p>
  ${seoLinkList([
    { href: "/solutions", label: "Fee management solutions" },
    { href: "/solutions/kerala-schools", label: "Fee software for Kerala schools" },
    { href: "/solutions/cbse-schools", label: "Fee software for CBSE schools" },
    { href: "/solutions/tamil-nadu-schools", label: "Fee software for Tamil Nadu schools" },
    { href: "/solutions/karnataka-schools", label: "Fee software for Karnataka schools" },
    {
      href: "/solutions/tuition-and-coaching-centres",
      label: "Fee software for tuition and coaching centres",
    },
    { href: "/features/school-fee-management", label: "School fee management features" },
    { href: "/features/school-accounting", label: "School accounting features" },
  ])}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">School Fee Software in Kerala, India and the Gulf</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo is operated by MAC ADZ in Malappuram, Kerala. School offices in Kerala and across India use it for fee collection and school accounts. Institutes serving Indian communities in the UAE, Saudi Arabia, Qatar, Oman, Kuwait and Bahrain use the same workspace, with country pages for local fee collection.</p>
  ${seoLinkList([
    { href: "/where-we-serve", label: "Where Feezo serves" },
    {
      href: "/school-fee-management-software-kerala",
      label: "School fee management software in Kerala",
    },
    {
      href: "/school-fee-management-software-uae",
      label: "School fee management software in the UAE",
    },
    {
      href: "/school-fee-management-software-saudi-arabia",
      label: "School fee management software in Saudi Arabia",
    },
    {
      href: "/school-fee-management-software-qatar",
      label: "School fee management software in Qatar",
    },
    {
      href: "/school-fee-management-software-kuwait",
      label: "School fee management software in Kuwait",
    },
    {
      href: "/school-fee-management-software-oman",
      label: "School fee management software in Oman",
    },
    {
      href: "/school-fee-management-software-bahrain",
      label: "School fee management software in Bahrain",
    },
  ])}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Feezo Compared with Excel, Tally and Traditional School ERP</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Many school offices still run fee collection in spreadsheets, a general accounting package, or a large school ERP that the office does not use every day. Feezo is a mini ERP focused on fees and school accounts, so receipts, reminders, dues and cash position stay in one place.</p>
  ${seoLinkList([
    { href: "/compare", label: "Compare Feezo" },
    { href: "/compare/feezo-vs-excel", label: "Feezo vs Excel" },
    { href: "/compare/feezo-vs-tally", label: "Feezo vs Tally" },
    { href: "/compare/feezo-vs-traditional-erp", label: "Feezo vs traditional school ERP" },
  ])}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Frequently Asked Questions About School Fee Management Software</h2>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">What is school fee management software?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">School fee management software helps a school office collect fees, issue receipts, track dues and keep school accounts in one place. Feezo focuses first on fee collection and school accounts — the work that takes most office time in India schools and academies.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">How does Feezo help track pending fees?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Feezo keeps a record of every fee, shows which payments are pending and helps send reminders to parents. Online receipts are issued from the same system, so the school always has an up-to-date view of what has been collected and what is due.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Can fees be managed without an accountant?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. Feezo is designed so a school office can handle fees, receipts and basic accounts without a separate accountant for daily entries. Schools that already have an accountant can use the reports to save time.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Is Feezo for schools in Kerala and the Gulf?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. Feezo is operated from Malappuram, Kerala and is used by schools and academies across India, plus institutes serving Malayali and Indian communities in the UAE, Saudi Arabia, Qatar, Oman, Kuwait and Bahrain. See <a href="/where-we-serve">Where we serve</a> for country pages.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Is there a free trial?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Yes. You can start a 14-day free trial from feezo.app with no card required. Create a school account, add your fee details and try the system with your own data before you decide.</p>
`);
}

function whyFeezoBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Why Schools Choose Feezo for Fee Collection and Accounts</h1>
  <p data-speakable="intro" style="margin:1rem 0 0;color:#3f3f46">Schools choose Feezo to replace paper receipts, Excel registers and one-by-one parent calls with one fee collection system. Online receipts, staff-triggered WhatsApp follow-ups, dues tracking and school accounts sit together so the office knows who paid and management always sees cash position.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Why Do School Offices Struggle With Monthly Fee Collection?</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Late payments, handwritten receipts and scattered Excel or WhatsApp records make it hard to say who paid. Staff chase parents one by one, and month-end accounts are matched by hand — often with an accountant just to keep the books straight.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">How Does Feezo Fix Fee Collection and School Accounts?</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo issues online receipts instantly, lets staff send WhatsApp follow-ups with pay links, shows pending dues at a glance, and puts income, expenses and cash position on one dashboard — without a second Excel file.</p>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    <li>Online fee receipts are issued instantly and saved against each student.</li>
    <li>Reminder messages go to parents for pending fees.</li>
    <li>Pending fees are visible at a glance.</li>
    <li>Income, expenses and cash position sit on one dashboard.</li>
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Who Is Feezo For?</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo fits school owners and principals who need clear numbers, office staff who want less manual work, and academies in Kerala, India and the Gulf that collect fees every month and need reliable records.</p>
  <p style="margin:0.5rem 0 0"><a href="/who-is-feezo-for">See every academy type Feezo supports</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Where Is Feezo Operated From?</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo is operated by MAC ADZ in Malappuram, Kerala. The team helps schools and academies start fee collection software that matches how Indian school offices actually work.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Why Feezo — FAQ</h2>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Why do schools choose Feezo instead of Excel or paper receipts?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Schools choose Feezo to replace paper receipts, Excel registers and one-by-one parent calls with one fee collection system. Online receipts, staff-triggered WhatsApp follow-ups, dues tracking and school accounts sit together so the office knows who paid and management always sees cash position.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">How is Why Feezo different from the product overview?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Why Feezo explains the monthly fee problem and why schools switch. The product page shows what Feezo does as a mini ERP for fees and accounts. Use Why Feezo for the narrative; use Product and Features for capability detail.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Does Feezo replace an accountant?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Feezo reduces day-to-day fee paperwork and gives management a live view of income, expenses and cash. Many schools still work with a CA for statutory filings — Feezo keeps the fee and ledger trail ready for them.</p>
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Is Feezo only for Kerala schools?</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Feezo is operated from Malappuram, Kerala, and serves schools and academies across India and the Gulf. Local currency and support options are listed on each Where We Serve country page.</p>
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
  <h1 style="margin:0;font-size:2rem">Fee Management Software for Academies, Coaching &amp; Schools</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">Chasing parents for pending fees, writing receipts by hand and reconciling registers every month? Feezo is fee management software that handles fee collection, reminders and online receipts in one place, so your team in Kerala, India or the Gulf can focus on teaching instead of accounts.</p>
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
  <p style="margin:0.35rem 0 0;color:#3f3f46">Handle batch-wise fees and send staff-triggered due follow-ups from one workspace.</p>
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
  <h3 style="margin:1rem 0 0;font-size:1.05rem">Staff-triggered fee follow-ups</h3>
  <p style="margin:0.35rem 0 0;color:#3f3f46">Staff send 1-click WhatsApp follow-ups pre-filled with pending dues. There is no unattended scheduled reminder cron.</p>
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
  <p style="margin:0.35rem 0 0;color:#3f3f46">Staff send 1-click and bulk WhatsApp follow-ups pre-filled with exact pending dues and Cashfree UPI/card payment links. Feezo does not run unattended scheduled WhatsApp or SMS reminders. WhatsApp integration is on the Enterprise plan.</p>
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
  <h1 style="margin:0;font-size:2rem">School ERP for Fees, Online Receipts and Accounts</h1>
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
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Product questions</h2>
  ${PRODUCT_FAQ.map(
    (item) =>
      `<h3 style="margin:1rem 0 0;font-size:1.05rem">${esc(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${esc(item.a)}</p>`,
  ).join("\n  ")}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Made for Schools and Academies</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo suits schools and academies that collect fees every month. Start with a 14-day free trial or book a demo.</p>
`);
}

function featuresBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">School Fee Software Features: Receipts, Reminders &amp; Accounts</h1>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Online Fee Receipts</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Issue a digital receipt as soon as a payment is recorded. Receipts are saved against each student, so you can find, reprint or share them in seconds.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Reminder Messages</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Send WhatsApp follow-ups to parents for pending fees without calling each one. Timely reminders reduce late payments and save staff hours every month.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee Due Tracking</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">See who has paid and who has pending fees at a glance. Spot late payers early and follow up before dues pile up at the month end.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Reports and School Accounts</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Track income, expenses and cash position on one dashboard. Management can check the numbers at any time, without waiting for month-end accounts.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Feature questions</h2>
  ${FEATURES_FAQ.map(
    (item) =>
      `<h3 style="margin:1rem 0 0;font-size:1.05rem">${esc(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${esc(item.a)}</p>`,
  ).join("\n  ")}
`);
}

function setupBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Set Up School Fee Management Software in Minutes</h1>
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
  <h1 style="margin:0;font-size:2rem">School Fee Software Pricing: Start with a 14-Day Free Trial</h1>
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
  <h1 style="margin:0;font-size:2rem">School Fee Management Blog: Receipts, Reminders &amp; Accounts</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">Practical guides for schools and academies in Kerala, India and the Gulf collecting fees, issuing online receipts, and running school accounts with Feezo.</p>
  <!--feezo-blog-list-->
  <p style="margin:1.25rem 0 0"><a href="/pricing">Pricing</a> · <a href="/features">Features</a> · <a href="/contact">Contact</a></p>
`);
}

function contactBody() {
  const wa = `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(WA_PREFILL)}`;
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Contact Feezo — School Fee Software Demo &amp; Sales</h1>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Book a Demo of Feezo</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Want to see how Feezo handles fee collection, online receipts and school accounts? Book a demo, ask a question or get help with setup. Our team is based in Malappuram, Kerala and supports schools across India and the Gulf.</p>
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
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Frequently asked</h2>
  ${CONTACT_FAQ.map(
    (item) =>
      `<h3 style="margin:1rem 0 0;font-size:1.05rem">${esc(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${esc(item.a)}</p>`,
  ).join("\n  ")}
`);
}

function supportBody() {
  const wa = `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent("Hi Feezo support, I need help with my school workspace.")}`;
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">Feezo Support for School Fee Software</h1>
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
  ${SUPPORT_FAQ.map(
    (item) =>
      `<h3 style="margin:1rem 0 0;font-size:1.05rem">${esc(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${esc(item.a)}</p>`,
  ).join("\n  ")}
  <p style="margin:2rem 0 0">
    <a href="/">Feezo home</a> ·
    <a href="/login">Sign in</a> ·
    <a href="/contact">Contact sales</a> ·
    <a href="/signup/school">Start a 14-day trial</a>
  </p>
`);
}

function storeBadgesHtml(playUrl, appleUrl) {
  return `<p style="display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;justify-content:center">
    <a href="${esc(appleUrl)}" rel="noopener" target="_blank"><img src="/badges/app-store.svg" alt="Download on the App Store" width="135" height="45" /></a>
    <a href="${esc(playUrl)}" rel="noopener" target="_blank"><img src="/badges/google-play.png" alt="Get it on Google Play" width="155" height="60" /></a>
  </p>`;
}

function downloadBody() {
  const p = DOWNLOAD;
  const shell = seoShell("");
  const header = shell.slice(0, shell.indexOf("<main"));
  const footer = shell.slice(shell.indexOf("<footer"));
  return `${header}
<main style="max-width:64rem;margin:0 auto;padding:4.5rem 1.25rem 3rem;font-family:system-ui,sans-serif;color:#0B1B33;line-height:1.5">
  <h1 style="margin:0;font-size:2rem;text-align:center">${esc(p.h1)}</h1>
  <p style="margin:1rem auto 0;max-width:42rem;color:#64748B;text-align:center">${esc(p.intro)}</p>
  ${storeBadgesHtml(PLAY_HERO, APPLE_HERO)}
  <h2>${esc(p.audience.h2)}</h2>
  ${p.audience.items.map((item) => `<h3>${esc(item.title)}</h3><p>${esc(item.body)}</p>`).join("\n  ")}
  <h2>Screenshots</h2>
  <ul>
    ${p.screenshots.map((shot) => `<li><img src="${esc(shot.src)}" alt="${esc(shot.alt)}" width="220" height="476" loading="lazy" /><p>${esc(shot.caption)}</p></li>`).join("\n    ")}
  </ul>
  <h2>${esc(p.features.h2)}</h2>
  <ul>
    ${p.features.items.map((item) => `<li><h3>${esc(item.title)}</h3><p>${esc(item.body)}</p></li>`).join("\n    ")}
  </ul>
  <h2>${esc(p.steps.h2)}</h2>
  <ol>
    ${p.steps.items.map((item) => `<li><h3>${esc(item.title)}</h3><p>${esc(item.body)}</p></li>`).join("\n    ")}
  </ol>
  <h2>Frequently asked questions</h2>
  ${p.faqs.map((item) => `<h3>${esc(item.q)}</h3><p>${esc(item.a)}</p>`).join("\n  ")}
  <h2>${esc(p.closing.h2)}</h2>
  <p>${esc(p.closing.body)}</p>
  ${storeBadgesHtml(PLAY_HERO, APPLE_HERO)}
  <p><a href="/signup/school">Start a 14-day trial</a></p>
  <nav aria-label="Related pages">
    <a href="/features">Features</a> ·
    <a href="/pricing">Pricing</a> ·
    <a href="/setup">Setup</a> ·
    <a href="/who-is-feezo-for">Who it's for</a> ·
    <a href="/contact">Contact</a>
  </nav>
</main>
${footer}`;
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
          if (el) el.remove();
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
  const htmlLang = seo.htmlLang || ogLocaleToLang(seo.ogLocale);
  let html = patchHead(base, headTags(seo), htmlLang);
  if (stripBoot) html = stripBootShell(html);
  if (bodyHtml) html = injectSeoBody(html, bodyHtml);
  if (stripBoot) {
    html = html.replace(/<html\s+lang=["'][^"']*["']/i, `<html lang="${htmlLang}" class="no-boot"`);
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

function locationPageSeo(page) {
  const pathName = page.path;
  const canonical = `${SITE}${pathName}`;
  return {
    title: page.title,
    description: page.description,
    canonical,
    ogTitle: page.title,
    ogDescription: page.description,
    ogUrl: canonical,
    ogLocale: page.ogLocale || "en_IN",
    htmlLang: ogLocaleToLang(page.ogLocale),
    hreflang: locationHreflangCluster(),
    jsonLd: [
      breadcrumbLd([
        { name: "Feezo", path: "/" },
        { name: "Where We Serve", path: "/where-we-serve" },
        { name: page.crumb, path: pathName },
      ]),
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: page.title,
        headline: page.h1,
        description: page.description,
        inLanguage: ogLocaleToLang(page.ogLocale),
        dateModified: "2026-12-08",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": SOFTWARE_ID },
        primaryImageOfPage: { "@type": "ImageObject", url: OG_IMAGE },
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: ["h1", "[data-speakable='intro']"],
        },
      },
      { "@id": SOFTWARE_ID },
      faqPageLd(page.faq),
      ...(page.key === "kerala"
        ? [
            localBusinessLd({
              url: canonical,
              name: "Feezo — Malappuram, Kerala",
            }),
          ]
        : []),
    ],
  };
}

const LOCATION_HUB = {
  path: "/where-we-serve",
  title: "School Fee Software in Kerala and the Gulf | Where We Serve",
  description:
    "See where Feezo serves: school fee management software for schools, tuition centres and academies in India and the Gulf. Start a free 14-day trial.",
  h1: "Where We Serve: Fee Management Software for India and the Gulf",
  intro:
    "Feezo is school fee management software for schools, tuition centres and academies that want to stop chasing payments and start working from one clear fee record. Collect fees in your local currency, send digital receipts, track dues by class or batch and see your cash position at any time. See where we serve below, or start a free 14-day trial and set up in a day.",
  locations: [
    {
      path: "/school-fee-management-software-kerala",
      label: "Kerala, India (INR)",
      summary:
        "Fee management for CBSE, ICSE and state syllabus schools, tuition centres and entrance academies.",
      linkLabel: "School fee management software in Kerala",
    },
    {
      path: "/school-fee-management-software-uae",
      label: "United Arab Emirates (AED)",
      summary:
        "Instalments, mid-year admissions and varied fee plans for Indian curriculum and international schools and academies.",
      linkLabel: "School fee management software in the UAE",
    },
    {
      path: "/school-fee-management-software-saudi-arabia",
      label: "Saudi Arabia (SAR)",
      summary: "Clear records, digital receipts and fast reports for schools and academies.",
      linkLabel: "School fee management software in Saudi Arabia",
    },
    {
      path: "/school-fee-management-software-qatar",
      label: "Qatar (USD)",
      summary: "A light, simple system for small and growing schools and academies.",
      linkLabel: "School fee management software in Qatar",
    },
    {
      path: "/school-fee-management-software-kuwait",
      label: "Kuwait (USD)",
      summary:
        "Accurate, easy-to-audit records for term-wise fees and families with several children.",
      linkLabel: "School fee management software in Kuwait",
    },
    {
      path: "/school-fee-management-software-oman",
      label: "Oman (OMR)",
      summary: "Fee administration that a small office team can run on its own.",
      linkLabel: "School fee management software in Oman",
    },
    {
      path: "/school-fee-management-software-bahrain",
      label: "Bahrain (USD)",
      summary: "Dependable records and quick reports for compact schools and academies.",
      linkLabel: "School fee management software in Bahrain",
    },
  ],
  faq: [
    {
      q: "Which countries does Feezo support?",
      a: "Feezo has pages for institutions in Kerala (India), the UAE, Saudi Arabia, Qatar, Kuwait, Oman and Bahrain. Campus books use the supported ledger currency for that country: INR, AED, SAR, OMR or USD.",
    },
    {
      q: "Which currencies can I use?",
      a: "You can record campus fees in INR, AED, SAR, OMR and USD. UAE, Saudi Arabia and Oman use native AED, SAR and OMR. Qatar, Kuwait and Bahrain campuses record ledgers in USD, not native QAR, KWD or BHD. SaaS billing stays in INR unless an invoice says otherwise.",
    },
    {
      q: "Is Feezo only for schools?",
      a: "No. Feezo is built for schools, tuition centres and academies. You can set up fees by class, batch or course.",
    },
    {
      q: "Can I manage more than one branch?",
      a: "Yes. Multi-branch institutions can track fee collection across branches from one account.",
    },
    {
      q: "Is there a free trial?",
      a: "Yes. You can start a free 14-day trial and set up your institution before you choose a plan.",
    },
  ],
};

const LOCATION_COUNTRIES = [
  {
    key: "kerala",
    path: "/school-fee-management-software-kerala",
    crumb: "Kerala",
    currency: "INR",
    countryCode: "IN",
    ogLocale: "en_IN",
    primaryKeyword: "school fee management software kerala",
    title: "School Fee Management Software in Kerala | Feezo",
    description:
      "Kerala location page for Feezo: collect school and academy fees in INR, issue receipts, track dues, and get Malayalam and English support from Malappuram. Free 14-day trial.",
    h1: "Feezo School Fee Software for Kerala Offices",
    intro:
      "This is the Kerala geo page for Feezo: INR fee collection, digital receipts, dues tracking and cash position, with Malayalam and English support from Malappuram. For the board-and-solution hub covering CBSE, ICSE, State schools, tuition and coaching workflows, open the Kerala schools solutions page. Start a free 14-day trial.",
    problemsH2: "Fee collection problems Kerala institutions face",
    helpsH2: "How Feezo’s fee management software simplifies collection",
    faq: [
      {
        q: "Does Feezo work for tuition centres in Kerala?",
        a: "Yes. Feezo is built for schools, tuition centres and academies. You can set up fees by batch or course and track monthly dues without a spreadsheet.",
      },
      {
        q: "Can I use Feezo for fees in INR?",
        a: "Yes. Feezo works in Indian rupees for institutions in Kerala and the rest of India.",
      },
      {
        q: "Can I send fee receipts to parents?",
        a: "Yes. Feezo generates a digital receipt for each payment, so you don’t have to write receipts by hand.",
      },
      {
        q: "Is there a free trial?",
        a: "Yes. You can start a free 14-day trial and set up your institution before you decide on a plan. See the Pricing page for plans.",
      },
      {
        q: "Can I manage more than one branch?",
        a: "Yes. Multi-branch institutions can track fee collection across branches from one account.",
      },
    ],
  },
  {
    key: "uae",
    path: "/school-fee-management-software-uae",
    crumb: "UAE",
    currency: "AED",
    countryCode: "AE",
    ogLocale: "en_AE",
    primaryKeyword: "school fee management software uae",
    title: "School Fee Management Software in UAE | Feezo",
    description:
      "School fee management software for UAE schools, tuition centres and academies. Collect fees in AED, send digital receipts, track dues. Free 14-day trial.",
    h1: "School Fee Management Software in the UAE",
    intro:
      "Feezo is school fee management software for the UAE, built for schools, tuition centres and academies that want to collect fees in AED without chasing parents or maintaining spreadsheets. Record payments, issue digital receipts, track dues by class and see your cash position in one place. Try it free for 14 days.",
    problemsH2: "Why fee collection is hard for UAE schools and academies",
    helpsH2: "How Feezo’s fee management software helps UAE institutions",
    faq: [
      {
        q: "Does Feezo support AED?",
        a: "Yes. UAE campuses can record and report fees in AED. Cashfree online pay is India-focused; Gulf campuses use Feezo for dues tracking, digital receipts and parent-portal visibility. SaaS billing stays in INR unless an invoice says otherwise.",
      },
      {
        q: "Is Feezo suitable for Indian curriculum schools in the UAE?",
        a: "Yes. Feezo is built for schools of different curricula, as well as tuition centres and academies.",
      },
      {
        q: "Can I track instalments and pending fees?",
        a: "Yes. You can record each payment and see pending dues by student, class or batch.",
      },
      {
        q: "Can I send receipts to parents?",
        a: "Yes. Feezo generates a digital receipt for every payment.",
      },
      {
        q: "Can I try Feezo before choosing a plan?",
        a: "Yes. You can start a free 14-day trial and set up your institution first.",
      },
    ],
  },
  {
    key: "saudi",
    path: "/school-fee-management-software-saudi-arabia",
    crumb: "Saudi Arabia",
    currency: "SAR",
    countryCode: "SA",
    ogLocale: "en_SA",
    primaryKeyword: "school fee management software saudi arabia",
    title: "School Fee Management Software in Saudi Arabia | Feezo",
    description:
      "School fee management software for Saudi Arabia. Collect fees in SAR, send digital receipts, track dues and get reports. Start a free 14-day trial.",
    h1: "School Fee Management Software in Saudi Arabia",
    intro:
      "Feezo is school fee management software for Saudi Arabia, designed for schools, tuition centres and academies that collect fees in SAR and want clear, reliable records. Replace handwritten receipts and scattered spreadsheets with digital receipts, dues tracking and reports you can trust. Start a free 14-day trial today.",
    problemsH2: "Fee management challenges in Saudi schools and academies",
    helpsH2: "How Feezo’s fee management software helps Saudi institutions",
    faq: [
      {
        q: "Does Feezo support SAR?",
        a: "Yes. Saudi campuses can record fees in SAR. Cashfree online pay is India-focused; Gulf campuses use Feezo for dues tracking, digital receipts and parent-portal visibility. SaaS billing stays in INR unless an invoice says otherwise.",
      },
      {
        q: "Is Feezo suitable for academies and tuition centres?",
        a: "Yes. Feezo is built for schools, tuition centres and academies, with fees set up by class, batch or course.",
      },
      {
        q: "Can I see all pending fees in one place?",
        a: "Yes. You can view pending dues by student, class or batch and follow up from there.",
      },
      {
        q: "Can I generate receipts for parents?",
        a: "Yes. Feezo generates a digital receipt for each payment.",
      },
      {
        q: "Is there a free trial?",
        a: "Yes. You can start a free 14-day trial and set up your institution before you pick a plan.",
      },
    ],
  },
  {
    key: "qatar",
    path: "/school-fee-management-software-qatar",
    crumb: "Qatar",
    currency: "USD",
    countryCode: "QA",
    ogLocale: "en_QA",
    primaryKeyword: "school fee management software qatar",
    title: "School Fee Management Software in Qatar | Feezo",
    description:
      "Track school and academy fees in USD for Qatar campuses with Feezo. Digital receipts, staff follow-ups and dues reports. Try free for 14 days.",
    h1: "School and Academy Fee Management Software in Qatar",
    intro:
      "Feezo is school fee management software for Qatar campuses that keep fee ledgers in USD. Feezo does not record native QAR. Keep payments, receipts and dues in one system, follow up with parents, and give the office parent-portal visibility. Cashfree online pay is India-focused. Start a free 14-day trial.",
    problemsH2: "Fee collection in Qatar’s school and academy community",
    helpsH2: "How Feezo helps Qatar institutions",
    faq: [
      {
        q: "Does Feezo support QAR?",
        a: "Qatar campuses record fees in USD, not native QAR. UAE, Saudi Arabia and Oman can use AED, SAR and OMR. Cashfree online pay is India-focused; Qatar campuses use Feezo for dues tracking, digital receipts and parent-portal visibility. SaaS billing stays in INR unless an invoice says otherwise.",
      },
      {
        q: "Can small academies use Feezo?",
        a: "Yes. Feezo is built for schools, tuition centres and academies of different sizes.",
      },
      {
        q: "Can I track instalment payments?",
        a: "Yes. You can record each payment and see what is still pending for every student.",
      },
      {
        q: "Do I get receipts for parents?",
        a: "Yes. Feezo generates a digital receipt for every payment.",
      },
      {
        q: "Can I try it before I pay?",
        a: "Yes. You can start a free 14-day trial and set up your institution first.",
      },
    ],
  },
  {
    key: "kuwait",
    path: "/school-fee-management-software-kuwait",
    crumb: "Kuwait",
    currency: "USD",
    countryCode: "KW",
    ogLocale: "en_KW",
    primaryKeyword: "school fee management software kuwait",
    title: "School Fee Management Software in Kuwait | Feezo",
    description:
      "Run school and academy fee collection in USD for Kuwait campuses with Feezo. Digital receipts, staff follow-ups and dues reports. Try free for 14 days.",
    h1: "School and Academy Fee Management Software in Kuwait",
    intro:
      "Feezo is school fee management software for Kuwait campuses that keep fee ledgers in USD. Feezo does not record native KWD. Replace handwritten receipts and manual lists with digital receipts, dues tracking and parent-portal visibility. Cashfree online pay is India-focused. Start your free 14-day trial.",
    problemsH2: "Why accuracy matters in Kuwaiti fee collection",
    helpsH2: "How Feezo supports Kuwait institutions",
    faq: [
      {
        q: "Does Feezo support KWD?",
        a: "Kuwait campuses record fees in USD, not native KWD. UAE, Saudi Arabia and Oman can use AED, SAR and OMR. Cashfree online pay is India-focused; Kuwait campuses use Feezo for dues tracking, digital receipts and parent-portal visibility. SaaS billing stays in INR unless an invoice says otherwise.",
      },
      {
        q: "Is Feezo suitable for Indian curriculum schools in Kuwait?",
        a: "Yes. Feezo is built for schools, tuition centres and academies of different types.",
      },
      {
        q: "Can I see each family’s payment history?",
        a: "Yes. You can see every payment, receipt and pending balance for each student.",
      },
      {
        q: "Can I send receipts to parents?",
        a: "Yes. Feezo generates a digital receipt for every payment.",
      },
      {
        q: "Is there a free trial?",
        a: "Yes. You can start a free 14-day trial and set up your institution first.",
      },
    ],
  },
  {
    key: "oman",
    path: "/school-fee-management-software-oman",
    crumb: "Oman",
    currency: "OMR",
    countryCode: "OM",
    ogLocale: "en_OM",
    primaryKeyword: "school fee management software oman",
    title: "School Fee Management Software in Oman | Feezo",
    description:
      "Simplify school and academy fees in OMR with Feezo. Digital receipts, staff-triggered follow-ups and dues reports for Oman institutions. Try free for 14 days.",
    h1: "School and Academy Fee Management Software in Oman",
    intro:
      "Feezo is school fee management software for Oman, made for schools, tuition centres and academies that collect fees in OMR. Keep payments, receipts and dues in one clear system, follow up on pending fees easily and give management the reports they need. Start a free 14-day trial and set up in a day.",
    problemsH2: "Fee collection in Oman’s schools and academies",
    helpsH2: "What Feezo does for Oman institutions",
    faq: [
      {
        q: "Does Feezo support OMR?",
        a: "Yes. Oman campuses can record fees in OMR. Cashfree online pay is India-focused; Gulf campuses use Feezo for dues tracking, digital receipts and parent-portal visibility. SaaS billing stays in INR unless an invoice says otherwise.",
      },
      {
        q: "Can a small academy in Oman use Feezo?",
        a: "Yes. Feezo is built for schools, tuition centres and academies of different sizes.",
      },
      {
        q: "Can I track pending fees by class or batch?",
        a: "Yes. You can view pending dues by student, class or batch.",
      },
      {
        q: "Do parents get receipts?",
        a: "Yes. Feezo generates a digital receipt for every payment.",
      },
      {
        q: "Can I try Feezo before choosing a plan?",
        a: "Yes. You can start a free 14-day trial and set up your institution first.",
      },
    ],
  },
  {
    key: "bahrain",
    path: "/school-fee-management-software-bahrain",
    crumb: "Bahrain",
    currency: "USD",
    countryCode: "BH",
    ogLocale: "en_BH",
    primaryKeyword: "school fee management software bahrain",
    title: "School Fee Management Software in Bahrain | Feezo",
    description:
      "Manage school and academy fees in USD for Bahrain campuses with Feezo. Digital receipts, staff follow-ups and dues reports. Try free for 14 days.",
    h1: "School and Academy Fee Management Software in Bahrain",
    intro:
      "Feezo is school fee management software for Bahrain campuses that keep fee ledgers in USD. Feezo does not record native BHD. Move from registers and spreadsheets to digital receipts, dues tracking and parent-portal visibility. Cashfree online pay is India-focused. Start a free 14-day trial today.",
    problemsH2: "The fee management challenge in Bahrain",
    helpsH2: "How Feezo helps Bahrain institutions",
    faq: [
      {
        q: "Does Feezo support BHD?",
        a: "Bahrain campuses record fees in USD, not native BHD. UAE, Saudi Arabia and Oman can use AED, SAR and OMR. Cashfree online pay is India-focused; Bahrain campuses use Feezo for dues tracking, digital receipts and parent-portal visibility. SaaS billing stays in INR unless an invoice says otherwise.",
      },
      {
        q: "Is Feezo suitable for academies and tuition centres?",
        a: "Yes. Feezo is built for schools, tuition centres and academies, with fees set up by class, batch or course.",
      },
      {
        q: "Can I follow up on pending fees?",
        a: "Yes. You can see pending dues by student, class or batch and send reminders from there.",
      },
      {
        q: "Can I generate receipts for parents?",
        a: "Yes. Feezo generates a digital receipt for each payment.",
      },
      {
        q: "Is there a free trial?",
        a: "Yes. You can start a free 14-day trial and set up your institution before choosing a plan.",
      },
    ],
  },
];

function whereWeServeBody() {
  const p = LOCATION_HUB;
  return seoShell(`
  <nav aria-label="Breadcrumb" style="margin:0 0 1rem;font-size:0.85rem;color:#64748b">
    <a href="/">Home</a> · <span>Where we serve</span>
  </nav>
  <h1 style="margin:0;font-size:2rem">${esc(p.h1)}</h1>
  <p data-speakable="intro" style="margin:1rem 0 0;color:#3f3f46">${esc(p.intro)}</p>
  <p style="margin:1.25rem 0 0">
    <a href="/signup/school">Start your free 14-day trial</a> ·
    <a href="/contact">Contact</a>
  </p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Where we serve</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${p.locations
      .map(
        (item) =>
          `<li style="margin:0.5rem 0"><strong>${esc(item.label)}</strong>: ${esc(item.summary)} <a href="${item.path}">${esc(item.linkLabel)}</a></li>`,
      )
      .join("\n    ")}
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">What every Feezo institution gets</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Wherever you are, fee collection has the same core needs. Feezo covers fee structures, collection in local currency, digital receipts, dues tracking, reminders, reports, and expenses and cash position.</p>
  <p style="margin:0.75rem 0 0"><a href="/features">See the full list on the Features page</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">How fee collection differs from country to country</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">The problems are similar everywhere: handwritten receipts, scattered spreadsheets, late follow-ups and slow reports. The way fees are paid is not. Feezo is built to handle these differences with your own fee structure and local currency.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Built for schools, tuition centres and academies</h2>
  <p style="margin:0.75rem 0 0"><a href="/who-is-feezo-for">See who Feezo is for</a> · <a href="/setup">Setup</a> · <a href="/pricing">Pricing</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee management software FAQs for India and the Gulf</h2>
  ${p.faq
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${esc(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${esc(item.a)}</p>`,
    )
    .join("\n  ")}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Related reading</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    <li><a href="/blog/school-fee-collection-stop-chasing-payments">How schools can stop chasing fee payments every month</a></li>
    <li><a href="/blog/replace-excel-for-school-fee-collection">How schools can replace Excel for fee collection</a></li>
    <li><a href="/blog/multi-branch-fee-collection-academies">Multi-branch fee collection for growing academies</a></li>
  </ul>
`);
}

function locationCountryBody(page) {
  const siblings = LOCATION_COUNTRIES.filter((item) => item.key !== page.key).slice(0, 4);
  return seoShell(`
  <nav aria-label="Breadcrumb" style="margin:0 0 1rem;font-size:0.85rem;color:#64748b">
    <a href="/">Home</a> · <a href="/where-we-serve">Where we serve</a> · <span>${esc(page.crumb)}</span>
  </nav>
  <h1 style="margin:0;font-size:2rem">${esc(page.h1)}</h1>
  <p data-speakable="intro" style="margin:1rem 0 0;color:#3f3f46">${esc(page.intro)}</p>
  ${page.paymentMethods || page.termDates ? `<p style="margin:1rem 0 0">Currency: ${esc(page.currency)}</p>${page.paymentMethods ? `<p>Payment methods: ${esc(page.paymentMethods)}</p>` : ""}${page.termDates ? `<p>Term dates: ${esc(page.termDates)}</p>` : ""}` : ""}
  <p style="margin:1.25rem 0 0">
    <a href="/signup/school">Start your free 14-day trial</a> ·
    <a href="/contact">Contact</a>
  </p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(page.problemsH2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Institutions still face handwritten receipts, scattered spreadsheets, late follow-ups and slow management reports.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(page.helpsH2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Feezo keeps fee structures, collection, digital receipts, dues tracking, reminders, reports and cash position in one system.</p>
  <p style="margin:0.75rem 0 0"><a href="/features">Features</a> · <a href="/product">Product</a> · <a href="/who-is-feezo-for">Who Feezo is for</a>${page.key === "kerala" ? ' · <a href="/solutions/kerala-schools">Kerala schools solution</a>' : ""}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Set up in a day</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">Add your classes or batches, enter your fee structure, add students and start recording payments. <a href="/setup">Setup</a> · <a href="/pricing">Pricing</a></p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Frequently asked questions</h2>
  ${page.faq
    .map(
      (item) =>
        `<h3 style="margin:1rem 0 0;font-size:1.05rem">${esc(item.q)}</h3><p style="margin:0.35rem 0 0;color:#3f3f46">${esc(item.a)}</p>`,
    )
    .join("\n  ")}
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Fee management in nearby regions</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${siblings
      .map(
        (item) =>
          `<li><a href="${item.path}">School fee management software in ${esc(item.crumb)}</a> (${esc(item.currency)})</li>`,
      )
      .join("\n    ")}
  </ul>
  <p style="margin:1.25rem 0 0">
    <a href="/signup/school">Start free 14-day trial</a> ·
    <a href="/where-we-serve">Where we serve</a> ·
    <a href="/contact">Contact</a>
  </p>
`);
}

const pages = {
  home: {
    title: "Feezo — School Fee Management & Accounting Software for India",
    description:
      "Feezo is school fee management software and a mini ERP for schools in Kerala, India and the Gulf. Collect fees, issue online receipts, send parent reminders and run school accounts in one place. Start a free 14-day trial.",
    canonical: `${SITE}/`,
    ogTitle: "Feezo — School Fee Management & Accounting Software for India",
    ogDescription:
      "Feezo is school fee management software and a mini ERP for schools in Kerala, India and the Gulf. Collect fees, issue online receipts, send parent reminders and run school accounts in one place. Start a free 14-day trial.",
    ogUrl: `${SITE}/`,
    htmlLang: "en-IN",
    hreflang: locationHreflangCluster(),
    jsonLd: [faqPageLd(HOME_FAQ)],
  },
  whyFeezo: pageSeo(
    "/why-feezo",
    "Why Schools Choose Feezo | Fee Collection Software & School Accounts",
    "See why schools in Kerala and India choose Feezo fee collection software to replace paper receipts, Excel registers and manual parent follow-ups with one system for fees and school accounts.",
    "Why Feezo",
    [
      faqPageLd([
        {
          q: "Why do schools choose Feezo instead of Excel or paper receipts?",
          a: "Schools choose Feezo to replace paper receipts, Excel registers and one-by-one parent calls with one fee collection system. Online receipts, staff-triggered WhatsApp follow-ups, dues tracking and school accounts sit together so the office knows who paid and management always sees cash position.",
        },
        {
          q: "How is Why Feezo different from the product overview?",
          a: "Why Feezo explains the monthly fee problem and why schools switch. The product page shows what Feezo does as a mini ERP for fees and accounts. Use Why Feezo for the narrative; use Product and Features for capability detail.",
        },
        {
          q: "Does Feezo replace an accountant?",
          a: "Feezo reduces day-to-day fee paperwork and gives management a live view of income, expenses and cash. Many schools still work with a CA for statutory filings — Feezo keeps the fee and ledger trail ready for them.",
        },
        {
          q: "Is Feezo only for Kerala schools?",
          a: "Feezo is operated from Malappuram, Kerala, and serves schools and academies across India and the Gulf. Local currency and support options are listed on each Where We Serve country page.",
        },
      ]),
    ],
  ),
  whoItsFor: pageSeo(
    "/who-is-feezo-for",
    "Fee Management Software for Academies in Kerala & the Gulf | Feezo",
    "Fee management software for tuition centres, coaching institutes and schools in Kerala, India and the GCC. Collect fees on time, send reminders and issue online receipts — without an accountant.",
    "Who It's For",
    [faqPageLd(WHO_ITS_FOR_FAQ)],
  ),
  product: pageSeo(
    "/product",
    "School ERP for Fees & Accounts | Feezo Product Overview",
    "See inside Feezo school ERP: fee collection software, online fee receipts, parent reminders, dues tracking, reports and school accounts in one system for India schools and academies.",
    "Product",
    [faqPageLd(PRODUCT_FAQ)],
  ),
  features: pageSeo(
    "/features",
    "School Fee Software Features | Online Receipts, Reminders & Reports",
    "Explore Feezo school fee software features: online fee receipts, staff-triggered WhatsApp follow-ups, dues tracking, income and expense reports and school accounts — all in one workspace.",
    "Features",
    [faqPageLd(FEATURES_FAQ)],
  ),
  setup: pageSeo(
    "/setup",
    "Set Up School Fee Management in Minutes | Feezo Setup Guide",
    "Set up Feezo school fee management in four steps: create your school account, add students, configure fee structures and start collecting. Free 14-day trial, no card required.",
    "Setup",
  ),
  pricing: pageSeo(
    "/pricing",
    "School Fee Software Pricing India (INR) | Feezo Plans & Free Trial",
    "Compare Feezo school fee software plans for schools and academies in India. INR monthly and annual pricing, with a free 14-day trial and no card required to start.",
    "Pricing",
    [faqPageLd(PRICING_FAQ)],
  ),
  // Must match BlogIndexPage applyDocumentSeo so the title doesn't flip after hydration.
  blog: pageSeo(
    "/blog",
    "Feezo Blog | School Fee Management Insights",
    "Guides and insights on school fee collection, receipts, reminders, and accounts from the Feezo team.",
    "Blog",
  ),
  download: pageSeo("/download", DOWNLOAD.title, DOWNLOAD.description, "Download", [
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE}/download#app`,
      name: "Feezo",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Android, iOS",
      url: `${SITE}/download`,
      description: DOWNLOAD.description,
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
    {
      "@type": "FAQPage",
      mainEntity: DOWNLOAD.faqs.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ]),
  contact: pageSeo(
    "/contact",
    "Contact Feezo | School Fee Software Demo in Malappuram, Kerala",
    "Book a Feezo demo with the Malappuram, Kerala team. Ask about school fee management software, online receipts, parent reminders and setup for schools and academies in India and the Gulf.",
    "Contact",
    [contactPageLd(), localBusinessLd({ url: `${SITE}/contact` }), faqPageLd(CONTACT_FAQ)],
  ),
  support: pageSeo(
    "/support",
    "Feezo Support | School Fee Software Help, Login & Billing",
    "Get help with Feezo school fee software: login, billing, receipts and school accounts. Email support@feezo.app, WhatsApp, or call the Malappuram, Kerala support team.",
    "Support",
    [faqPageLd(SUPPORT_FAQ)],
  ),
  whereWeServe: pageSeo(
    LOCATION_HUB.path,
    LOCATION_HUB.title,
    LOCATION_HUB.description,
    "Where We Serve",
    [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "@id": `${SITE}/where-we-serve#webpage`,
        url: `${SITE}/where-we-serve`,
        name: LOCATION_HUB.title,
        headline: LOCATION_HUB.h1,
        description: LOCATION_HUB.description,
        inLanguage: "en",
        dateModified: "2026-12-08",
        isPartOf: { "@id": WEBSITE_ID },
        about: {
          "@type": "SoftwareApplication",
          name: "Feezo",
          applicationCategory: "BusinessApplication",
          areaServed: ["IN", "AE", "SA", "QA", "KW", "OM", "BH"],
        },
        primaryImageOfPage: { "@type": "ImageObject", url: OG_IMAGE },
      },
      faqPageLd(LOCATION_HUB.faq),
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "Feezo school fee management locations",
        itemListOrder: "https://schema.org/ItemListOrderAscending",
        numberOfItems: LOCATION_HUB.locations.length,
        itemListElement: LOCATION_HUB.locations.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.label,
          description: item.summary,
          url: `${SITE}${item.path}`,
        })),
      },
    ],
  ),
};

function trustPageSeo(page, type) {
  const canonical = `${SITE}${page.path}`;
  return pageSeo(page.path, page.title, page.description, page.crumb, [
    {
      "@type": type,
      "@id": `${canonical}#webpage`,
      url: canonical,
      name: page.title,
      description: page.description,
      inLanguage: "en-IN",
      dateModified: TRUST_PAGES.updated,
      isPartOf: { "@id": WEBSITE_ID },
      about: { "@id": ORG_ID },
      publisher: { "@id": ORG_ID },
    },
  ]);
}

function trustPageBody(page) {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${esc(page.h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">${esc(page.intro)}</p>
  ${page.sections
    .map(
      (section) =>
        `<h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(section.h2)}</h2>${
          section.body ? `<p style="margin:0.75rem 0 0;color:#3f3f46">${esc(section.body)}</p>` : ""
        }${
          section.items
            ? `<ul style="margin:0.75rem 0 0;padding-left:1.25rem">${section.items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`
            : ""
        }`,
    )
    .join("\n  ")}
  <p style="margin:1.25rem 0 0">${page.links.map((link) => `<a href="${link.href}">${esc(link.label)}</a>`).join(" · ")}</p>
  <p style="margin:1rem 0 0;font-size:0.85rem;color:#64748b">Last updated ${esc(TRUST_PAGES.updated)}</p>
`);
}

function pillarPageSeo(page, updated = PILLAR_PAGES.updated) {
  const canonical = `${SITE}${page.path}`;
  return {
    title: page.title,
    description: page.description,
    canonical,
    ogTitle: page.title,
    ogDescription: page.description,
    ogUrl: canonical,
    jsonLd: [
      {
        ...breadcrumbLd([
          { name: "Feezo", path: "/" },
          { name: page.parentCrumb.label, path: page.parentCrumb.href },
          { name: page.crumb, path: page.path },
        ]),
        "@id": `${canonical}#breadcrumb`,
      },
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: page.title,
        description: page.description,
        inLanguage: "en-IN",
        dateModified: updated,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": SOFTWARE_ID },
        mainEntity: { "@id": SOFTWARE_ID },
        publisher: { "@id": ORG_ID },
      },
      {
        ...faqPageLd(page.faq.items),
        "@id": `${canonical}#faq`,
      },
    ],
  };
}

function pillarPageBody(page) {
  const ths = page.comparison.columns
    .map(
      (c) => `<th style="text-align:left;padding:0.5rem;border:1px solid #e2e8f0">${esc(c)}</th>`,
    )
    .join("");
  const trs = page.comparison.rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell, i) =>
            i === 0
              ? `<th style="text-align:left;padding:0.5rem;border:1px solid #e2e8f0">${esc(cell)}</th>`
              : `<td style="padding:0.5rem;border:1px solid #e2e8f0">${esc(cell)}</td>`,
          )
          .join("")}</tr>`,
    )
    .join("\n      ");
  return seoShell(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${esc(page.h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">${esc(page.answerCapsule)}</p>
  ${
    page.spec
      ? `<h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(page.spec.h2)}</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${page.spec.items.map((item) => `<li><strong>${esc(item.label)}:</strong> ${esc(item.value)}</li>`).join("\n    ")}
  </ul>`
      : ""
  }
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Key capabilities</h2>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${page.highlights.map((h) => `<li><strong>${esc(h.title)}:</strong> ${esc(h.body)}</li>`).join("\n    ")}
  </ul>
  ${
    page.complianceNotes
      ? `<h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(page.complianceNotes.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${esc(page.complianceNotes.intro)}</p>
  <ul style="margin:0.75rem 0 0;padding-left:1.25rem">
    ${page.complianceNotes.items.map((item) => `<li><strong>${esc(item.title)}:</strong> ${esc(item.body)}</li>`).join("\n    ")}
  </ul>`
      : ""
  }
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(page.comparison.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${esc(page.comparison.intro)}</p>
  <table style="margin:1rem 0 0;width:100%;border-collapse:collapse;font-size:0.9rem">
    <thead><tr>${ths}</tr></thead>
    <tbody>
      ${trs}
    </tbody>
  </table>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(page.faq.h2)}</h2>
  ${page.faq.items.map((f) => `<h3 style="margin:1rem 0 0;font-size:1rem">${esc(f.q)}</h3><p style="margin:0.4rem 0 0;color:#3f3f46">${esc(f.a)}</p>`).join("\n  ")}
  <p style="margin:1.25rem 0 0">${page.relatedLinks.map((l) => `<a href="${l.href}">${esc(l.label)}</a>`).join(" · ")}</p>
`);
}

const FEE_REMINDER_TOOL_FAQS = [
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

function feeReminderToolSeo() {
  const pathName = "/tools/fee-reminder-generator";
  const canonical = `${SITE}${pathName}`;
  const title = "Free School Fee Reminder Message Generator";
  const description =
    "Generate polite, firm or final-notice school fee reminder messages for parents on WhatsApp, SMS and Email. Free 1-click copyable templates with due date, amount and late fee.";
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
        { name: "Tools", path: pathName },
        { name: "Fee Reminder Generator", path: pathName },
      ]),
      {
        "@type": "WebApplication",
        "@id": `${canonical}#webapp`,
        name: "Feezo School Fee Reminder Message Generator",
        url: canonical,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        browserRequirements: "Requires JavaScript",
        inLanguage: "en-IN",
        description,
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORG_ID },
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      },
      {
        ...faqPageLd(FEE_REMINDER_TOOL_FAQS),
        "@id": `${canonical}#faq`,
      },
    ],
  };
}

function hubPageSeo(hub, updated, crumbs) {
  const canonical = `${SITE}${hub.path}`;
  return {
    title: hub.title,
    description: hub.description,
    canonical,
    ogTitle: hub.title,
    ogDescription: hub.description,
    ogUrl: canonical,
    jsonLd: [
      { ...breadcrumbLd(crumbs), "@id": `${canonical}#breadcrumb` },
      {
        "@type": "CollectionPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: hub.title,
        description: hub.description,
        inLanguage: "en-IN",
        dateModified: updated,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": SOFTWARE_ID },
        publisher: { "@id": ORG_ID },
      },
      { ...faqPageLd(hub.faq.items), "@id": `${canonical}#faq` },
    ],
  };
}

function hubPageBody(hub, items) {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${esc(hub.h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">${esc(hub.lead)}</p>
  <ul style="margin:1.25rem 0 0;padding-left:1.25rem">
    ${items.map((item) => `<li><a href="${item.path}">${esc(item.h1)}</a> — ${esc(item.lead)}</li>`).join("\n    ")}
  </ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(hub.faq.h2)}</h2>
  ${hub.faq.items.map((f) => `<h3 style="margin:1rem 0 0;font-size:1rem">${esc(f.q)}</h3><p style="margin:0.4rem 0 0;color:#3f3f46">${esc(f.a)}</p>`).join("\n  ")}
`);
}

function comparePageSeo(page) {
  const canonical = `${SITE}${page.path}`;
  return {
    title: page.title,
    description: page.description,
    canonical,
    ogTitle: page.title,
    ogDescription: page.description,
    ogUrl: canonical,
    jsonLd: [
      {
        ...breadcrumbLd([
          { name: "Feezo", path: "/" },
          { name: "Compare", path: "/compare" },
          { name: page.crumb, path: page.path },
        ]),
        "@id": `${canonical}#breadcrumb`,
      },
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: page.title,
        description: page.description,
        inLanguage: "en-IN",
        dateModified: COMPARE.updated,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": SOFTWARE_ID },
        mainEntity: { "@id": SOFTWARE_ID },
        publisher: { "@id": ORG_ID },
      },
      { ...faqPageLd(page.faq.items), "@id": `${canonical}#faq` },
    ],
  };
}

function comparePageBody(page) {
  const ths = page.matrix.columns
    .map(
      (c) => `<th style="text-align:left;padding:0.5rem;border:1px solid #e2e8f0">${esc(c)}</th>`,
    )
    .join("");
  const trs = page.matrix.rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell, i) =>
            i === 0
              ? `<th style="text-align:left;padding:0.5rem;border:1px solid #e2e8f0">${esc(cell)}</th>`
              : `<td style="padding:0.5rem;border:1px solid #e2e8f0">${esc(cell)}</td>`,
          )
          .join("")}</tr>`,
    )
    .join("\n      ");
  return seoShell(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${esc(page.h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46"><strong>Which is better for Indian schools?</strong> ${esc(page.verdict)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(page.matrix.h2)}</h2>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${esc(page.matrix.intro)}</p>
  <table style="margin:1rem 0 0;width:100%;border-collapse:collapse;font-size:0.9rem">
    <thead><tr>${ths}</tr></thead>
    <tbody>
      ${trs}
    </tbody>
  </table>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(page.whenToChoose.h2)}</h2>
  <h3 style="margin:1rem 0 0;font-size:1rem">${esc(page.whenToChoose.chooseThemTitle)}</h3>
  <ul style="margin:0.5rem 0 0;padding-left:1.25rem">${page.whenToChoose.chooseThem.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>
  <h3 style="margin:1rem 0 0;font-size:1rem">${esc(page.whenToChoose.chooseFeezoTitle)}</h3>
  <ul style="margin:0.5rem 0 0;padding-left:1.25rem">${page.whenToChoose.chooseFeezo.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">${esc(page.faq.h2)}</h2>
  ${page.faq.items.map((f) => `<h3 style="margin:1rem 0 0;font-size:1rem">${esc(f.q)}</h3><p style="margin:0.4rem 0 0;color:#3f3f46">${esc(f.a)}</p>`).join("\n  ")}
  <p style="margin:1.25rem 0 0">${page.relatedLinks.map((l) => `<a href="${l.href}">${esc(l.label)}</a>`).join(" · ")}</p>
`);
}

function toolPageSeo({ pathName, title, description, crumb, faqs, appName, updated }) {
  const canonical = `${SITE}${pathName}`;
  return {
    title,
    description,
    canonical,
    ogTitle: title,
    ogDescription: description,
    ogUrl: canonical,
    jsonLd: [
      {
        ...breadcrumbLd([
          { name: "Feezo", path: "/" },
          { name: crumb, path: pathName },
        ]),
        "@id": `${canonical}#breadcrumb`,
      },
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: title,
        description,
        inLanguage: "en-IN",
        dateModified: updated,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": `${canonical}#webapp` },
        publisher: { "@id": ORG_ID },
      },
      {
        "@type": "WebApplication",
        "@id": `${canonical}#webapp`,
        name: appName,
        url: canonical,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        browserRequirements: "Requires JavaScript",
        inLanguage: "en-IN",
        description,
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORG_ID },
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      },
      { ...faqPageLd(faqs), "@id": `${canonical}#faq` },
    ],
  };
}

function toolPageBody({ h1, lead, faqs, links }) {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">${esc(h1)}</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">${esc(lead)}</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Frequently asked questions</h2>
  ${faqs.map((f) => `<h3 style="margin:1rem 0 0;font-size:1rem">${esc(f.q)}</h3><p style="margin:0.4rem 0 0;color:#3f3f46">${esc(f.a)}</p>`).join("\n  ")}
  <p style="margin:1.25rem 0 0">${links.map((l) => `<a href="${l.href}">${esc(l.label)}</a>`).join(" · ")}</p>
`);
}

function feeReminderToolBody() {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem;letter-spacing:-0.02em">School Fee Reminder Message Generator for Parents</h1>
  <p style="margin:1rem 0 0;color:#3f3f46">Create ready-to-send fee due and overdue reminder messages for WhatsApp, SMS and Email in seconds. Choose a polite, firm or final-notice tone, enter your school details and copy — or send staff-triggered WhatsApp follow-ups with UPI pay links in Feezo.</p>
  <h2 style="margin:2rem 0 0;font-size:1.25rem">Frequently asked questions about fee reminder messages</h2>
  ${FEE_REMINDER_TOOL_FAQS.map((f) => `<h3 style="margin:1rem 0 0;font-size:1rem">${esc(f.q)}</h3><p style="margin:0.4rem 0 0;color:#3f3f46">${esc(f.a)}</p>`).join("\n  ")}
  <p style="margin:1.25rem 0 0">
    <a href="/features/school-fee-management">School Fee Collection</a> ·
    <a href="/features/school-accounting">School Accounting</a> ·
    <a href="/solutions/kerala-schools">Kerala Schools</a> ·
    <a href="/blog/fee-reminder-messages-that-get-parents-to-pay">Fee Reminder Playbook</a>
  </p>
`);
}

/** Keep in sync with LEGAL_PAGE_SEO in src/lib/seo/public-pages.ts. */
const LEGAL_PAGES = [
  {
    path: "/privacy",
    crumb: "Privacy Policy",
    title: "Privacy Policy | Feezo School Fee Software",
    description:
      "How Feezo collects, uses, stores and protects school, staff and parent information across the Feezo website, web app and iOS and Android apps.",
  },
  {
    path: "/terms",
    crumb: "Terms of Use",
    title: "Terms of Use | Feezo School Fee Software",
    description:
      "The terms that govern access to and use of Feezo school fee management software by schools, staff, parents and other authorised users.",
  },
  {
    path: "/refund-policy",
    crumb: "Refund Policy",
    title: "Refund Policy | Feezo Plans & Free Trial",
    description:
      "How the Feezo 14-day free trial, monthly and annual subscriptions, cancellations and refunds work for school and academy plans.",
  },
  {
    path: "/payment-policy",
    crumb: "Payment Policy",
    title: "Payment Policy | Feezo Billing & Settlements",
    description:
      "How payments, billing, invoices and settlements work on Feezo, including fee payments collected by schools and subscription billing by MAC ADZ.",
  },
  {
    path: "/data-deletion",
    crumb: "Data Deletion",
    title: "Account & Data Deletion | Feezo",
    description:
      "Request deletion of your Feezo login and associated personal data: what is deleted, what schools must retain, and how to submit a request.",
  },
];

function legalBody(page) {
  return seoShell(`
  <h1 style="margin:0;font-size:2rem">${esc(page.crumb)}</h1>
  <p style="margin:0.75rem 0 0;color:#3f3f46">${esc(page.description)}</p>
  <p style="margin:1.25rem 0 0">
    ${LEGAL_PAGES.filter((p) => p.path !== page.path)
      .map((p) => `<a href="${p.path}">${esc(p.crumb)}</a>`)
      .join(" · ")}
  </p>
`);
}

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
  await writeRoute(base, "/where-we-serve", pages.whereWeServe, whereWeServeBody());
  await writeRoute(
    base,
    "/about",
    trustPageSeo(TRUST_PAGES.about, "AboutPage"),
    trustPageBody(TRUST_PAGES.about),
  );
  await writeRoute(
    base,
    "/editorial-policy",
    trustPageSeo(TRUST_PAGES.editorialPolicy, "WebPage"),
    trustPageBody(TRUST_PAGES.editorialPolicy),
  );
  for (const pillarKey of ["schoolFeeManagement", "schoolAccounting"]) {
    const pillar = PILLAR_PAGES[pillarKey];
    await writeRoute(base, pillar.path, pillarPageSeo(pillar), pillarPageBody(pillar));
  }
  await writeRoute(
    base,
    "/solutions",
    hubPageSeo(SOLUTIONS.hub, SOLUTIONS.updated, [
      { name: "Feezo", path: "/" },
      { name: SOLUTIONS.hub.crumb, path: "/solutions" },
    ]),
    hubPageBody(
      SOLUTIONS.hub,
      Object.values(SOLUTIONS.pages).map((page) => ({
        path: page.path,
        h1: page.h1,
        lead: page.answerCapsule,
      })),
    ),
  );
  for (const page of Object.values(SOLUTIONS.pages)) {
    await writeRoute(base, page.path, pillarPageSeo(page, SOLUTIONS.updated), pillarPageBody(page));
  }
  await writeRoute(
    base,
    "/compare",
    hubPageSeo(COMPARE.hub, COMPARE.updated, [
      { name: "Feezo", path: "/" },
      { name: COMPARE.hub.crumb, path: "/compare" },
    ]),
    hubPageBody(
      COMPARE.hub,
      Object.values(COMPARE.pages).map((page) => ({
        path: page.path,
        h1: page.h1,
        lead: page.verdict,
      })),
    ),
  );
  for (const page of Object.values(COMPARE.pages)) {
    await writeRoute(base, page.path, comparePageSeo(page), comparePageBody(page));
  }
  await writeRoute(
    base,
    "/tools/fee-reminder-generator",
    feeReminderToolSeo(),
    feeReminderToolBody(),
  );
  await writeRoute(
    base,
    "/tools/late-fee-calculator",
    toolPageSeo({
      pathName: "/tools/late-fee-calculator",
      title: "School Late-Fee and Installment Fine Calculator (India) | Feezo",
      description:
        "Free school late-fee calculator for Indian offices. Compute per-day, per-week or slab fines across term installments, then copy or WhatsApp the breakdown.",
      crumb: "Late-fee calculator",
      appName: "Feezo School Late-Fee and Installment Fine Calculator",
      updated: "2026-12-12",
      faqs: [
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
          a: "Feezo tracks overdue status from due dates and lets the office record fee adjustments on the student balance. It does not apply a per-day or slab late-fee engine automatically. Use the late-fee calculator for slab or per-day fines, then record the adjustment and send a staff-triggered follow-up from Feezo.",
        },
      ],
    }),
    toolPageBody({
      h1: "School Late-Fee and Installment Fine Calculator for India",
      lead: "Enter each installment, due date and payment date. Choose a per-day, per-week or slab fine. Copy the breakdown for the parent or the office register, then record the adjustment and send a staff-triggered follow-up from Feezo.",
      faqs: [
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
          a: "Feezo tracks overdue status from due dates and lets the office record fee adjustments on the student balance. It does not apply a per-day or slab late-fee engine automatically. Use the late-fee calculator for slab or per-day fines, then record the adjustment and send a staff-triggered follow-up from Feezo.",
        },
      ],
      links: [
        { href: "/tools/fee-reminder-generator", label: "Fee reminder generator" },
        { href: "/tools/fee-collection-rate-calculator", label: "Collection-rate calculator" },
        { href: "/features/school-fee-management", label: "School fee collection" },
      ],
    }),
  );
  await writeRoute(
    base,
    "/tools/fee-collection-rate-calculator",
    toolPageSeo({
      pathName: "/tools/fee-collection-rate-calculator",
      title: "School Fee Collection Rate, DSO and Cash-Flow Calculator | Feezo",
      description:
        "Free school fee collection efficiency calculator. Compute collection rate, days sales outstanding and working capital trapped in overdue fees, then copy or print the summary.",
      crumb: "Collection-rate calculator",
      appName: "Feezo School Fee Collection Rate and Cash-Flow Calculator",
      updated: "2026-12-12",
      faqs: [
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
      ],
    }),
    toolPageBody({
      h1: "School Fee Collection Efficiency and Cash-Flow Leak Calculator",
      lead: "Enter billed fees, collected fees and overdue balances. See collection rate, DSO and the cash sitting in unpaid fees — then use Feezo to close the leak.",
      faqs: [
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
      ],
      links: [
        {
          href: "/blog/school-fee-collection-stop-chasing-payments",
          label: "Stop chasing school fee payments",
        },
        { href: "/tools/late-fee-calculator", label: "Late-fee calculator" },
        { href: "/features/school-fee-management", label: "School fee collection" },
      ],
    }),
  );
  for (const location of LOCATION_COUNTRIES) {
    await writeRoute(base, location.path, locationPageSeo(location), locationCountryBody(location));
  }
  for (const legal of LEGAL_PAGES) {
    await writeRoute(
      base,
      legal.path,
      pageSeo(legal.path, legal.title, legal.description, legal.crumb),
      legalBody(legal),
    );
  }

  const notFound = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Page not found · Feezo</title>
    <meta name="robots" content="noindex, nofollow" />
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
    "Prerendered public pages: /, /why-feezo, /who-is-feezo-for, /product, /features, /setup, /pricing, /blog, /contact, /support, /download, /where-we-serve, /about, /editorial-policy, location pages, legal pages, not-found.html",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
