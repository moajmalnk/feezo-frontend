/** Indexable marketing page copy for feezo.app — English only. */

import type { ContentSection } from "./content-blocks";
import DOWNLOAD_CONTENT from "./download-page-content.json";
import CONTACT_JSON from "./contact-page-content.json";
import WHO_JSON from "./who-is-for-page-content.json";
import PRICING_JSON from "./pricing-page-content.json";

export const MARKETING_NAV = [
  { path: "/why-feezo", label: "Why Feezo", hint: "Stop chasing paper registers" },
  { path: "/who-is-feezo-for", label: "Who It's For", hint: "Academies, coaching & schools" },
  { path: "/product", label: "Product", hint: "Dashboard, students & fees" },
  { path: "/features", label: "Features", hint: "Everything in one workspace" },
  { path: "/setup", label: "Setup", hint: "Live in minutes, not weeks" },
  { path: "/pricing", label: "Pricing", hint: "14-day free trial included" },
  { path: "/blog", label: "Blog", hint: "Fee collection guides & insights" },
  { path: "/download", label: "Download App", hint: "Feezo for iPhone and Android" },
] as const;

export type MarketingNavPath = (typeof MARKETING_NAV)[number]["path"];

/** Old homepage hash → new page (for bookmarks and shared links). */
export const LEGACY_HASH_REDIRECTS: Record<string, MarketingNavPath> = {
  problems: "/why-feezo",
  product: "/product",
  features: "/features",
  setup: "/setup",
  pricing: "/pricing",
  who: "/who-is-feezo-for",
};

