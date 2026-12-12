import { PLAN_LIST_PRICES } from "@/lib/plan-catalog";
import { HOME_PAGE, MARKETING_NAV } from "@/lib/seo/marketing-pages-content";

/** Public marketing copy for feezo.app — English only. */

export const MARKETING = {
  title: HOME_PAGE.title,
  description: HOME_PAGE.description,
  hero: {
    brandLine: "Feezo",
    headlineGreen: "School Accounts",
    headlineInk: "Simplified",
    support: HOME_PAGE.intro,
    primaryCta: HOME_PAGE.primaryCta,
    secondaryCta: HOME_PAGE.secondaryCta,
    /** Illustrated brand creative */
    brandArt: "/marketing/hero-dashboard.jpg",
    brandArtAlt: "Feezo school accounts brand illustration",
    /** Live product UI */
    productImage: "/home/feezo-school-dashboard.webp",
    productImageAlt: HOME_PAGE.heroImageAlt,
  },
  /** @deprecated Prefer MARKETING_NAV — kept for gradual migration of hash-era helpers. */
  nav: MARKETING_NAV.map((item) => ({
    id: item.path.replace(/^\//, "") as
      | "why-feezo"
      | "product"
      | "features"
      | "setup"
      | "pricing",
    label: item.label,
    path: item.path,
  })),
  problems: {
    eyebrow: "The daily questions",
    title: "Stop chasing paper. Start seeing the full picture.",
    items: [
      {
        title: "How much is outstanding?",
        body: "Know who is pending, who has paid, and what is due — without digging through registers.",
      },
      {
        title: "Where is the receipt?",
        body: "Issue digital fee receipts and student statements in one click. No lost slips.",
      },
      {
        title: "Where are the accounts?",
        body: "Cash, bank, fees, and expenses live together — one final picture, not four books.",
      },
    ],
  },
  showcase: {
    eyebrow: "On your phone",
    title: "School accounts, designed for daily use",
    subtitle:
      "Fees, students, payments, reminders, and reports — the same workspace your office opens every morning.",
    items: [
      {
        id: "fees-accounts",
        image: "/showcase/1.webp",
        alt: "Feezo mobile dashboard for school fees and accounts",
        eyebrow: "Dashboard",
        headline: "Manage school fees & accounts in one place",
        features: [
          "Student fee management",
          "Easy payment tracking",
          "Pending fee monitoring",
          "Staff-triggered fee follow-ups",
          "School accounts management",
          "Financial reports & analytics",
        ],
      },
      {
        id: "students",
        image: "/showcase/2.webp",
        alt: "Feezo students directory with fee status on mobile",
        eyebrow: "Students",
        headline: "Manage every student’s fees easily",
        features: [
          "Student-wise fee details",
          "Track paid & pending fees",
          "View payment status",
          "Stay updated on collections",
        ],
      },
      {
        id: "payments",
        image: "/showcase/3.webp",
        alt: "Feezo payment recording and receipt tracking on mobile",
        eyebrow: "Payments",
        headline: "Record payments with ease",
        features: [
          "Manage fee collections",
          "Track payment records",
          "Access receipt details",
          "Send staff WhatsApp follow-ups",
        ],
      },
      {
        id: "pending",
        image: "/showcase/4.webp",
        alt: "Feezo reports and pending fee follow-up on mobile",
        eyebrow: "Follow-up",
        headline: "Never lose track of pending fees",
        features: [
          "Identify outstanding fees",
          "Send fee reminders",
          "Simplify parent follow-ups",
          "Save time on repeated tasks",
        ],
      },
      {
        id: "finances",
        image: "/showcase/5.webp",
        alt: "Feezo financial management and analytics on mobile",
        eyebrow: "Reports",
        headline: "Understand your school’s finances",
        features: [
          "Fee collection reports",
          "Outstanding fee reports",
          "Income & expense reports",
          "Financial overview & analytics",
        ],
      },
    ],
  },
  product: {
    eyebrow: "See the product",
    title: "Built for how schools actually work",
    subtitle:
      "Dashboard, students, fees, staff, plans, and support — one workspace your team can open on day one.",
    tabs: [
      {
        id: "dashboard",
        label: "Dashboard",
        title: "Financial overview at a glance",
        body: "Income, expenses, outstanding fees, cash and bank — plus quick actions to receive or make payments.",
        image: "/marketing/product-dashboard.jpg",
        alt: "Feezo school dashboard",
      },
      {
        id: "students",
        label: "Students",
        title: "Directory with fees and follow-up",
        body: "Search, filter by class, call or WhatsApp guardians, and see overdue fees without leaving the list.",
        image: "/marketing/product-students.png",
        alt: "Feezo students directory",
      },
      {
        id: "payments",
        label: "Payments",
        title: "Student fees, installment by installment",
        body: "See total fee, paid, and due. Collect payments, flag overdue installments, and WhatsApp parents from the profile.",
        image: "/marketing/product-student-payments.png",
        alt: "Feezo student payments and fees overview",
      },
      {
        id: "staff",
        label: "Staff",
        title: "Staff profiles ready for payroll",
        body: "Personal info, department, attendance tabs, documents, and workspace login — all in one staff profile.",
        image: "/marketing/product-staff-profile.png",
        alt: "Feezo staff profile",
      },
      {
        id: "subscriptions",
        label: "Plans",
        title: "Trial and subscription clarity",
        body: "See your plan, renewal price, and every included module — start on a 14-day trial with confidence.",
        image: "/marketing/product-subscriptions.png",
        alt: "Feezo subscriptions page",
      },
      {
        id: "support",
        label: "Support",
        title: "Help when you need it",
        body: "Ask Feezo assistant, email, or WhatsApp — common tasks like admitting a student are one tap away.",
        image: "/marketing/product-support.png",
        alt: "Feezo in-app support assistant",
      },
    ],
  },
  setup: {
    eyebrow: "Expert-ready setup",
    title: "From school brand to day-one profiles",
    body: "Configure branding once, then run students, fees, and staff from the same workspace",
    highlights: [
      "Logo, letterhead, seal & signature",
      "School profile, phone & email",
      "Student fee schedules & collection",
      "Staff profiles, roles & login",
    ],
    steps: [
      {
        id: "branding",
        label: "Branding",
        title: "School details & assets",
        body: "Upload logo, letterhead, seal, and signature. Set name, address, and registration - receipts look official from day one.",
        image: "/marketing/product-setup.png",
        alt: "Feezo school details and branding setup",
      },
      {
        id: "student-fees",
        label: "Student fees",
        title: "Payments on every profile",
        body: "Fees overview, installment table, overdue badges, and WhatsApp reminders — collect without leaving the student.",
        image: "/marketing/product-student-payments.png",
        alt: "Feezo student payments profile",
      },
      {
        id: "staff",
        label: "Staff",
        title: "Staff setup that scales",
        body: "Create staff profiles with role, department, and optional workspace login — attendance and documents in the same place.",
        image: "/marketing/product-staff-profile.png",
        alt: "Feezo staff profile setup",
      },
    ],
  },
  features: {
    eyebrow: "Everything in one place",
    title: "A mini ERP for your school",
    subtitle: "More than accounts the modules schools actually use every day.",
    items: [
      { title: "Smart Fee Management", hint: "Track dues, collections, and balances" },
      { title: "One-Click Fee Follow-up", hint: "Bulk reminders when fees are pending" },
      { title: "Digital Fee Receipts", hint: "Shareable PDFs parents can keep" },
      { title: "Complete School Accounts", hint: "Income, expense, and cash flow" },
      { title: "Financial Reports", hint: "Clear reports when you need them" },
      { title: "Student Management", hint: "Admissions to fee history" },
      { title: "Staff Management", hint: "People and payroll-ready records" },
      { title: "Vehicle Management", hint: "Transport in the same workspace" },
      { title: "Financial Insights", hint: "See trends, not just totals" },
    ],
  },
  compare: {
    eyebrow: "From manual to digital",
    title: "Your school, upgraded",
    image: "/marketing/manual-to-digital.jpg",
    imageAlt: "Manual registers versus Feezo digital dashboard",
    before: {
      title: "Before Feezo",
      items: [
        "Paper registers",
        "Manual receipts",
        "Individual follow-ups",
        "Difficult reports",
        "Scattered records",
        "Manual calculations",
      ],
    },
    after: {
      title: "With Feezo",
      items: [
        "Digital records",
        "Instant receipts",
        "Bulk WhatsApp follow-up",
        "Smart reports",
        "Centralized accounts",
        "Faster operations",
      ],
    },
  },
  followUp: {
    eyebrow: "Collections that stick",
    title: "One-click follow-up",
    body: "No more individual messages and missed reminders. Select overdue, send bulk WhatsApp, done.",
    steps: ["Overdue", "Bulk WhatsApp", "Send"] as const,
    image: "/marketing/one-click-followup.jpg",
    imageAlt: "Bulk WhatsApp follow-up on mobile",
  },
  pricing: {
    eyebrow: "Simple plans",
    title: "Start with a 14-day trial",
    subtitle: "Every plan includes a full evaluation period. Sign in when your school is ready.",
    trialBadge: "14-day trial on all plans",
    plans: [
      {
        name: "Basic",
        monthlyInr: PLAN_LIST_PRICES.Basic.monthlyInr,
        annualInr: PLAN_LIST_PRICES.Basic.annualInr,
        highlight: false,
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
        monthlyInr: PLAN_LIST_PRICES.Premium.monthlyInr,
        annualInr: PLAN_LIST_PRICES.Premium.annualInr,
        highlight: true,
        badge: "Most adopted",
        blurb: "Fee collection, extra users, and branches.",
        features: [
          "Everything in Basic",
          "Fee collection",
          "Extra user access",
          "Multiple branches",
        ],
      },
      {
        name: "Enterprise",
        monthlyInr: PLAN_LIST_PRICES.Enterprise.monthlyInr,
        annualInr: PLAN_LIST_PRICES.Enterprise.annualInr,
        highlight: false,
        blurb: "Full platform — payroll, WhatsApp, automation.",
        features: [
          "Everything in Premium",
          "Staff attendance & payroll",
          "Automatic fee collection",
          "WhatsApp integration",
        ],
      },
    ],
  },
  testimonials: {
    eyebrow: "Trusted by schools",
    title: "Campuses running on Feezo",
    subtitle: "Real schools — live student counts, plans, and workspaces from the Feezo platform.",
    items: [
      {
        id: "iqra-tibyan",
        school: "Iqra Tibyan",
        initials: "IT",
        subdomain: "iqrafeezoapp",
        tenantId: "T-2006",
        plan: "Premium" as const,
        status: "Trial" as const,
        enrolled: 103,
        seats: 500,
        quote:
          "Over 100 students enrolled and every fee installment is visible in one place — receipts, overdue badges, and follow-ups without leaving the profile.",
        role: "School administration",
      },
      {
        id: "ainul-huda",
        school: "Ainul Huda Edu Campus",
        initials: "AH",
        subdomain: "ahec",
        tenantId: "T-2004",
        plan: "Premium" as const,
        status: "Trial" as const,
        enrolled: 100,
        seats: 500,
        quote:
          "Branding, student directory, and fee collection on a single dashboard. The premium trial gave us confidence before full rollout.",
        role: "Campus accounts office",
      },
      {
        id: "mac-media",
        school: "Mac Media School",
        initials: "MM",
        subdomain: "macmedia",
        plan: "Enterprise" as const,
        status: "Active" as const,
        enrolled: 9,
        seats: 500,
        quote:
          "Enterprise modules keep our media school finances structured — students, fees, and reports without extra spreadsheets.",
        role: "Finance & operations",
      },
      {
        id: "aies-zeeque",
        school: "AIES Zeeque Kondotty",
        initials: "AZ",
        subdomain: "aise",
        tenantId: "T-2003",
        plan: "Basic" as const,
        status: "Active" as const,
        enrolled: 7,
        seats: 500,
        quote:
          "We went live quickly with student profiles and fee schedules. The workspace is clear enough for our office team from day one.",
        role: "School office",
      },
      {
        id: "heights-india",
        school: "Heights India Leadership School",
        initials: "HI",
        subdomain: "hils",
        plan: "Premium" as const,
        status: "Trial" as const,
        enrolled: 6,
        seats: 500,
        quote:
          "Setup took an afternoon — logo, student list, and fee plans. Our staff picked up collections and receipts within the trial week.",
        role: "Leadership & admin",
      },
    ],
  },
  finalCta: {
    title: "Ready to simplify school accounts?",
    body: "Start your 14-day trial in a few steps — school details, admin login, and package. Or sign in if you already have access.",
    primaryCta: "Start 14-day trial",
    secondaryCta: "Sign in",
  },
} as const;

/** Plan prices above are INR; the pricing page converts them with live FX for display only. */
export const MARKETING_PRICE_NOTE =
  "Prices shown in your currency are approximate. Billing is in INR unless agreed otherwise.";
