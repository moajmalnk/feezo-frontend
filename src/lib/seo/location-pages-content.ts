/** Location hub + country SEO pages for feezo.app — English only. */

import type { ContentSection } from "./content-blocks";
import GULF_JSON from "./gulf-pages-content.json";

export type LocationBlogLink = {
  slug: string;
  title: string;
};

export type LocationFaqItem = {
  q: string;
  a: string;
};

export type LocationFeatureItem = {
  title: string;
  body: string;
};

export type LocationAudienceItem = {
  title: string;
  body: string;
};

export type LocationCountryKey =
  | "kerala"
  | "uae"
  | "saudiArabia"
  | "qatar"
  | "kuwait"
  | "oman"
  | "bahrain";

export type LocationCountryPage = {
  key: LocationCountryKey;
  path: string;
  currency: string;
  /** Country-specific payment methods, supplied as page copy. */
  paymentMethods?: string;
  /** Country-specific school term dates, supplied as page copy. */
  termDates?: string;
  /** ISO 3166-1 alpha-2 (IN for Kerala / India). */
  countryCode: string;
  /** Open Graph locale, e.g. en_IN / en_AE. */
  ogLocale: string;
  countryName: string;
  crumbName: string;
  primaryKeyword: string;
  title: string;
  description: string;
  h1: string;
  eyebrow: string;
  intro: string;
  /**
   * Answer-first prose sections (Gulf pages). When present they replace
   * problems / helps / audience / insight / setup in the renderers.
   */
  sections?: ContentSection[];
  problems?: {
    h2: string;
    intro?: string;
    items: readonly string[];
  };
  helps?: {
    h2: string;
    items: readonly LocationFeatureItem[];
    featuresLinkLabel: string;
    featuresHref: "/features" | "/product";
  };
  audience?: {
    h2: string;
    intro?: string;
    items: readonly LocationAudienceItem[];
    whoLinkLabel: string;
  };
  insight?: {
    h2: string;
    body: string;
  };
  setup?: {
    h2: string;
    body: string;
  };
  faq: {
    h2: string;
    items: readonly LocationFaqItem[];
  };
  finalCta: {
    h2: string;
    body: string;
  };
  blogLinks: readonly LocationBlogLink[];
  relatedLinks: readonly {
    to:
      | "/product"
      | "/features"
      | "/pricing"
      | "/setup"
      | "/why-feezo"
      | "/who-is-feezo-for"
      | "/contact"
      | "/where-we-serve"
      | "/solutions/kerala-schools";
    label: string;
  }[];
};

export const LOCATION_COUNTRY_ORDER: readonly LocationCountryKey[] = [
  "kerala",
  "uae",
  "saudiArabia",
  "qatar",
  "kuwait",
  "oman",
  "bahrain",
] as const;

