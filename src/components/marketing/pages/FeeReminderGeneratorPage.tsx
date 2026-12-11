import { ArrowRight, Check, Copy, Mail, MessageCircle, Smartphone, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

import {
  MarketingCtaBand,
  MarketingPageBody,
  MarketingPageChrome,
  MarketingPageH2,
  MarketingPageHero,
  MarketingPageSection,
  MarketingSeoBreadcrumbs,
  SectionReveal,
} from "@/components/marketing/MarketingPageChrome";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  buildFeeReminderMessage,
  FEE_REMINDER_TOOL_FAQS,
  FEE_REMINDER_TOOL_META,
  FEE_REMINDER_TOOL_SEO,
  type ReminderChannel,
  type ReminderTone,
  type ReminderVariables,
} from "@/lib/seo/fee-reminder-tool";

const TONES: { id: ReminderTone; label: string; hint: string }[] = [
  { id: "polite", label: "Polite", hint: "Before due date" },
  { id: "firm", label: "Firm", hint: "After due date" },
  { id: "final", label: "Final Notice", hint: "Overdue escalation" },
];

const CHANNELS: { id: ReminderChannel; label: string; icon: typeof MessageCircle }[] = [
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { id: "sms", label: "SMS", icon: Smartphone },
  { id: "email", label: "Email", icon: Mail },
];

