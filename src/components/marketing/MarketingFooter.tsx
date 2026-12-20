import { Link, useRouterState } from "@tanstack/react-router";
import {
  Facebook,
  Github,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Twitter,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { MouseEvent, ReactNode } from "react";

import { FeezoMark } from "@/components/brand/FeezoBrand";
import { LocaleSelectBar } from "@/components/locale/LocaleSelectBar";
import { StoreBadge } from "@/components/marketing/StoreBadge";
import { TrialSignupLink } from "@/components/marketing/TrialSignupLink";
import { easeOutExpo } from "@/components/marketing/motion";
import { useMarketingActiveSection } from "@/hooks/useMarketingActiveSection";
import { BRAND } from "@/lib/brand";
import { LEGAL_PAGES } from "@/lib/legal-pages";
import { LOCATION_PAGES, WHERE_WE_SERVE_PAGE } from "@/lib/seo/location-pages-content";
import { MARKETING_NAV } from "@/lib/seo/marketing-pages-content";
import { pushMarketingEvent } from "@/lib/seo/analytics";
import { cn } from "@/lib/utils";

const LOCATION_PATHS = new Set<string>([
  WHERE_WE_SERVE_PAGE.path,
  ...Object.values(LOCATION_PAGES).map((page) => page.path),
]);

const SOCIAL_LINKS = [
  { label: "Facebook", href: "#", icon: Facebook },
  { label: "Twitter", href: "#", icon: Twitter },
  { label: "Instagram", href: "#", icon: Instagram },
  { label: "Github", href: "#", icon: Github },
  { label: "LinkedIn", href: "#", icon: Linkedin },
] as const;

const PRODUCT_LINKS = MARKETING_NAV;

const COMPANY_LINKS = [
  { path: "/solutions", label: "Solutions" },
  { path: "/compare", label: "Compare" },
  { path: "/tools/fee-reminder-generator", label: "Tools" },
  { path: "/where-we-serve", label: "Locations" },
  { path: "/about", label: "About" },
  { path: BRAND.contactPath, label: "Contact" },
] as const;

const focusRing =
  "outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--mkt-green)]";

function FooterHeading({ children }: { children: ReactNode }) {
  return (
    <p className="flex h-8 items-end pb-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--mkt-muted)] lg:h-10">
      {children}
    </p>
  );
}

function FooterNavLink({
  href,
  children,
  onClick,
  className,
}: {
  href: string;
  children: ReactNode;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  className?: string;
}) {
  return (
    <a
      href={href}
      onClick={onClick}
      className={cn(
        "flex min-h-8 items-center text-[13.5px] leading-5 font-medium text-[var(--mkt-ink)]/78 transition-colors hover:text-[var(--mkt-green-deep)]",
        focusRing,
        className,
      )}
    >
      {children}
    </a>
  );
}

function ContactRow({ icon: Icon, children }: { icon: typeof Mail; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[16px_minmax(0,1fr)] items-center gap-x-2.5 text-[13.5px] leading-5 text-[var(--mkt-ink)]/80">
      <Icon className="h-4 w-4 text-[var(--mkt-green-deep)]" aria-hidden />
      <div className="min-w-0">{children}</div>
    </li>
  );
}

export function MarketingFooter() {
  const reduce = useReducedMotion();
  const activeSection = useMarketingActiveSection();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const locationsActive = LOCATION_PATHS.has(pathname);

  return (
    <footer className="border-t border-[var(--mkt-line)] bg-[#f7fbf4] text-[var(--mkt-ink)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <motion.div
          className="grid grid-cols-2 items-start gap-x-8 gap-y-8 md:grid-cols-6 md:gap-x-8 md:gap-y-10 lg:grid-cols-[minmax(240px,1.35fr)_repeat(3,minmax(120px,0.9fr))_minmax(240px,1.3fr)] lg:gap-x-10"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-8% 0px", amount: 0.12 }}
          transition={{ duration: 0.45, ease: easeOutExpo }}
        >
          <div className="col-span-2 md:col-span-6 lg:col-span-1">
            <Link
              to="/"
              className={cn("inline-flex h-10 items-center gap-2.5 rounded-lg", focusRing)}
            >
              <FeezoMark className="h-9 w-9" />
              <div className="leading-none">
                <div className="text-[18px] font-bold tracking-tight">
                  Fee<span className="text-[var(--mkt-green)]">zo</span>
                </div>
                <div className="mt-1 text-[10px] font-semibold tracking-[0.16em] text-[var(--mkt-muted)] uppercase">
                  {BRAND.tagline}
                </div>
              </div>
            </Link>
            <p className="mt-5 max-w-[18.5rem] text-[13.5px] leading-6 text-[var(--mkt-muted)]">
              School accounts simplified — fees, receipts, and reports in one clear platform.
            </p>
            <ul className="mt-5 space-y-2.5">
              <ContactRow icon={Mail}>
                <a
                  href={`mailto:${BRAND.contact.email}`}
                  className={cn("hover:text-[var(--mkt-green-deep)]", focusRing)}
                >
                  {BRAND.contact.email}
                </a>
              </ContactRow>
              <ContactRow icon={Phone}>
                <a
                  href={`tel:${BRAND.contact.phoneE164}`}
                  className={cn("hover:text-[var(--mkt-green-deep)]", focusRing)}
                  onClick={() => pushMarketingEvent("call_click", { cta_location: "footer" })}
                >
                  {BRAND.contact.phoneDisplay}
                </a>
              </ContactRow>
              <ContactRow icon={MessageCircle}>
                <a
                  href={`https://wa.me/${BRAND.contact.whatsappNumber}?text=${encodeURIComponent("Hi Feezo team, I'd like to know more about Feezo for my school.")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn("hover:text-[var(--mkt-green-deep)]", focusRing)}
                  onClick={() => pushMarketingEvent("whatsapp_click", { cta_location: "footer" })}
                >
                  WhatsApp
                </a>
              </ContactRow>
              <ContactRow icon={MapPin}>{BRAND.contact.location}</ContactRow>
            </ul>
            <div className="mt-6 grid max-w-[18.5rem] grid-cols-2 gap-2">
              <TrialSignupLink
                ctaLocation="footer"
                className={cn(
                  "inline-flex h-9 items-center justify-center rounded-md bg-[var(--mkt-ink)] px-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[var(--mkt-ink)]/90",
                  focusRing,
                )}
              >
                Start 14-day trial
              </TrialSignupLink>
              <a
                href="/contact"
                className={cn(
                  "inline-flex h-9 items-center justify-center rounded-md border border-[var(--mkt-line)] bg-white px-2.5 text-[12.5px] font-semibold text-[var(--mkt-ink)] transition hover:border-[var(--mkt-green)]/45",
                  focusRing,
                )}
                onClick={() => pushMarketingEvent("demo_request", { cta_location: "footer" })}
              >
                Book a demo
              </a>
            </div>
          </div>

          <div className="col-span-1 md:col-span-2 lg:col-span-1">
            <FooterHeading>Product</FooterHeading>
            <nav className="mt-3 flex flex-col" aria-label="Product">
              {PRODUCT_LINKS.map((item) => (
                <FooterNavLink
                  key={item.path}
                  href={item.path}
                  className={
                    item.path === activeSection
                      ? "text-[var(--mkt-green)] hover:text-[var(--mkt-green-deep)]"
                      : undefined
                  }
                >
                  {item.label}
                </FooterNavLink>
              ))}
            </nav>
          </div>

          <div className="col-span-1 md:col-span-2 lg:col-span-1">
            <FooterHeading>Company</FooterHeading>
            <nav className="mt-3 flex flex-col" aria-label="Company">
              {COMPANY_LINKS.map((item) => (
                <FooterNavLink
                  key={item.path}
                  href={item.path}
                  className={
                    (item.path === "/where-we-serve" && locationsActive) ||
                    (item.path === "/about" && pathname === "/about")
                      ? "text-[var(--mkt-green)] hover:text-[var(--mkt-green-deep)]"
                      : undefined
                  }
                >
                  {item.label}
                </FooterNavLink>
              ))}
            </nav>
          </div>

          <div className="col-span-2 md:col-span-2 lg:col-span-1">
            <FooterHeading>Legal</FooterHeading>
            <nav
              className="mt-2 grid grid-cols-2 gap-x-8 lg:mt-3 lg:flex lg:flex-col"
              aria-label="Legal"
            >
              {LEGAL_PAGES.map((item) => (
                <FooterNavLink key={item.path} href={item.path}>
                  {item.label}
                </FooterNavLink>
              ))}
              <FooterNavLink
                href="/editorial-policy"
                className={
                  pathname === "/editorial-policy"
                    ? "text-[var(--mkt-green)] hover:text-[var(--mkt-green-deep)]"
                    : undefined
                }
              >
                Editorial Policy
              </FooterNavLink>
              <FooterNavLink href={BRAND.supportPath}>Support</FooterNavLink>
            </nav>
          </div>

          <div className="col-span-2 md:col-span-6 lg:col-span-1">
            <FooterHeading>Get the app</FooterHeading>
            <p className="mt-3 max-w-none text-[13.5px] leading-6 text-[var(--mkt-muted)] lg:max-w-[18.5rem]">
              The same Feezo workspace, ready on your phone.
            </p>
            <div className="mt-5 flex w-full flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap lg:max-w-[20rem]">
              <StoreBadge
                variant="play"
                placement="footer"
                reduce={reduce}
                className="w-full justify-center sm:w-auto sm:justify-start"
                onClick={() =>
                  pushMarketingEvent("app_download_click", {
                    cta_location: "footer",
                    store: "google_play",
                  })
                }
              />
              <StoreBadge
                variant="apple"
                placement="footer"
                reduce={reduce}
                className="w-full justify-center sm:w-auto sm:justify-start"
                onClick={() =>
                  pushMarketingEvent("app_download_click", {
                    cta_location: "footer",
                    store: "app_store",
                  })
                }
              />
            </div>
            <p className="mt-3 max-w-none text-[12px] leading-5 text-[var(--mkt-muted)] lg:max-w-[20rem]">
              <a
                href="/login"
                className={cn(
                  "font-medium text-[var(--mkt-green-deep)] underline-offset-2 hover:underline",
                  focusRing,
                )}
              >
                Sign in on the web
              </a>
            </p>
          </div>
        </motion.div>

        <div className="mt-10 flex flex-col gap-4 border-t border-[var(--mkt-line)] pt-5 sm:mt-12 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:pt-6">
          <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
            <p className="text-[12px] leading-5 text-[var(--mkt-muted)]">
              © {new Date().getFullYear()} {BRAND.legal.operator}. All rights reserved.
            </p>
            <LocaleSelectBar placement="top" density="compact" className="items-center" />
          </div>

          <div className="flex items-center gap-1 self-start sm:self-auto">
            {SOCIAL_LINKS.map((social) => {
              const Icon = social.icon;
              return (
                <a
                  key={social.label}
                  href={social.href}
                  aria-label={social.label}
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-md text-[var(--mkt-muted)] transition-colors hover:bg-white hover:text-[var(--mkt-green-deep)]",
                    focusRing,
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
}