export const WHERE_WE_SERVE_PAGE = {
  path: "/where-we-serve",
  title: "School Fee Software in Kerala and the Gulf | Where We Serve",
  description:
    "See where Feezo serves: school fee management software for schools, tuition centres and academies in India and the Gulf. Start a free 14-day trial.",
  h1: "Where We Serve: Fee Management Software for India and the Gulf",
  eyebrow: "Locations",
  intro:
    "Feezo is school fee management software for schools, tuition centres and academies that want to stop chasing payments and start working from one clear fee record. Collect fees in your local currency, send digital receipts, track dues by class or batch and see your cash position at any time. See where we serve below, or start a free 14-day trial and set up in a day.",
  locations: {
    h2: "Where we serve",
    items: [
      {
        key: "kerala" as const,
        label: "Kerala, India (INR)",
        summary:
          "Fee management for CBSE, ICSE and state syllabus schools, tuition centres and entrance academies.",
        linkLabel: "School fee management software in Kerala",
      },
      {
        key: "uae" as const,
        label: "United Arab Emirates (AED)",
        summary:
          "Instalments, mid-year admissions and varied fee plans for Indian curriculum and international schools and academies.",
        linkLabel: "School fee management software in the UAE",
      },
      {
        key: "saudiArabia" as const,
        label: "Saudi Arabia (SAR)",
        summary: "Clear records, digital receipts and fast reports for schools and academies.",
        linkLabel: "School fee management software in Saudi Arabia",
      },
      {
        key: "qatar" as const,
        label: "Qatar (USD)",
        summary: "A light, simple system for small and growing schools and academies.",
        linkLabel: "School fee management software in Qatar",
      },
      {
        key: "kuwait" as const,
        label: "Kuwait (USD)",
        summary:
          "Accurate, easy-to-audit records for term-wise fees and families with several children.",
        linkLabel: "School fee management software in Kuwait",
      },
      {
        key: "oman" as const,
        label: "Oman (OMR)",
        summary: "Fee administration that a small office team can run on its own.",
        linkLabel: "School fee management software in Oman",
      },
      {
        key: "bahrain" as const,
        label: "Bahrain (USD)",
        summary: "Dependable records and quick reports for compact schools and academies.",
        linkLabel: "School fee management software in Bahrain",
      },
    ],
  },
  essentials: {
    h2: "What every Feezo institution gets",
    intro:
      "Wherever you are, fee collection has the same core needs. Feezo covers them in one place:",
    items: [
      {
        title: "Fee structures",
        body: "Set fees by class, grade, batch or course, with adjustments for individual students.",
      },
      {
        title: "Fee collection",
        body: "Record each payment in your local currency, however parents choose to pay.",
      },
      {
        title: "Digital receipts",
        body: "Give every parent a clean receipt and keep a complete trail for your own records.",
      },
      {
        title: "Dues tracking",
        body: "See pending fees by student, class or batch without opening a spreadsheet.",
      },
      {
        title: "Reminders",
        body: "Follow up on overdue fees in a polite, consistent way.",
      },
      {
        title: "Reports",
        body: "Pull collection and outstanding reports for management in minutes.",
      },
      {
        title: "Expenses and cash position",
        body: "Track what goes out as well as what comes in.",
      },
    ] as const,
    featuresLinkLabel: "See the full list on the Features page",
  },
  differences: {
    h2: "How fee collection differs from country to country",
    body: "The problems are similar everywhere: handwritten receipts, scattered spreadsheets, late follow-ups and slow reports. The way fees are paid is not.",
    detail:
      "In Kerala, tuition centres often collect small monthly payments across many batches, while schools collect by term. In the UAE and other Gulf countries, families join mid-year and move between institutions, and instalment plans can differ from one family to the next. Many Gulf schools and academies serve Indian and other expatriate communities, and some run on small office teams where one person handles admissions, receipts and follow-ups together.",
    closing:
      "Feezo is built to handle these differences. You set up your own fee structure, record payments in your country’s currency and look at the same clear figures, whichever country you run in.",
  },
  builtFor: {
    h2: "Built for schools, tuition centres and academies",
    items: [
      {
        title: "Schools",
        body: "Term-wise fee records, instalment tracking and parent receipts.",
      },
      {
        title: "Tuition centres",
        body: "Monthly fees across many batches, with dues visible at a glance.",
      },
      {
        title: "Coaching and entrance academies",
        body: "Course fees, instalments and seasonal intakes.",
      },
      {
        title: "Multi-branch institutions",
        body: "Collection across branches, viewed together.",
      },
    ] as const,
    whoLinkLabel: "Not sure which fits you? See who Feezo is for.",
  },
  setup: {
    h2: "Set up in a day",
    body: "Add your classes or batches, enter your fee structure, add your students and start recording payments. You don’t need to stop collecting fees to switch. The Setup page walks you through each step, and the Pricing page lists plans after your trial.",
  },
  faq: {
    h2: "Fee management software FAQs for India and the Gulf",
    items: [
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
    ] as const,
  },
  finalCta: {
    h2: "Find your country and get started",
    body: "Pick your country above to see how Feezo fits your institution, or start your free 14-day trial and contact the Feezo team on WhatsApp or call for a quick demo.",
  },
  blogLinks: [
    {
      slug: "school-fee-collection-stop-chasing-payments",
      title: "How schools can stop chasing fee payments every month",
    },
    {
      slug: "replace-excel-for-school-fee-collection",
      title: "How schools can replace Excel for fee collection",
    },
    {
      slug: "multi-branch-fee-collection-academies",
      title: "Multi-branch fee collection for growing academies",
    },
  ] as const,
  relatedLinks: [
    { to: "/product" as const, label: "Product" },
    { to: "/features" as const, label: "Features" },
    { to: "/pricing" as const, label: "Pricing" },
    { to: "/setup" as const, label: "Setup" },
    { to: "/who-is-feezo-for" as const, label: "Who Feezo is for" },
    { to: "/contact" as const, label: "Contact" },
  ],
} as const;

