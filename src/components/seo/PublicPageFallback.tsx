import { BRAND } from "@/lib/brand";
import { MARKETING } from "@/lib/marketing-content";

type FallbackPage = {
  title: string;
  paragraphs: string[];
  links: readonly { href: string; label: string }[];
};

const SHARED_LINKS = [
  { href: "/", label: "Feezo home" },
  { href: "/signup/school", label: "Start a 14-day trial" },
  { href: "/contact", label: "Contact the team" },
  { href: "/support", label: "Support" },
  { href: "/download", label: "Download the app" },
] as const;

const LOCATION_LINKS = [
  { href: "/where-we-serve", label: "Where we serve" },
  { href: "/product", label: "Product" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/signup/school", label: "Start a 14-day trial" },
  { href: "/contact", label: "Contact the team" },
] as const;

const LOCATION_FALLBACKS: Record<string, { title: string; summary: string }> = {
  "/where-we-serve": {
    title: "Where We Serve: Fee Management Software for India and the Gulf",
    summary:
      "See where Feezo serves: school fee management software for schools, tuition centres and academies in India and the Gulf. Start a free 14-day trial.",
  },
  "/school-fee-management-software-kerala": {
    title: "Feezo School Fee Software for Kerala Offices",
    summary:
      "Kerala location page for Feezo: collect school and academy fees in INR, issue receipts, track dues, and get Malayalam and English support from Malappuram. Free 14-day trial.",
  },
  "/school-fee-management-software-uae": {
    title: "School Fee Management Software in the UAE",
    summary:
      "School fee management software for UAE schools, tuition centres and academies. Collect fees in AED, send digital receipts, track dues. Free 14-day trial.",
  },
  "/school-fee-management-software-saudi-arabia": {
    title: "School Fee Management Software in Saudi Arabia",
    summary:
      "School fee management software for Saudi Arabia. Collect fees in SAR, send digital receipts, track dues and get reports. Start a free 14-day trial.",
  },
  "/school-fee-management-software-qatar": {
    title: "School and Academy Fee Management Software in Qatar",
    summary:
      "Track school and academy fees in USD for Qatar campuses with Feezo. Digital receipts, staff follow-ups and dues reports. Try free for 14 days.",
  },
  "/school-fee-management-software-kuwait": {
    title: "School and Academy Fee Management Software in Kuwait",
    summary:
      "Run school and academy fee collection in USD for Kuwait campuses with Feezo. Digital receipts, staff follow-ups and dues reports. Try free for 14 days.",
  },
  "/school-fee-management-software-oman": {
    title: "School and Academy Fee Management Software in Oman",
    summary:
      "Simplify school and academy fees in OMR with Feezo. Digital receipts, staff-triggered follow-ups and dues reports for Oman institutions. Try free for 14 days.",
  },
  "/school-fee-management-software-bahrain": {
    title: "School and Academy Fee Management Software in Bahrain",
    summary:
      "Manage school and academy fees in USD for Bahrain campuses with Feezo. Digital receipts, staff follow-ups and dues reports. Try free for 14 days.",
  },
};

function pageForPath(pathname: string): FallbackPage {
  const location = LOCATION_FALLBACKS[pathname];
  if (location) {
    return {
      title: location.title,
      paragraphs: [location.summary, MARKETING.description],
      links: LOCATION_LINKS,
    };
  }

  if (pathname === "/blog" || pathname.startsWith("/blog/")) {
    return {
      title: "Feezo Blog: School Fee Management Guides",
      paragraphs: [
        "Practical guides on fee collection, receipts, dues tracking and accounts for schools, tuition centres and academies.",
        MARKETING.description,
      ],
      links: [{ href: "/blog", label: "All articles" }, ...SHARED_LINKS],
    };
  }

  if (pathname === "/signup" || pathname.startsWith("/signup/")) {
    return {
      title: "Start Your 14-Day Free Trial",
      paragraphs: [
        "No card required. Set up your school and try Feezo with your own data for 14 days.",
        "This step asks for the school name, board, state, district, phone number, and workspace address. The next step creates the admin login.",
        `${BRAND.name} is a school management system for fees, receipts, follow-ups, and accounts. It is operated by ${BRAND.legal.operator} in ${BRAND.contact.location}.`,
      ],
      links: SHARED_LINKS,
    };
  }

  if (pathname === "/contact") {
    return {
      title: "Contact Feezo",
      paragraphs: [
        `Talk to the Feezo team in Malappuram, Kerala. Book a demo or ask about fee collection software and setup.`,
        `Email ${BRAND.contact.email} or call ${BRAND.contact.phoneDisplay}.`,
        BRAND.contact.registeredAddress,
      ],
      links: SHARED_LINKS,
    };
  }

  if (pathname === "/support") {
    return {
      title: "Feezo Support",
      paragraphs: [
        "Get help with school accounts, sign-in, billing, and product support.",
        `Email ${BRAND.legal.supportEmail}, WhatsApp ${BRAND.contact.whatsappDisplay}, or call ${BRAND.contact.phoneDisplay}.`,
        `${BRAND.contact.hours}. ${BRAND.contact.responseTime}.`,
      ],
      links: SHARED_LINKS,
    };
  }

  if (pathname === "/why-feezo") {
    return {
      title: "Why Schools Choose Feezo for Fee Collection and Accounts",
      paragraphs: [
        "Feezo gives schools one simple system for fee collection, receipts, follow-ups and accounts.",
        MARKETING.description,
      ],
      links: SHARED_LINKS,
    };
  }

  if (pathname === "/who-is-feezo-for") {
    return {
      title: "Fee Management Software Built for Academies and Institutes",
      paragraphs: [
        "Feezo helps academies and institutes in Kerala and the GCC collect fees on time, send reminders and issue online receipts, without an accountant.",
        "Built for tuition centres, coaching institutes, language academies, madrasas, arts and sports academies, pre-schools, schools and colleges.",
      ],
      links: SHARED_LINKS,
    };
  }

  if (pathname === "/product") {
    return {
      title: "Feezo: Mini ERP for School Fees and Accounts",
      paragraphs: [MARKETING.description],
      links: SHARED_LINKS,
    };
  }

  if (pathname === "/features") {
    return {
      title: "Feezo Features for School Fee Management",
      paragraphs: [
        "Online fee receipts, staff-triggered WhatsApp follow-ups, fee due tracking, reports and school accounts.",
      ],
      links: SHARED_LINKS,
    };
  }

  if (
    pathname === "/solutions" ||
    pathname.startsWith("/solutions/") ||
    pathname === "/compare" ||
    pathname.startsWith("/compare/") ||
    pathname.startsWith("/tools/") ||
    pathname === "/features/school-fee-management" ||
    pathname === "/features/school-accounting"
  ) {
    return {
      title: "Feezo School Fee Software",
      paragraphs: [
        "School fee management and school accounts software for India. Collect fees, issue receipts, send parent follow-ups and track dues.",
        MARKETING.description,
      ],
      links: SHARED_LINKS,
    };
  }

  if (pathname === "/setup") {
    return {
      title: "Set Up Feezo for Your School in Minutes",
      paragraphs: [
        "Create your account, add students, set fees and start collecting. Free for 14 days.",
      ],
      links: SHARED_LINKS,
    };
  }

  if (pathname === "/pricing") {
    return {
      title: "Feezo Pricing: Start with a 14-Day Free Trial",
      paragraphs: [
        "Compare Feezo plans for schools and academies and start with a free 14-day trial.",
      ],
      links: SHARED_LINKS,
    };
  }

  if (pathname === "/download") {
    return {
      title: "Download the Feezo App for Schools and Parents",
      paragraphs: [
        "Check fee dues, view receipts and stay updated. Download Feezo from the App Store or Google Play.",
      ],
      links: SHARED_LINKS,
    };
  }

  return {
    title: "School Management System for Fees, Receipts & Accounts",
    paragraphs: [
      MARKETING.hero.support,
      MARKETING.description,
      `Plans start with a 14-day trial. ${BRAND.name} is operated by ${BRAND.legal.operator} in ${BRAND.contact.location}, India.`,
    ],
    links: SHARED_LINKS,
  };
}

/** Indexable copy for a public URL when a client chunk fails to render. */
export function PublicPageFallback({ pathname }: { pathname: string }) {
  const page = pageForPath(pathname);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col bg-white px-6 py-16 text-zinc-950">
      <p className="text-sm font-semibold tracking-wide text-zinc-500">{BRAND.name}</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight">{page.title}</h1>
      {page.paragraphs.map((paragraph) => (
        <p key={paragraph} className="mt-4 text-base leading-relaxed text-zinc-700">
          {paragraph}
        </p>
      ))}
      <ul className="mt-8 space-y-2 text-base">
        {page.links.map((link) => (
          <li key={link.href}>
            <a className="font-medium text-zinc-950 underline" href={link.href}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}

export function isPublicIndexablePath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/why-feezo" ||
    pathname === "/who-is-feezo-for" ||
    pathname === "/product" ||
    pathname === "/features" ||
    pathname === "/features/school-fee-management" ||
    pathname === "/features/school-accounting" ||
    pathname === "/solutions" ||
    pathname.startsWith("/solutions/") ||
    pathname === "/compare" ||
    pathname.startsWith("/compare/") ||
    pathname === "/tools/fee-reminder-generator" ||
    pathname === "/tools/late-fee-calculator" ||
    pathname === "/tools/fee-collection-rate-calculator" ||
    pathname === "/about" ||
    pathname === "/editorial-policy" ||
    pathname === "/setup" ||
    pathname === "/pricing" ||
    pathname === "/contact" ||
    pathname === "/support" ||
    pathname === "/download" ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/refund-policy" ||
    pathname === "/payment-policy" ||
    pathname === "/data-deletion" ||
    pathname === "/signup" ||
    pathname.startsWith("/signup/") ||
    pathname === "/blog" ||
    pathname.startsWith("/blog/") ||
    pathname in LOCATION_FALLBACKS
  );
}