export function FeeReminderGeneratorPage() {
  const [tone, setTone] = useState<ReminderTone>("polite");
  const [channel, setChannel] = useState<ReminderChannel>("whatsapp");
  const [copied, setCopied] = useState(false);
  const [vars, setVars] = useState<ReminderVariables>({
    schoolName: "Green Valley Public School",
    parentName: "Mr. Ramesh",
    studentName: "Aarav",
    className: "Class 6A",
    amount: "₹2,500",
    dueDate: "10 Jan 2027",
    lateFee: "",
    payLink: "",
  });

  const generated = useMemo(
    () => buildFeeReminderMessage(tone, channel, vars),
    [channel, tone, vars],
  );

  const fullCopyText = generated.subject
    ? `Subject: ${generated.subject}\n\n${generated.body}`
    : generated.body;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(fullCopyText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <MarketingPageChrome seo={FEE_REMINDER_TOOL_SEO}>
      <MarketingSeoBreadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: FEE_REMINDER_TOOL_META.crumb },
        ]}
      />

      <MarketingPageHero
        eyebrow="Free School Office Tool"
        title={FEE_REMINDER_TOOL_META.h1}
        lead={FEE_REMINDER_TOOL_META.lead}
        speakableLead
        compactTop
      />

      <MarketingPageSection soft>
        <SectionReveal>
          <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
            <div className="rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 sm:p-6">
              <div>
                <p className="text-[12.5px] font-bold uppercase tracking-wide text-[var(--mkt-muted)]">
                  1. Choose Channel
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {CHANNELS.map((item) => {
                    const Icon = item.icon;
                    const active = channel === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setChannel(item.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[13.5px] font-semibold transition ${
                          active
                            ? "border-[var(--mkt-green)] bg-[var(--mkt-soft)] text-[var(--mkt-green-deep)]"
                            : "border-[var(--mkt-line)] bg-white text-[var(--mkt-ink)] hover:border-[var(--mkt-green)]/40"
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5">
                <p className="text-[12.5px] font-bold uppercase tracking-wide text-[var(--mkt-muted)]">
                  2. Choose Tone
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {TONES.map((item) => {
                    const active = tone === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTone(item.id)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? "border-[var(--mkt-green)] bg-[var(--mkt-soft)] text-[var(--mkt-green-deep)]"
                            : "border-[var(--mkt-line)] bg-white text-[var(--mkt-ink)] hover:border-[var(--mkt-green)]/40"
                        }`}
                      >
                        <span className="block text-[13.5px] font-semibold">{item.label}</span>
                        <span className="block text-[11px] text-[var(--mkt-muted)]">{item.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5">
                <p className="text-[12.5px] font-bold uppercase tracking-wide text-[var(--mkt-muted)]">
                  3. Customise Details
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ["schoolName", "School / Academy Name", "e.g. Green Valley School"],
                      ["parentName", "Parent Name", "e.g. Mr. Ramesh"],
                      ["studentName", "Student Name", "e.g. Aarav"],
                      ["className", "Class / Batch (optional)", "e.g. Class 6A"],
                      ["amount", "Pending Amount", "e.g. ₹2,500"],
                      ["dueDate", "Due Date", "e.g. 10 Jan 2027"],
                      ["lateFee", "Late Fee (optional)", "e.g. ₹100"],
                      ["payLink", "UPI / Pay Link (optional)", "https://..."],
                    ] as const
                  ).map(([field, label, placeholder]) => (
                    <label key={field} className="block">
                      <span className="text-[12px] font-semibold text-[var(--mkt-ink)]">
                        {label}
                      </span>
                      <input
                        type="text"
                        value={vars[field]}
                        onChange={(e) => setVars((prev) => ({ ...prev, [field]: e.target.value }))}
                        placeholder={placeholder}
                        className="mt-1 h-10 w-full rounded-lg border border-[var(--mkt-line)] bg-white px-3 text-[13.5px] text-[var(--mkt-ink)] focus:border-[var(--mkt-green)] focus:outline-none"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-[24px] border border-[var(--mkt-line)] bg-white p-5 sm:p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-bold uppercase tracking-wide text-[var(--mkt-green-deep)]">
                    Ready-to-Send {channel.toUpperCase()} Message
                  </p>
                  <span className="text-[12px] text-[var(--mkt-muted)]">
                    {generated.body.length} chars
                    {channel === "sms"
                      ? ` · ${Math.max(1, Math.ceil(generated.body.length / 160))} SMS`
                      : ""}
                  </span>
                </div>

                {generated.subject ? (
                  <div className="mt-3 rounded-xl border border-[var(--mkt-line)] bg-[var(--mkt-soft)]/35 px-3.5 py-2 text-[13px]">
                    <span className="font-semibold text-[var(--mkt-muted)]">Subject: </span>
                    <span className="font-semibold text-[var(--mkt-ink)]">{generated.subject}</span>
                  </div>
                ) : null}

                <pre className="mt-3 whitespace-pre-wrap rounded-2xl border border-[var(--mkt-line)] bg-[#f8faf7] p-4 font-sans text-[14px] leading-relaxed text-[var(--mkt-ink)]">
                  {generated.body}
                </pre>
              </div>

              <div className="mt-5 space-y-3">
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--mkt-green)] px-4 text-[14px] font-semibold text-white transition hover:bg-[var(--mkt-green-deep)]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden />
                        Copied to clipboard
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" aria-hidden />
                        Copy message
                      </>
                    )}
                  </button>
                  {channel === "whatsapp" ? (
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(generated.body)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--mkt-line)] bg-white px-4 text-[14px] font-semibold text-[var(--mkt-ink)] transition hover:border-[var(--mkt-green)]/40"
                    >
                      <MessageCircle className="h-4 w-4 text-[var(--mkt-green-deep)]" aria-hidden />
                      Open in WhatsApp
                    </a>
                  ) : null}
                </div>

                <div className="rounded-2xl border border-[var(--mkt-green)]/30 bg-[var(--mkt-soft)]/55 p-4">
                  <div className="flex items-start gap-2.5">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mkt-green-deep)]" aria-hidden />
                    <div className="text-[13px] leading-relaxed text-[var(--mkt-ink)]">
                      <strong>Tired of copy-pasting for 300+ parents?</strong> Feezo sends
                      personalised WhatsApp fee reminders with Cashfree UPI pay links in one click
                      and issues numbered PDF receipts automatically.{" "}
                      <a
                        href="/features/school-fee-management"
                        className="font-semibold text-[var(--mkt-green-deep)] underline"
                      >
                        See how Feezo automates it →
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection>
        <SectionReveal>
          <div className="mx-auto max-w-2xl">
            <MarketingPageH2 className="text-center">
              Frequently asked questions about fee reminder messages
            </MarketingPageH2>
            <MarketingPageBody className="mx-auto text-center">
              Best practices for sending polite, effective fee due notices to parents on WhatsApp,
              SMS and Email.
            </MarketingPageBody>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {FEE_REMINDER_TOOL_FAQS.map((item, index) => (
                <AccordionItem
                  key={item.q}
                  value={`faq-${index}`}
                  className="border-[var(--mkt-line)]"
                >
                  <AccordionTrigger className="text-left text-[15px] font-semibold text-[var(--mkt-ink)] hover:no-underline">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-[15px] leading-relaxed text-[var(--mkt-muted)]">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </SectionReveal>
      </MarketingPageSection>

      <MarketingPageSection soft>
        <MarketingCtaBand
          title="Automate WhatsApp fee reminders & UPI collection"
          body="Start a free 14-day Feezo trial to send one-click reminders with live balances and instant online receipts."
          location="features"
        />
        <nav className="mt-8 flex flex-wrap justify-center gap-2" aria-label="Related pages">
          {[
            { href: "/features/school-fee-management", label: "Automated Fee Collection" },
            { href: "/features/school-accounting", label: "School Accounting & Audit" },
            { href: "/solutions/kerala-schools", label: "Solutions for Kerala Schools" },
            { href: "/blog/fee-reminder-messages-that-get-parents-to-pay", label: "Fee Reminder Playbook" },
          ].map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mkt-line)] bg-white px-3.5 py-2 text-[13px] font-semibold text-[var(--mkt-ink)] transition hover:border-[var(--mkt-green)]/40 hover:text-[var(--mkt-green-deep)]"
            >
              {link.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          ))}
        </nav>
      </MarketingPageSection>
    </MarketingPageChrome>
  );
}