export const HOME_PAGE = {
  title: "Feezo — School Fee Management & Accounting Software for India",
  description:
    "Feezo is school fee management software and a mini ERP for schools in Kerala, India and the Gulf. Collect fees, issue online receipts, send parent reminders and run school accounts in one place. Start a free 14-day trial.",
  eyebrow: "School fee software · Kerala & India",
  h1: "Feezo — School Fee Management & Accounting Software for India",
  tagline: "Collect fees. Issue receipts. Run school accounts — without an accountant.",
  intro:
    "Feezo is school fee management software and a mini ERP for schools, tuition centres and academies. Collect fees, issue online fee receipts, send parent follow-ups and track dues and cash position in one workspace — built for school offices in Kerala, across India and for Indian communities in the Gulf.",
  primaryCta: "Start free 14-day trial",
  secondaryCta: "Book a demo",
  tertiaryCta: "Download the app",
  heroImageAlt:
    "Feezo school fee management dashboard showing fee income, expenses and cash position",
  sections: {
    whyFeezo: {
      id: "why-feezo",
      h2: "Fee Collection Problems Schools Face Every Month",
      body: "Late payments, handwritten receipts and scattered Excel registers make fee collection a monthly struggle. Staff chase parents one by one, and accounts are matched by hand at month end. Feezo replaces this routine with one fee management system for fees, online receipts and follow-ups, so nothing slips through.",
      linkLabel: "See why schools choose Feezo",
      href: "/why-feezo",
    },
    whoItsFor: {
      id: "who-its-for",
      h2: "Fee Management Software for Academies, Coaching & Schools",
      body: "Tuition centres, coaching institutes, language academies, madrasas, arts and sports academies, pre-schools, schools and colleges in Kerala, India and the Gulf use Feezo to collect fees, send reminders and issue online receipts — without depending on an accountant.",
      linkLabel: "See who Feezo is for",
      href: "/who-is-feezo-for",
    },
    product: {
      id: "product-overview",
      h2: "See How the Feezo School Workspace Fits Your Office",
      body: "The product overview shows the school workspace itself: fee collection, online receipts, reports and day-to-day school accounts in one simple system, so your office does not depend on separate registers, spreadsheets and accounting software. Management sees income, expenses and cash position on one dashboard.",
      linkLabel: "Open the Feezo product overview",
      href: "/product",
    },
    features: {
      id: "features-overview",
      h2: "What School Offices Use Day to Day",
      items: [
        {
          h3: "Online Fee Receipts",
          body: "Issue a digital fee receipt as soon as a payment is recorded and find it in seconds.",
        },
        {
          h3: "Fee Reminder Messages for Students and Parents",
          body: "Send fee due and reminder follow-ups without calling each parent.",
        },
        {
          h3: "Fee Due Tracking",
          body: "See who has paid and who has pending fees at a glance.",
        },
        {
          h3: "Reports and School Accounts",
          body: "Track income, expenses and cash position on one school accounts dashboard.",
        },
      ],
      linkLabel: "See all features",
      href: "/features",
    },
    setup: {
      id: "setup-overview",
      h2: "Set Up School Fee Management in Minutes",
      body: "Create your school account, add your students, set up your fee structure and start collecting. Most schools can finish setup in a single sitting, and you do not need accounting knowledge to begin. Not sure where to start? Book a demo with our Malappuram, Kerala team.",
      linkLabel: "See the four setup steps",
      href: "/setup",
    },
    pricing: {
      id: "pricing-overview",
      h2: "Try Feezo First, Then Choose a Plan",
      body: "Use the trial with your own school data, then pick the monthly or annual plan that fits your school or academy. Plan details and INR list prices live on the pricing page.",
      linkLabel: "Open Feezo pricing",
      href: "/pricing",
    },
    faq: {
      id: "faq",
      h2: "Frequently Asked Questions About School Fee Management Software",
      items: [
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
      ],
    },
    // Crawlable homepage copy for prerendered #seo-content. Not rendered in the painted UI.
    crawl: {
      collection: {
        h2: "School Fee Collection Software: Receipts, Reminders and Dues",
        body: "Feezo is school fee collection software for offices that still chase late fees, write receipts by hand and match Excel registers at month end. Record a payment, issue an online fee receipt, send parent reminder messages and see pending dues without waiting for an accountant. School accounts stay on one dashboard: income, expenses and cash position for the school, tuition centre or academy.",
      },
      audiences: {
        h2: "Fee Management for Schools, Tuition Centres, Academies and Madrasas",
        body: "Schools, pre-schools, tuition centres, coaching institutes, language academies, madrasas, arts academies, sports academies and colleges use Feezo to collect monthly, term or course fees. The same fee management software covers CBSE, ICSE and Kerala state board schools, plus institutes serving Malayali and Indian families.",
        links: [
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
        ],
      },
      locations: {
        h2: "School Fee Software in Kerala, India and the Gulf",
        body: "Feezo is operated by MAC ADZ in Malappuram, Kerala. School offices in Kerala and across India use it for fee collection and school accounts. Institutes serving Indian communities in the UAE, Saudi Arabia, Qatar, Oman, Kuwait and Bahrain use the same workspace, with country pages for local fee collection.",
        links: [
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
        ],
      },
      compare: {
        h2: "Feezo Compared with Excel, Tally and Traditional School ERP",
        body: "Many school offices still run fee collection in spreadsheets, a general accounting package, or a large school ERP that the office does not use every day. Feezo is a mini ERP focused on fees and school accounts, so receipts, reminders, dues and cash position stay in one place.",
        links: [
          { href: "/compare", label: "Compare Feezo" },
          { href: "/compare/feezo-vs-excel", label: "Feezo vs Excel" },
          { href: "/compare/feezo-vs-tally", label: "Feezo vs Tally" },
          { href: "/compare/feezo-vs-traditional-erp", label: "Feezo vs traditional school ERP" },
        ],
      },
    },
  },
} as const;