const BASE_LOCATION_PAGES: Record<LocationCountryKey, LocationCountryPage> = {
  kerala: {
    key: "kerala",
    path: "/school-fee-management-software-kerala",
    currency: "INR",
    countryCode: "IN",
    ogLocale: "en_IN",
    countryName: "Kerala",
    crumbName: "Kerala",
    primaryKeyword: "school fee management software kerala",
    title: "School Fee Management Software in Kerala | Feezo",
    description:
      "Kerala location page for Feezo: collect school and academy fees in INR, issue receipts, track dues, and get Malayalam and English support from Malappuram. Free 14-day trial.",
    h1: "Feezo School Fee Software for Kerala Offices",
    eyebrow: "Kerala · INR",
    intro:
      "This is the Kerala geo page for Feezo: INR fee collection, digital receipts, dues tracking and cash position, with Malayalam and English support from Malappuram. For the board-and-solution hub covering CBSE, ICSE, State schools, tuition and coaching workflows, open the Kerala schools solutions page. Start a free 14-day trial.",
    problems: {
      h2: "Fee collection problems Kerala institutions face",
      intro:
        "Whether you run a CBSE school in Kozhikode, a tuition centre in Malappuram or an entrance coaching academy in Ernakulam, fee collection looks surprisingly similar. Fees come in monthly, term-wise or in instalments. Parents pay in cash, by bank transfer or through UPI. Receipts are written by hand, and the accounts live in a register, a spreadsheet or someone’s memory.",
      items: [
        "Office staff spend hours chasing parents for dues instead of running the institution.",
        "Handwritten receipts get lost, duplicated or disputed.",
        "Nobody can say quickly how much was collected this month and how much is pending.",
        "Reports for the management or trustees take days to prepare.",
        "When a staff member leaves, the knowledge of who owes what leaves with them.",
      ],
    },
    helps: {
      h2: "How Feezo’s fee management software simplifies collection",
      items: [
        {
          title: "Fee collection",
          body: "Set up fee structures for each class, batch or course and record payments as they come in.",
        },
        {
          title: "Digital receipts",
          body: "Generate a clean receipt for every payment, with no handwriting and no missing copies.",
        },
        {
          title: "Dues tracking",
          body: "See pending fees by student, class or batch without opening a spreadsheet.",
        },
        {
          title: "Reminders",
          body: "Follow up on pending dues with clear, polite reminders, so collection doesn’t depend on one person’s memory.",
        },
        {
          title: "Reports",
          body: "Get collection and dues reports whenever management asks, in minutes rather than days.",
        },
        {
          title: "Expenses and cash position",
          body: "Track what goes out as well as what comes in, so you see the real position of the institution.",
        },
      ],
      featuresLinkLabel: "To see everything in detail, visit the Features and Product pages.",
      featuresHref: "/features",
    },
    audience: {
      h2: "Who Feezo is for in Kerala",
      intro:
        "Feezo works in INR and fits the way fees are actually paid in Kerala: monthly fees for tuition centres, term fees for schools and course-wise fees for academies. Record payments whichever way parents choose to pay, and keep one receipt trail for all of them. Many Kerala institutions also have parents who work in the Gulf. When a parent pays from abroad on behalf of a child here, the office still needs the same clear record. Feezo gives you one place to log it, so nothing gets lost between WhatsApp messages and bank statements.",
      items: [
        {
          title: "Schools",
          body: "CBSE, ICSE and state syllabus schools that want accurate term-wise fee records.",
        },
        {
          title: "Tuition centres",
          body: "Centres with monthly fees, many batches and a steady flow of small payments.",
        },
        {
          title: "Coaching and entrance academies",
          body: "Institutions with course fees, instalments and seasonal intakes.",
        },
        {
          title: "Multi-branch institutions",
          body: "Groups that need every branch’s collection in one view.",
        },
      ],
      whoLinkLabel: "Not sure which fits you? See who Feezo is for.",
    },
    insight: {
      h2: "Built for how Kerala institutions collect fees",
      body: "Feezo keeps the whole fee cycle in one place, so your office team works from one clear record — from monthly tuition batches to term-wise school fees and course instalments.",
    },
    setup: {
      h2: "Set up in one day, without disruption",
      body: "You don’t need to stop collecting fees to move to Feezo. Add your classes or batches, enter your fee structure, import or add your students, and start recording payments. Most institutions can be running within a day. The Setup page walks you through each step.",
    },
    faq: {
      h2: "Fee management software FAQs for Kerala",
      items: [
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
    finalCta: {
      h2: "Start managing fees the simple way",
      body: "Move from registers and spreadsheets to one clear fee record. Start your free 14-day trial or contact the Feezo team on WhatsApp or call to see a quick demo.",
    },
    blogLinks: [
      {
        slug: "excel-school-fee-management-software-in-kerala",
        title: "Excel school fee management software in Kerala",
      },
      {
        slug: "best-school-fee-management-software-in-india",
        title: "How to choose school fee management software in India",
      },
      {
        slug: "fee-management-software-for-tuition-centres",
        title: "Fee management software for tuition centres",
      },
      {
        slug: "online-fee-receipts-vs-handwritten",
        title: "Online fee receipts vs handwritten receipts",
      },
    ],
    relatedLinks: [
      { to: "/solutions/kerala-schools", label: "Kerala CBSE, ICSE and State school solutions" },
      { to: "/product", label: "Product" },
      { to: "/features", label: "Features" },
      { to: "/pricing", label: "Pricing" },
      { to: "/setup", label: "Setup" },
      { to: "/who-is-feezo-for", label: "Who Feezo is for" },
      { to: "/where-we-serve", label: "Where we serve" },
      { to: "/contact", label: "Contact" },
    ],
  },
  uae: {
    key: "uae",
    path: "/school-fee-management-software-uae",
    currency: "AED",
    countryCode: "AE",
    ogLocale: "en_AE",
    countryName: "the UAE",
    crumbName: "UAE",
    primaryKeyword: "school fee management software uae",
    title: "School Fee Management Software in UAE | Feezo",
    description:
      "School fee management software for UAE schools, tuition centres and academies. Collect fees in AED, send digital receipts, track dues. Free 14-day trial.",
    h1: "School Fee Management Software in the UAE",
    eyebrow: "United Arab Emirates · AED",
    intro:
      "Feezo is school fee management software for the UAE, built for schools, tuition centres and academies that want to collect fees in AED without chasing parents or maintaining spreadsheets. Record payments, issue digital receipts, track dues by class and see your cash position in one place. Try it free for 14 days.",
    problems: {
      h2: "Why fee collection is hard for UAE schools and academies",
      intro:
        "UAE institutions serve a mobile, international parent community. Families join mid-year, move between emirates, change jobs and sometimes leave the country altogether. Fees are often paid in terms or instalments, and each family may follow a different payment arrangement.",
      items: [
        "Instalment plans differ from family to family and are easy to lose track of.",
        "Parents expect a proper receipt every time they pay.",
        "Follow-ups for pending fees are time-consuming and can feel awkward for the staff.",
        "Management wants quick, accurate collection reports, not a week of reconciling.",
        "Indian curriculum schools, other international schools and small academies all work to different calendars.",
      ],
    },
    helps: {
      h2: "How Feezo’s fee management software helps UAE institutions",
      items: [
        {
          title: "Fee structures that match your institution",
          body: "Set up fees per class, grade, batch or course and adjust for each student where needed.",
        },
        {
          title: "Collection in AED",
          body: "Record every payment in dirhams and keep one clear record across all fee heads.",
        },
        {
          title: "Digital receipts",
          body: "Give parents a clear receipt for every payment, with a proper trail for your own audits.",
        },
        {
          title: "Dues tracking",
          body: "See exactly which students have pending fees, how much and for how long.",
        },
        {
          title: "Reminders",
          body: "Follow up on overdue fees in a polite, consistent way instead of relying on manual calls.",
        },
        {
          title: "Reports",
          body: "Pull collection and outstanding reports whenever management or the school owner needs them.",
        },
        {
          title: "Expenses and cash position",
          body: "Record spending too, so you understand what the institution really has in hand.",
        },
      ],
      featuresLinkLabel: "Explore the full list on the Features page.",
      featuresHref: "/features",
    },
    audience: {
      h2: "Fee management for different kinds of UAE institutions",
      items: [
        {
          title: "Indian curriculum schools",
          body: "Keep term-wise records for each class and stay in control of instalments, without manual registers.",
        },
        {
          title: "Other international schools",
          body: "Manage varied fee structures, siblings and mid-year admissions in one system.",
        },
        {
          title: "Tuition centres and academies",
          body: "Track monthly or course-based fees across batches, including short-term programmes.",
        },
        {
          title: "Growing groups",
          body: "If you run more than one centre, see every branch’s collection together. Read how Feezo supports multi-branch fee collection on the Features page.",
        },
      ],
      whoLinkLabel: "Not sure whether Feezo fits your type of institution? Check who Feezo is for.",
    },
    insight: {
      h2: "Fewer follow-ups, clearer cash flow",
      body: "When fees are tracked in one place, the finance team no longer has to ask the registrar who has paid, or the principal to approve a list. Everyone looks at the same figures. Parents get quicker confirmations, staff spend less time on repeat calls, and management sees collection trends early enough to act.",
    },
    setup: {
      h2: "Get started in a day",
      body: "Set up your classes or batches, add your fee structure and students, and start recording payments. Your first receipts can be going out the same day. The Setup page shows each step, and you can compare plans on the Pricing page.",
    },
    faq: {
      h2: "Fee management software FAQs for the UAE",
      items: [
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
    finalCta: {
      h2: "Bring your fee records into one clear system",
      body: "Start your free 14-day trial or contact the Feezo team to talk through your institution’s fee process.",
    },
    blogLinks: [
      {
        slug: "multi-branch-fee-collection-academies",
        title: "Multi-branch fee collection for growing academies",
      },
      {
        slug: "fee-reminder-messages-that-get-parents-to-pay",
        title: "Fee reminder messages that get parents to pay",
      },
      {
        slug: "school-fee-collection-stop-chasing-payments",
        title: "How schools can stop chasing fee payments",
      },
    ],
    relatedLinks: [
      { to: "/product", label: "Product" },
      { to: "/features", label: "Features" },
      { to: "/pricing", label: "Pricing" },
      { to: "/setup", label: "Setup" },
      { to: "/who-is-feezo-for", label: "Who Feezo is for" },
      { to: "/where-we-serve", label: "Where we serve" },
      { to: "/contact", label: "Contact" },
    ],
  },
  saudiArabia: {
    key: "saudiArabia",
    path: "/school-fee-management-software-saudi-arabia",
    currency: "SAR",
    countryCode: "SA",
    ogLocale: "en_SA",
    countryName: "Saudi Arabia",
    crumbName: "Saudi Arabia",
    primaryKeyword: "school fee management software saudi arabia",
    title: "School Fee Management Software in Saudi Arabia | Feezo",
    description:
      "School fee management software for Saudi Arabia. Collect fees in SAR, send digital receipts, track dues and get reports. Start a free 14-day trial.",
    h1: "School Fee Management Software in Saudi Arabia",
    eyebrow: "Saudi Arabia · SAR",
    intro:
      "Feezo is school fee management software for Saudi Arabia, designed for schools, tuition centres and academies that collect fees in SAR and want clear, reliable records. Replace handwritten receipts and scattered spreadsheets with digital receipts, dues tracking and reports you can trust. Start a free 14-day trial today.",
    problems: {
      h2: "Fee management challenges in Saudi schools and academies",
      intro:
        "Schools and academies across the Kingdom manage large numbers of students, term-based fees and parents who expect fast, professional service. Many institutions still handle fee records through registers or basic spreadsheets, even as they grow.",
      items: [
        "Fee records differ between the accounts team, the front office and management.",
        "Receipts are issued manually and are hard to retrieve later.",
        "Pending fees are discovered late, often at the end of the term.",
        "Reports for owners and trustees take too long to prepare.",
        "Staff changes cause gaps in who knows what about each family’s account.",
      ],
    },
    helps: {
      h2: "How Feezo’s fee management software helps Saudi institutions",
      items: [
        {
          title: "Structured fee setup",
          body: "Create fees by grade, class, batch or programme, and handle different amounts for different students.",
        },
        {
          title: "Collection in SAR",
          body: "Record payments in riyals and keep a consistent record from admission to final instalment.",
        },
        {
          title: "Digital receipts",
          body: "Issue a receipt for every payment, easy to find and easy to share.",
        },
        {
          title: "Dues tracking",
          body: "See who owes what, from one dashboard, rather than building lists by hand.",
        },
        {
          title: "Fee reminders",
          body: "Follow up on pending fees consistently without taking up front-office time.",
        },
        {
          title: "Reports",
          body: "Generate collection and outstanding reports for the management team in minutes.",
        },
        {
          title: "Expense and cash tracking",
          body: "See the money going out as well as the money coming in.",
        },
      ],
      featuresLinkLabel: "The Product page shows how these parts fit together.",
      featuresHref: "/product",
    },
    audience: {
      h2: "Built for a range of Saudi institutions",
      items: [
        {
          title: "Indian and international schools",
          body: "Keep accurate term-wise records and manage instalments with a clear audit trail.",
        },
        {
          title: "Private academies and coaching centres",
          body: "Track course-based or monthly fees across batches and intakes.",
        },
        {
          title: "Growing institutions",
          body: "As student numbers rise, a system replaces the manual effort. You add students and batches, and the process stays the same.",
        },
        {
          title: "Owners and management",
          body: "Look at one set of numbers instead of waiting for someone to compile them.",
        },
      ],
      whoLinkLabel: "See why institutions choose Feezo and who it’s for.",
    },
    insight: {
      h2: "From scattered records to one clear picture",
      body: "When every payment, receipt and due lives in one place, you can answer basic questions quickly: How much did we collect this month? Which classes have the highest pending fees? Which accounts need a follow-up today? With Feezo, the answers are on screen rather than buried in files.",
    },
    setup: {
      h2: "Quick to set up",
      body: "Add your classes or batches, set up your fee structure, add students and start recording payments. The Setup page explains each step, and the Pricing page shows the plans after your trial.",
    },
    faq: {
      h2: "Fee management software FAQs for Saudi Arabia",
      items: [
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
    finalCta: {
      h2: "Take control of your fee records",
      body: "Start your free 14-day trial or contact the Feezo team to discuss your institution’s needs.",
    },
    blogLinks: [
      {
        slug: "replace-excel-for-school-fee-collection",
        title: "How schools can replace Excel for fee collection",
      },
      {
        slug: "online-fee-receipts-vs-handwritten",
        title: "Online fee receipts vs handwritten receipts",
      },
      {
        slug: "mini-erp-for-schools-fees-expenses-cash",
        title: "Mini ERP for schools: fees, expenses and cash",
      },
    ],
    relatedLinks: [
      { to: "/product", label: "Product" },
      { to: "/features", label: "Features" },
      { to: "/pricing", label: "Pricing" },
      { to: "/setup", label: "Setup" },
      { to: "/why-feezo", label: "Why Feezo" },
      { to: "/who-is-feezo-for", label: "Who Feezo is for" },
      { to: "/where-we-serve", label: "Where we serve" },
      { to: "/contact", label: "Contact" },
    ],
  },
  qatar: {
    key: "qatar",
    path: "/school-fee-management-software-qatar",
    currency: "USD",
    countryCode: "QA",
    ogLocale: "en_QA",
    countryName: "Qatar",
    crumbName: "Qatar",
    primaryKeyword: "school fee management software qatar",
    title: "School Fee Management Software in Qatar | Feezo",
    description:
      "Track school and academy fees in USD for Qatar campuses with Feezo. Digital receipts, staff follow-ups and dues reports. Try free for 14 days.",
    h1: "School and Academy Fee Management Software in Qatar",
    eyebrow: "Qatar · USD ledger",
    intro:
      "Feezo is school fee management software for Qatar campuses that keep fee ledgers in USD. Feezo does not record native QAR. Keep payments, receipts and dues in one system, follow up with parents, and give the office parent-portal visibility. Cashfree online pay is India-focused. Start a free 14-day trial.",
    problems: {
      h2: "Fee collection in Qatar’s school and academy community",
      intro:
        "Qatar’s education community is close-knit and growing, with many expatriate families who expect smooth, professional administration. For small and mid-sized schools and academies, the fee office is often one or two people handling admissions, receipts and follow-ups at the same time.",
      items: [
        "A receipt is written late, or not at all, and later there is a disagreement.",
        "Instalments get missed because nobody was tracking the due dates.",
        "The accounts staff and the principal see different numbers.",
        "Month-end reporting takes far longer than it should.",
        "Switching staff means rebuilding the records from scratch.",
      ],
    },
    helps: {
      h2: "How Feezo helps Qatar institutions",
      items: [
        {
          title: "Fee structures",
          body: "Set up fees by class, batch or course, including different amounts for different students.",
        },
        {
          title: "Collection in USD",
          body: "Record each Qatar campus payment in USD, the supported ledger currency for this market.",
        },
        {
          title: "Digital receipts",
          body: "Issue a clean receipt on the spot, and find it again whenever a parent asks.",
        },
        {
          title: "Dues tracking",
          body: "See pending fees by student and class without building lists by hand.",
        },
        {
          title: "Reminders",
          body: "Keep follow-ups consistent and polite, even when the office is busy.",
        },
        {
          title: "Reports",
          body: "Produce collection and outstanding reports quickly for management.",
        },
        {
          title: "Expenses and cash position",
          body: "Track spending alongside income to see the real financial position.",
        },
      ],
      featuresLinkLabel: "For the full list, visit the Features page.",
      featuresHref: "/features",
    },
    audience: {
      h2: "Right-sized for small and growing institutions",
      intro:
        "A system built for large chains can be too heavy for a school with a few hundred students or an academy with a handful of batches. Feezo is designed to be simple enough for a small office, yet strong enough to grow with you.",
      items: [
        {
          title: "Schools",
          body: "Term-wise fee records, instalment tracking and parent receipts.",
        },
        {
          title: "Tuition centres and academies",
          body: "Monthly or course fees across batches, with clear dues at a glance.",
        },
        {
          title: "Multi-branch groups",
          body: "One account to view collection across locations.",
        },
      ],
      whoLinkLabel: "Learn more about who Feezo is for.",
    },
    insight: {
      h2: "Spend less time on follow-ups",
      body: "Most of the time spent on fee administration goes to answering two questions: who has paid, and who hasn’t. Feezo answers both on one screen, so the office can focus on following up with the right families, not searching for the information.",
    },
    setup: {
      h2: "Set up in a day",
      body: "Add your classes or batches, enter your fee structure and students, and begin recording payments. The Setup page takes you through it, and the Pricing page lists plans when your trial ends.",
    },
    faq: {
      h2: "Frequently asked questions",
      items: [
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
    finalCta: {
      h2: "Make fee collection simple",
      body: "Start your free 14-day trial or contact the Feezo team to talk through your setup.",
    },
    blogLinks: [
      {
        slug: "fee-management-software-for-tuition-centres",
        title: "Fee management software for tuition centres",
      },
      {
        slug: "setup-feezo-in-one-day",
        title: "How to set up Feezo in one day",
      },
      {
        slug: "fee-reminder-messages-that-get-parents-to-pay",
        title: "Fee reminder messages that get parents to pay",
      },
    ],
    relatedLinks: [
      { to: "/product", label: "Product" },
      { to: "/features", label: "Features" },
      { to: "/pricing", label: "Pricing" },
      { to: "/setup", label: "Setup" },
      { to: "/who-is-feezo-for", label: "Who Feezo is for" },
      { to: "/where-we-serve", label: "Where we serve" },
      { to: "/contact", label: "Contact" },
    ],
  },
  kuwait: {
    key: "kuwait",
    path: "/school-fee-management-software-kuwait",
    currency: "USD",
    countryCode: "KW",
    ogLocale: "en_KW",
    countryName: "Kuwait",
    crumbName: "Kuwait",
    primaryKeyword: "school fee management software kuwait",
    title: "School Fee Management Software in Kuwait | Feezo",
    description:
      "Run school and academy fee collection in USD for Kuwait campuses with Feezo. Digital receipts, staff follow-ups and dues reports. Try free for 14 days.",
    h1: "School and Academy Fee Management Software in Kuwait",
    eyebrow: "Kuwait · USD ledger",
    intro:
      "Feezo is school fee management software for Kuwait campuses that keep fee ledgers in USD. Feezo does not record native KWD. Replace handwritten receipts and manual lists with digital receipts, dues tracking and parent-portal visibility. Cashfree online pay is India-focused. Start your free 14-day trial.",
    problems: {
      h2: "Why accuracy matters in Kuwaiti fee collection",
      intro:
        "The Kuwaiti dinar is a high-value currency with three decimal places, so small errors in fee records can be costly and hard to trace. Add term-wise fees, instalments and families with several children, and a manual register quickly becomes difficult to trust.",
      items: [
        "Totals that don’t match between the front office and the accounts team.",
        "Handwritten receipts that are hard to verify months later.",
        "Instalments that slip past their due date unnoticed.",
        "Slow, manual preparation of collection reports.",
        "No single record that shows each family’s full payment history.",
      ],
    },
    helps: {
      h2: "How Feezo supports Kuwait institutions",
      items: [
        {
          title: "Fee setup by class, batch or course",
          body: "Define the amounts once and apply them across students, with changes for individual cases.",
        },
        {
          title: "Collection in USD",
          body: "Record every Kuwait campus payment in USD, the supported ledger currency for this market.",
        },
        {
          title: "Digital receipts",
          body: "Issue a receipt for each payment and find it again in seconds.",
        },
        {
          title: "Dues tracking",
          body: "See what each student owes and what is overdue, without building lists by hand.",
        },
        {
          title: "Reminders",
          body: "Follow up on pending fees consistently, so no family is missed.",
        },
        {
          title: "Reports",
          body: "Generate collection and outstanding reports for management and owners.",
        },
        {
          title: "Expenses and cash position",
          body: "Record spending alongside income to understand the institution’s real position.",
        },
      ],
      featuresLinkLabel: "See the details on the Features page.",
      featuresHref: "/features",
    },
    audience: {
      h2: "Made for Indian curriculum schools and academies in Kuwait",
      intro:
        "Many schools and academies in Kuwait serve expatriate communities and follow Indian or international curricula. Their needs are practical: dependable term-wise records, clear receipts and quick answers when parents ask about their account.",
      items: [
        {
          title: "Schools",
          body: "Keep a full fee history per student, from admission to the last instalment.",
        },
        {
          title: "Tuition centres and academies",
          body: "Track monthly or course-based fees across batches, including short intensive programmes.",
        },
        {
          title: "Institutions with several branches",
          body: "View every branch’s collection in one account.",
        },
      ],
      whoLinkLabel: "Find out who Feezo is for and why institutions choose it.",
    },
    insight: {
      h2: "A clear record for every family",
      body: "When a parent asks, “How much have I paid, and what is left?”, your staff should be able to answer in seconds. With Feezo, each student’s payments, receipts and balance are in one place, so the answer is on screen rather than in a folder.",
    },
    setup: {
      h2: "Set up in a day",
      body: "Add your classes or batches, enter the fee structure, add your students and start recording payments. The Setup page explains each step, and the Pricing page shows the plans after your free trial.",
    },
    faq: {
      h2: "Frequently asked questions",
      items: [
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
    finalCta: {
      h2: "Keep your fee records accurate and simple",
      body: "Start your free 14-day trial or contact the Feezo team to discuss your institution’s needs.",
    },
    blogLinks: [
      {
        slug: "online-fee-receipts-vs-handwritten",
        title: "Online fee receipts vs handwritten receipts",
      },
      {
        slug: "replace-excel-for-school-fee-collection",
        title: "How schools can replace Excel for fee collection",
      },
      {
        slug: "school-fee-management-system-parents",
        title: "What parents expect from modern school fee systems",
      },
    ],
    relatedLinks: [
      { to: "/product", label: "Product" },
      { to: "/features", label: "Features" },
      { to: "/pricing", label: "Pricing" },
      { to: "/setup", label: "Setup" },
      { to: "/who-is-feezo-for", label: "Who Feezo is for" },
      { to: "/where-we-serve", label: "Where we serve" },
      { to: "/contact", label: "Contact" },
    ],
  },
  oman: {
    key: "oman",
    path: "/school-fee-management-software-oman",
    currency: "OMR",
    countryCode: "OM",
    ogLocale: "en_OM",
    countryName: "Oman",
    crumbName: "Oman",
    primaryKeyword: "school fee management software oman",
    title: "School Fee Management Software in Oman | Feezo",
    description:
      "Simplify school and academy fees in OMR with Feezo. Digital receipts, staff-triggered follow-ups and dues reports for Oman institutions. Try free for 14 days.",
    h1: "School and Academy Fee Management Software in Oman",
    eyebrow: "Oman · OMR",
    intro:
      "Feezo is school fee management software for Oman, made for schools, tuition centres and academies that collect fees in OMR. Keep payments, receipts and dues in one clear system, follow up on pending fees easily and give management the reports they need. Start a free 14-day trial and set up in a day.",
    problems: {
      h2: "Fee collection in Oman’s schools and academies",
      intro:
        "Oman has an active community of Indian curriculum schools and private academies, many of them run by small teams. In these institutions the same person often handles admissions, fee collection and parent queries, so fee administration has to be quick and light.",
      items: [
        "Receipts are delayed because the person who writes them is busy.",
        "Overdue instalments are found only when the term is almost over.",
        "Different staff keep different lists, and they rarely agree.",
        "Reports for the management committee take far too long.",
        "Records are hard to hand over when staff change.",
      ],
    },
    helps: {
      h2: "What Feezo does for Oman institutions",
      items: [
        {
          title: "Simple fee structures",
          body: "Set fees by class, grade, batch or course and handle special cases per student.",
        },
        {
          title: "Collection in OMR",
          body: "Record each payment in rials with a clear trail.",
        },
        {
          title: "Digital receipts",
          body: "Issue clean receipts instantly and find them again whenever needed.",
        },
        {
          title: "Dues tracking",
          body: "See which students have pending fees and how much, in one view.",
        },
        {
          title: "Reminders",
          body: "Keep follow-ups steady and polite without extra manual work.",
        },
        {
          title: "Reports",
          body: "Produce collection and outstanding reports for the committee or owner in minutes.",
        },
        {
          title: "Expenses and cash position",
          body: "Track spending too, and see what the institution actually has in hand.",
        },
      ],
      featuresLinkLabel: "Explore everything on the Product page.",
      featuresHref: "/product",
    },
    audience: {
      h2: "Light enough for small teams, strong enough to grow",
      intro:
        "You shouldn’t need an accounting department to manage school fees. Feezo is designed so a small office can run the whole fee cycle on its own, and still keep proper records as the institution grows.",
      items: [
        {
          title: "Schools",
          body: "Term-wise records, instalment tracking and parent receipts.",
        },
        {
          title: "Tuition centres and academies",
          body: "Monthly or course fees across batches, with dues visible at a glance.",
        },
        {
          title: "Multi-branch groups",
          body: "One account to see collection across all locations.",
        },
      ],
      whoLinkLabel: "See who Feezo is for.",
    },
    insight: {
      h2: "Less chasing, more clarity",
      body: "The time saved is usually the first thing institutions notice. Instead of reconciling lists at the end of the month, the team checks one dashboard. Follow-ups go to the right families on time, and management sees the collection position without asking for a special report.",
    },
    setup: {
      h2: "Set up in a day",
      body: "Add your classes or batches, enter your fee structure and students, and start recording payments. The Setup page shows each step, and the Pricing page lists the plans after your trial.",
    },
    faq: {
      h2: "Frequently asked questions",
      items: [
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
    finalCta: {
      h2: "Make fee management easier",
      body: "Start your free 14-day trial or contact the Feezo team to talk through your setup.",
    },
    blogLinks: [
      {
        slug: "setup-feezo-in-one-day",
        title: "How to set up Feezo in one day",
      },
      {
        slug: "mini-erp-for-schools-fees-expenses-cash",
        title: "Mini ERP for schools: fees, expenses and cash",
      },
      {
        slug: "school-fee-collection-stop-chasing-payments",
        title: "How schools can stop chasing fee payments",
      },
    ],
    relatedLinks: [
      { to: "/product", label: "Product" },
      { to: "/features", label: "Features" },
      { to: "/pricing", label: "Pricing" },
      { to: "/setup", label: "Setup" },
      { to: "/who-is-feezo-for", label: "Who Feezo is for" },
      { to: "/where-we-serve", label: "Where we serve" },
      { to: "/contact", label: "Contact" },
    ],
  },
  bahrain: {
    key: "bahrain",
    path: "/school-fee-management-software-bahrain",
    currency: "USD",
    countryCode: "BH",
    ogLocale: "en_BH",
    countryName: "Bahrain",
    crumbName: "Bahrain",
    primaryKeyword: "school fee management software bahrain",
    title: "School Fee Management Software in Bahrain | Feezo",
    description:
      "Manage school and academy fees in USD for Bahrain campuses with Feezo. Digital receipts, staff follow-ups and dues reports. Try free for 14 days.",
    h1: "School and Academy Fee Management Software in Bahrain",
    eyebrow: "Bahrain · USD ledger",
    intro:
      "Feezo is school fee management software for Bahrain campuses that keep fee ledgers in USD. Feezo does not record native BHD. Move from registers and spreadsheets to digital receipts, dues tracking and parent-portal visibility. Cashfree online pay is India-focused. Start a free 14-day trial today.",
    problems: {
      h2: "The fee management challenge in Bahrain",
      intro:
        "Bahrain’s schools and academies serve a diverse mix of local and expatriate families, with fees paid across terms and instalments. Institutions here are often compact, so the fee office has little room for error and little time for manual work.",
      items: [
        "Fee details held in several places that don’t always match.",
        "Receipts that are handwritten, delayed or hard to find later.",
        "Pending instalments noticed too late.",
        "Management reports that depend on one person’s spreadsheet.",
        "Little visibility into the institution’s cash position during the term.",
      ],
    },
    helps: {
      h2: "How Feezo helps Bahrain institutions",
      items: [
        {
          title: "Flexible fee structures",
          body: "Set fees by class, batch or course, with adjustments for individual students.",
        },
        {
          title: "Collection in USD",
          body: "Record each Bahrain campus payment in USD, the supported ledger currency for this market.",
        },
        {
          title: "Digital receipts",
          body: "Give every parent a proper receipt and keep your own copy organised.",
        },
        {
          title: "Dues tracking",
          body: "See pending fees by student, class or batch without manual lists.",
        },
        {
          title: "Reminders",
          body: "Follow up on overdue fees in a consistent, courteous way.",
        },
        {
          title: "Reports",
          body: "Generate collection and outstanding reports whenever management asks.",
        },
        {
          title: "Expenses and cash position",
          body: "Track money out as well as money in, for a true financial picture.",
        },
      ],
      featuresLinkLabel: "The Features page covers each part in detail.",
      featuresHref: "/features",
    },
    audience: {
      h2: "Suited to Bahrain’s schools and academies",
      items: [
        {
          title: "Indian and international schools",
          body: "Keep term-wise fee records and instalments under control, with a clear trail for every family.",
        },
        {
          title: "Tuition centres and academies",
          body: "Manage monthly or course-based fees across batches and seasonal intakes.",
        },
        {
          title: "Growing institutions",
          body: "As you add students and batches, the process stays the same, so there is no new spreadsheet to build each year.",
        },
      ],
      whoLinkLabel: "Learn more about why Feezo and who it is for.",
    },
    insight: {
      h2: "One place for every payment",
      body: "When every payment, receipt and due is in one system, simple questions get simple answers: What did we collect this week? Who still owes fees? Which class needs follow-up? Feezo puts those answers on one screen, so your team can act on them immediately.",
    },
    setup: {
      h2: "Set up in a day",
      body: "Add your classes or batches, enter the fee structure and students, and start recording payments. The Setup page takes you through it, and the Pricing page shows the plans when your trial ends.",
    },
    faq: {
      h2: "Frequently asked questions",
      items: [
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
    finalCta: {
      h2: "Bring your fee records together",
      body: "Start your free 14-day trial or contact the Feezo team to discuss your institution’s needs.",
    },
    blogLinks: [
      {
        slug: "fee-reminder-messages-that-get-parents-to-pay",
        title: "Fee reminder messages that get parents to pay",
      },
      {
        slug: "multi-branch-fee-collection-academies",
        title: "Multi-branch fee collection for growing academies",
      },
      {
        slug: "replace-excel-for-school-fee-collection",
        title: "How schools can replace Excel for fee collection",
      },
    ],
    relatedLinks: [
      { to: "/product", label: "Product" },
      { to: "/features", label: "Features" },
      { to: "/pricing", label: "Pricing" },
      { to: "/setup", label: "Setup" },
      { to: "/why-feezo", label: "Why Feezo" },
      { to: "/who-is-feezo-for", label: "Who Feezo is for" },
      { to: "/where-we-serve", label: "Where we serve" },
      { to: "/contact", label: "Contact" },
    ],
  },
};

type GulfCopy = {
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  intro: string;
  sections: ContentSection[];
  faq: { h2: string; items: LocationFaqItem[] };
  finalCta: { h2: string; body: string };
};

const GULF_COPY = GULF_JSON.pages as unknown as Partial<Record<LocationCountryKey, GulfCopy>>;
export const GULF_PAGES_UPDATED = GULF_JSON.updated;

/** Gulf pages use answer-first section copy from gulf-pages-content.json (shared with the prerender script). */
function applyGulfCopy(
  base: Record<LocationCountryKey, LocationCountryPage>,
): Record<LocationCountryKey, LocationCountryPage> {
  const next = { ...base };
  for (const key of Object.keys(GULF_COPY) as LocationCountryKey[]) {
    const copy = GULF_COPY[key];
    if (!copy) continue;
    next[key] = {
      ...base[key],
      title: copy.title,
      description: copy.description,
      eyebrow: copy.eyebrow,
      h1: copy.h1,
      intro: copy.intro,
      sections: copy.sections,
      faq: copy.faq,
      finalCta: copy.finalCta,
      problems: undefined,
      helps: undefined,
      audience: undefined,
      insight: undefined,
      setup: undefined,
    };
  }
  return next;
}

export const LOCATION_PAGES: Record<LocationCountryKey, LocationCountryPage> =
  applyGulfCopy(BASE_LOCATION_PAGES);

export function getLocationPage(key: LocationCountryKey): LocationCountryPage {
  return LOCATION_PAGES[key];
}

export function locationPathForKey(key: LocationCountryKey): string {
  return LOCATION_PAGES[key].path;
}

/** Nearby / related location pages for internal linking (excludes current). */
export function siblingLocationPages(key: LocationCountryKey, limit = 4): LocationCountryPage[] {
  const preferred: Record<LocationCountryKey, LocationCountryKey[]> = {
    kerala: ["uae", "saudiArabia", "qatar", "oman"],
    uae: ["kerala", "saudiArabia", "qatar", "oman"],
    saudiArabia: ["uae", "kerala", "bahrain", "kuwait"],
    qatar: ["uae", "bahrain", "saudiArabia", "kuwait"],
    kuwait: ["saudiArabia", "bahrain", "uae", "qatar"],
    oman: ["uae", "kerala", "saudiArabia", "bahrain"],
    bahrain: ["saudiArabia", "kuwait", "qatar", "uae"],
  };
  return preferred[key].slice(0, limit).map((k) => LOCATION_PAGES[k]);
}

export const LOCATION_CONTENT_UPDATED = "2026-12-25";
