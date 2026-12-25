import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Globe2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { ContactForm } from "@/components/marketing/ContactForm";
import { ContentSectionList } from "@/components/marketing/ContentSections";
import { TrialSignupLink } from "@/components/marketing/TrialSignupLink";
import { easeOutExpo } from "@/components/marketing/motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { BRAND } from "@/lib/brand";
import { pushMarketingEvent } from "@/lib/seo/analytics";
import { CONTACT_PAGE_SEO } from "@/lib/seo/marketing-pages-content";
import { applyDocumentSeo, PUBLIC_PAGE_SEO } from "@/lib/seo/public-pages";
import { cn } from "@/lib/utils";

const C = BRAND.contact;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function whatsappUrl(text: string): string {
  return `https://wa.me/${C.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

const MAP_EMBED = `https://www.google.com/maps?q=${encodeURIComponent(C.mapQuery)}&z=11&output=embed`;
const MAP_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(C.mapQuery)}`;

type Channel = {
  id: string;
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
  href: string;
  cta: string;
  external?: boolean;
  copy?: string;
  tone: string;
};

const CHANNELS: Channel[] = [
  {
    id: "email",
    label: "Support email",
    value: BRAND.legal.supportEmail,
    hint: "Product support and account help",
    icon: <Mail className="h-5 w-5" aria-hidden />,
    href: `mailto:${BRAND.legal.supportEmail}?subject=${encodeURIComponent("Support request")}`,
    cta: "Write to us",
    copy: BRAND.legal.supportEmail,
    tone: "bg-sky-50 text-sky-600",
  },
  {
    id: "voice",
    label: "Phone",
    value: C.phoneDisplay,
    hint: C.hours,
    icon: <Phone className="h-5 w-5" aria-hidden />,
    href: `tel:${C.phoneE164}`,
    cta: "Call now",
    copy: C.phoneE164,
    tone: "bg-amber-50 text-amber-600",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    value: C.whatsappDisplay,
    hint: "Fastest way to reach the team",
    icon: <WhatsAppIcon className="h-5 w-5" />,
    href: whatsappUrl("Hi Feezo team, I'd like to know more about Feezo for my school."),
    cta: "Start chat",
    external: true,
    copy: C.phoneE164,
    tone: "bg-emerald-50 text-emerald-600",
  },
  {
    id: "global",
    label: "Registered address",
    value: C.location,
    hint: "MAC ADZ · Kuzhimanna, Malappuram",
    icon: <Globe2 className="h-5 w-5" aria-hidden />,
    href: MAP_LINK,
    cta: "View on map",
    external: true,
    tone: "bg-violet-50 text-violet-600",
  },
];

const FAQS = CONTACT_PAGE_SEO.faq.items;

export function ContactPage() {
  const reduce = useReducedMotion();

  useEffect(() => {
    applyDocumentSeo(PUBLIC_PAGE_SEO.contact);
  }, []);

  const fadeUp = (delay = 0) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: "-40px" },
          transition: { duration: 0.55, ease: easeOutExpo, delay },
        };

  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px]"
        style={{
          background:
            "radial-gradient(60% 60% at 50% 0%, rgba(143,202,74,0.18) 0%, rgba(143,202,74,0.06) 45%, transparent 75%)",
        }}
      />

      <section className="relative mx-auto max-w-6xl px-5 pb-10 pt-10 text-center sm:px-8 sm:pt-16 lg:px-10">
        <motion.h1
          {...fadeUp()}
          className="mx-auto max-w-3xl text-[2.1rem] font-bold leading-[1.1] tracking-tight text-[var(--mkt-ink)] sm:text-[3rem]"
        >
          {CONTACT_PAGE_SEO.h1}
        </motion.h1>
        <motion.h2
          {...fadeUp(0.05)}
          className="mx-auto mt-6 max-w-2xl text-[1.25rem] font-semibold tracking-tight text-[var(--mkt-ink)] sm:text-[1.4rem]"
        >
          {CONTACT_PAGE_SEO.bookDemo.h2}
        </motion.h2>
        <motion.p
          {...fadeUp(0.1)}
          className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-[var(--mkt-muted)] sm:text-[17px]"
        >
          {CONTACT_PAGE_SEO.bookDemo.body}
        </motion.p>
        <motion.div
          {...fadeUp(0.15)}
          className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[12.5px] font-medium text-[var(--mkt-ink)]/70"
        >
          <Pill icon={<Clock className="h-3.5 w-3.5" aria-hidden />}>{C.responseTime}</Pill>
          <Pill icon={<Phone className="h-3.5 w-3.5" aria-hidden />}>{C.hours}</Pill>
          <Pill icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden />}>
            Your details stay private
          </Pill>
        </motion.div>
        <motion.div
          {...fadeUp(0.2)}
          className="mt-6 flex flex-wrap items-center justify-center gap-3"
        >
          <a
            href="#demo-form"
            onClick={() => pushMarketingEvent("demo_request", { cta_location: "form" })}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-[var(--mkt-green)] px-5 text-[14px] font-semibold text-white transition hover:bg-[var(--mkt-green-deep)]"
          >
            Book a demo
          </a>
          <TrialSignupLink className="inline-flex h-11 items-center justify-center rounded-lg border border-[var(--mkt-line)] bg-white px-5 text-[14px] font-semibold text-[var(--mkt-ink)] transition hover:border-[var(--mkt-green)]/40">
            Start free trial
          </TrialSignupLink>
        </motion.div>
      </section>

      <ContentSectionList sections={CONTACT_PAGE_SEO.sections} />

      <section
        className="relative mx-auto max-w-6xl px-5 sm:px-8 lg:px-10"
        aria-labelledby="contact-details-heading"
      >
        <h2
          id="contact-details-heading"
          className="mb-5 text-center text-[1.35rem] font-bold tracking-tight text-[var(--mkt-ink)] sm:text-[1.5rem]"
        >
          {CONTACT_PAGE_SEO.details.h2}
        </h2>
        <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CHANNELS.map((ch, i) => (
            <motion.div key={ch.id} className="h-full min-h-0" {...fadeUp(0.05 * i)}>
              <ChannelCard channel={ch} />
            </motion.div>
          ))}
        </div>
      </section>

      <section
        id="message"
        className="relative scroll-mt-24 mx-auto mt-14 grid max-w-6xl gap-6 px-5 sm:px-8 lg:mt-20 lg:grid-cols-12 lg:gap-8 lg:px-10"
      >
        <motion.div {...fadeUp()} id="demo-form" className="scroll-mt-24 lg:col-span-7">
          <ContactForm />
        </motion.div>

        <motion.aside {...fadeUp(0.08)} className="space-y-5 lg:col-span-5">
          <div className="overflow-hidden rounded-[24px] border border-[var(--mkt-line)] bg-white shadow-[0_18px_50px_-36px_rgba(26,28,44,0.45)]">
            <div className="relative aspect-[16/10] w-full bg-[var(--mkt-soft)]">
              <iframe
                title={`Map of ${C.location}`}
                src={MAP_EMBED}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="absolute inset-0 h-full w-full border-0 grayscale-[35%]"
              />
            </div>
            <div className="flex items-start gap-3 p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--mkt-soft)] text-[var(--mkt-green-deep)]">
                <MapPin className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-[var(--mkt-ink)]">
                  Registered address
                </p>
                <p className="text-[13.5px] leading-relaxed text-[var(--mkt-muted)]">
                  {C.registeredAddress}
                </p>
                <a
                  href={MAP_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--mkt-green-deep)] hover:underline"
                >
                  Get directions <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </a>
              </div>
            </div>
          </div>

          <div className="rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 shadow-[0_18px_50px_-36px_rgba(26,28,44,0.45)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--mkt-muted)]">
              Operator
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-[var(--mkt-ink)]/80">
              {BRAND.legal.operatorNotice}
            </p>
          </div>

          <div className="rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 shadow-[0_18px_50px_-36px_rgba(26,28,44,0.45)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--mkt-muted)]">
              Working hours
            </p>
            <dl className="mt-3 space-y-2 text-[14px]">
              <HoursRow day="Monday – Saturday" time="9:30 AM – 6:30 PM" />
              <HoursRow day="Sunday & holidays" time="WhatsApp only" muted />
            </dl>
          </div>

          <div className="rounded-[24px] bg-[var(--mkt-ink)] p-5 text-white shadow-[0_18px_50px_-30px_rgba(26,28,44,0.7)]">
            <p className="text-[15px] font-semibold">Ready to try it yourself?</p>
            <p className="mt-1 text-[13px] leading-relaxed text-white/70">
              Set up your school in about a minute. Full access for 14 days, no card required.
            </p>
            <TrialSignupLink className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--mkt-green)] px-4 text-[13px] font-semibold text-white transition hover:bg-[var(--mkt-green-deep)]">
              Start free trial <ArrowRight className="h-4 w-4" aria-hidden />
            </TrialSignupLink>
          </div>
        </motion.aside>
      </section>

      <section className="relative mx-auto mt-16 max-w-3xl px-5 pb-20 sm:px-8 lg:mt-24">
        <motion.h2
          {...fadeUp()}
          className="text-center text-[1.6rem] font-bold tracking-tight text-[var(--mkt-ink)] sm:text-[2rem]"
        >
          {CONTACT_PAGE_SEO.faq.h2}
        </motion.h2>
        <motion.div {...fadeUp(0.05)}>
          <Accordion type="single" collapsible className="mt-6">
            {FAQS.map((f, i) => (
              <AccordionItem key={f.q} value={`faq-${i}`} className="border-[var(--mkt-line)]">
                <AccordionTrigger className="text-left text-[15px] font-semibold text-[var(--mkt-ink)] hover:no-underline">
                  {f.q}
                </AccordionTrigger>
                <AccordionContent className="text-[14px] leading-relaxed text-[var(--mkt-muted)]">
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </motion.div>
      </section>
    </div>
  );
}

function Pill({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mkt-line)] bg-white/80 px-3 py-1.5 shadow-sm">
      <span className="text-[var(--mkt-green-deep)]">{icon}</span>
      {children}
    </span>
  );
}

function HoursRow({ day, time, muted }: { day: string; time: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[var(--mkt-ink)]/80">{day}</dt>
      <dd
        className={cn("font-semibold", muted ? "text-[var(--mkt-muted)]" : "text-[var(--mkt-ink)]")}
      >
        {time}
      </dd>
    </div>
  );
}

function ChannelCard({ channel }: { channel: Channel }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!channel.copy) return;
    try {
      await navigator.clipboard.writeText(channel.copy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Couldn't copy — select the text instead.");
    }
  };

  return (
    <div className="group relative flex h-full min-h-[15.5rem] flex-col rounded-[22px] border border-[var(--mkt-line)] bg-white p-5 shadow-[0_18px_50px_-38px_rgba(26,28,44,0.5)] transition-all duration-300 hover:-translate-y-1 hover:border-[var(--mkt-green)]/35 hover:shadow-[0_24px_60px_-34px_rgba(107,168,50,0.45)]">
      <div className="flex items-start justify-between gap-3">
        <span className={cn("grid h-11 w-11 place-items-center rounded-xl", channel.tone)}>
          {channel.icon}
        </span>
        {channel.copy ? (
          <button
            type="button"
            onClick={copy}
            aria-label={`Copy ${channel.label.toLowerCase()}`}
            className="grid h-8 w-8 place-items-center rounded-lg text-[var(--mkt-muted)] opacity-70 transition hover:bg-[var(--mkt-soft)] hover:text-[var(--mkt-green-deep)] hover:opacity-100"
          >
            {copied ? (
              <Check className="h-4 w-4 text-[var(--mkt-green)]" aria-hidden />
            ) : (
              <Copy className="h-4 w-4" aria-hidden />
            )}
          </button>
        ) : (
          <span className="h-8 w-8 shrink-0" aria-hidden />
        )}
      </div>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--mkt-muted)]">
        {channel.label}
      </p>
      <p className="mt-1 line-clamp-2 break-words text-[17px] font-semibold leading-snug text-[var(--mkt-ink)]">
        {channel.value}
      </p>
      <p className="mt-1 line-clamp-3 flex-1 text-[12.5px] leading-relaxed text-[var(--mkt-muted)]">
        {channel.hint}
      </p>
      <a
        href={channel.href}
        target={channel.external ? "_blank" : undefined}
        rel={channel.external ? "noopener noreferrer" : undefined}
        onClick={() => {
          if (channel.id === "voice") {
            pushMarketingEvent("call_click", { cta_location: "form" });
          } else if (channel.id === "whatsapp") {
            pushMarketingEvent("whatsapp_click", { cta_location: "form" });
          }
        }}
        className="mt-auto inline-flex items-center gap-1.5 pt-4 text-[13.5px] font-semibold text-[var(--mkt-green-deep)] transition-colors hover:text-[var(--mkt-green)]"
      >
        {channel.cta}
        <ArrowRight
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </a>
    </div>
  );
}

export { ContactForm };