export const WHY_FEEZO_PAGE = {
  title: "Why Schools Choose Feezo | Fee Collection Software & School Accounts",
  description:
    "See why schools in Kerala and India choose Feezo fee collection software to replace paper receipts, Excel registers and manual parent follow-ups with one system for fees and school accounts.",
  h1: "Why Schools Choose Feezo for Fee Collection and Accounts",
  intro:
    "Collecting fees should not take over your school office. Feezo gives schools one fee management system for fee collection, online receipts, parent follow-ups and school accounts, so staff spend less time on paperwork and management always knows where the money stands.",
  /** 40–60 word answer capsule for AI Overviews / speakable intro. */
  answerCapsule:
    "Schools choose Feezo to replace paper receipts, Excel registers and one-by-one parent calls with one fee collection system. Online receipts, staff-triggered WhatsApp follow-ups, dues tracking and school accounts sit together so the office knows who paid and management always sees cash position.",
  monthlyProblem: {
    h2: "Why Do School Offices Struggle With Monthly Fee Collection?",
    capsule:
      "Late payments, handwritten receipts and scattered Excel or WhatsApp records make it hard to say who paid. Staff chase parents one by one, and month-end accounts are matched by hand — often with an accountant just to keep the books straight.",
    body: "Every month, school offices repeat the same work. Parents pay late or forget the due date. Receipts are written by hand and sometimes lost. Payment records sit in registers, spreadsheets and phone messages, so nobody can say quickly which student has paid and which has not. Following up means calling parents one by one, and month-end accounts have to be matched by hand. Many schools also pay an accountant just to keep these records straight.",
  },
  howFeezoFixes: {
    h2: "How Does Feezo Fix Fee Collection and School Accounts?",
    capsule:
      "Feezo issues online receipts instantly, lets staff send WhatsApp follow-ups with pay links, shows pending dues at a glance, and puts income, expenses and cash position on one dashboard — without a second Excel file.",
    items: [
      "Online fee receipts are issued instantly and saved against each student.",
      "Reminder messages go to parents for pending fees.",
      "Pending fees are visible at a glance.",
      "Income, expenses and cash position sit on one dashboard.",
    ],
  },
  whoFor: {
    h2: "Who Is Feezo For?",
    capsule:
      "Feezo fits school owners and principals who need clear numbers, office staff who want less manual work, and academies in Kerala, India and the Gulf that collect fees every month and need reliable records.",
    body: "School owners and principals who want clear numbers. Office staff who want less manual work. Academies and institutes in Kerala, India and the Gulf that collect fees every month and need reliable records.",
    linkLabel: "See every academy type Feezo supports",
    href: "/who-is-feezo-for",
  },
  operatedFrom: {
    h2: "Where Is Feezo Operated From?",
    capsule:
      "Feezo is operated by MAC ADZ in Malappuram, Kerala. The team helps schools and academies start fee collection software that matches how Indian school offices actually work.",
    body: "Feezo is operated by MAC ADZ in Malappuram, Kerala. Our team helps schools and academies get started with fee collection software that fits how Indian school offices actually work.",
  },
  faq: {
    h2: "Why Feezo — FAQ",
    items: [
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
    ],
  },
} as const;

export type WhoItsForPageContent = {
  updated: string;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  intro: string;
  sections: ContentSection[];
  faq: { h2: string; items: { q: string; a: string }[] };
  finalCta: { h2: string; body: string };
};

const WHO_ITS_FOR: WhoItsForPageContent = WHO_JSON as unknown as WhoItsForPageContent;

/** Content lives in who-is-for-page-content.json (shared with scripts/prerender-public-pages.mjs). */
export const WHO_ITS_FOR_PAGE = WHO_ITS_FOR;

export const PRODUCT_PAGE = {
  title: "School ERP for Fees & Accounts | Feezo Product Overview",
  description:
    "See inside Feezo school ERP: fee collection software, online fee receipts, parent reminders, dues tracking, reports and school accounts in one system for India schools and academies.",
  h1: "School ERP for Fees, Online Receipts and Accounts",
  intro:
    "Feezo is a mini ERP for schools focused on fee collection and school accounts. It brings online receipts, parent reminders, reports and day-to-day finance into one simple system, so your office does not depend on separate registers, spreadsheets and accounting software.",
  answerCapsule:
    "Feezo is a school ERP for fee collection and accounts: record payments, issue online receipts, send parent follow-ups, track dues, and see income, expenses and cash position in one workspace — without separate registers, spreadsheets and accounting tools.",
  whatYouCanDo: {
    h2: "What You Can Do With Feezo",
    items: [
      "Record student fees and payments",
      "Issue online receipts",
      "Send fee follow-ups to parents",
      "Track pending fees",
      "See income, expenses and cash position",
    ],
  },
  oneSystem: {
    h2: "One System for Management and Office Staff",
    body: "Management sees income, expenses and cash position on one dashboard. Office staff record payments and issue receipts in a few steps, without keeping separate registers.",
  },
  webAndMobile: {
    h2: "Web and Mobile App",
    body: "Use Feezo on the web and download the app from the App Store or Google Play. Check fee dues, view receipts and stay updated from your phone.",
  },
  madeFor: {
    h2: "Made for Schools and Academies",
    body: "Feezo suits schools and academies that collect fees every month. Start with a 14-day free trial or book a demo.",
  },
  faq: {
    h2: "Product questions",
    items: [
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
    ],
  },
} as const;

export const FEATURES_PAGE = {
  title: "School Fee Software Features | Online Receipts, Reminders & Reports",
  description:
    "Explore Feezo school fee software features: online fee receipts, staff-triggered WhatsApp follow-ups, dues tracking, income and expense reports and school accounts — all in one workspace.",
  h1: "School Fee Software Features: Receipts, Reminders & Accounts",
  answerCapsule:
    "Feezo school fee software covers online receipts, staff-triggered WhatsApp follow-ups with pay links, dues tracking, and income–expense reports with school accounts — so the office and management work from one clear feature set.",
  features: [
    {
      h2: "Online Fee Receipts",
      body: "Issue a digital receipt as soon as a payment is recorded. Receipts are saved against each student, so you can find, reprint or share them in seconds. Parents get clear proof of payment and the office keeps a clean record.",
    },
    {
      h2: "Fee Reminder Messages",
      body: "Staff send 1-click and bulk WhatsApp follow-ups to parents for pending fees, pre-filled with exact dues and Cashfree pay links. This is not an unattended scheduled reminder service.",
    },
    {
      h2: "Fee Due Tracking",
      body: "See who has paid and who has pending fees at a glance. Spot late payers early and follow up before dues pile up at the month end.",
    },
    {
      h2: "Reports and School Accounts",
      body: "Track income, expenses and cash position on one dashboard. Management can check the numbers at any time, without waiting for month-end accounts.",
    },
  ],
  faq: {
    h2: "Feature questions",
    items: [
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
    ],
  },
} as const;

export const SETUP_PAGE = {
  title: "Set Up School Fee Management in Minutes | Feezo Setup Guide",
  description:
    "Set up Feezo school fee management in four steps: create your school account, add students, configure fee structures and start collecting. Free 14-day trial, no card required.",
  h1: "Set Up School Fee Management Software in Minutes",
  steps: {
    h2: "Four Steps to Start",
    items: [
      {
        title: "Create your school account",
        body: "Sign up and start the 14-day free trial.",
      },
      {
        title: "Add your classes and students",
        body: "Enter the details of the students whose fees you collect.",
      },
      {
        title: "Set up your fee structure",
        body: "Add fee types and due dates for each class.",
      },
      {
        title: "Start collecting",
        body: "Record payments, issue receipts and send reminders to parents.",
      },
    ],
  },
  keepReady: {
    h2: "What to Keep Ready",
    body: "A student list, class details and your fee structure for the year.",
  },
  needHelp: {
    h2: "Need Help Getting Started?",
    body: "Book a demo and our team in Malappuram will walk you through the setup step by step.",
  },
} as const;

const PRICING = PRICING_JSON as unknown as {
  updated: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  choosePlan: { h2: string };
  costSections: ContentSection[];
  sections: ContentSection[];
  questions: { h2: string; items: { q: string; a: string }[] };
  cta: { h2: string; body: string };
};

/** Content lives in pricing-page-content.json (shared with scripts/prerender-public-pages.mjs). */
export const PRICING_PAGE = PRICING;

const CONTACT = CONTACT_JSON as unknown as {
  updated: string;
  title: string;
  description: string;
  h1: string;
  bookDemo: { h2: string; body: string };
  sections: ContentSection[];
  details: { h2: string };
  form: { h2: string };
  faq: { h2: string; items: { q: string; a: string }[] };
};

/** Content lives in contact-page-content.json (shared with scripts/prerender-public-pages.mjs). */
export const CONTACT_PAGE_SEO = CONTACT;

export const SUPPORT_PAGE_SEO = {
  title: "Feezo Support | School Fee Software Help, Login & Billing",
  description:
    "Get help with Feezo school fee software: login, billing, receipts and school accounts. Email support@feezo.app, WhatsApp, or call the Malappuram, Kerala support team.",
  h1: "Feezo Support for School Fee Software",
  intro:
    "Need help with your school workspace, login, billing, or day-to-day Feezo fee management? Reach the Malappuram support team directly — we reply within one business day.",
  channels: {
    h2: "Ways to reach support",
  },
  topics: {
    h2: "Common help topics",
    body: "Quick links for the requests we handle most often.",
  },
  faq: {
    h2: "Support FAQ",
    items: [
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
    ],
  },
} as const;

/** Download page meta; body copy lives in download-page-content.json. */
export const DOWNLOAD_PAGE = {
  title: DOWNLOAD_CONTENT.title,
  description: DOWNLOAD_CONTENT.description,
  h1: DOWNLOAD_CONTENT.h1,
  intro: DOWNLOAD_CONTENT.intro,
};

export const SIGNUP_PAGE_SEO = {
  title: "Start Free Trial | School Fee Management Software | Feezo",
  description:
    "Create your school account and start a free 14-day trial of Feezo school fee management software. Collect fees, issue online receipts and manage school accounts — no card required.",
  h1: "Start Your 14-Day Free Trial of Feezo",
  reassurance:
    "No card required. Set up your school and try Feezo fee management software with your own data for 14 days.",
} as const;
