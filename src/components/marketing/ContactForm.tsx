import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { TrialSignupLink } from "@/components/marketing/TrialSignupLink";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { ApiError } from "@/lib/api/client";
import {
  CONTACT_TOPICS,
  INSTITUTE_TYPES,
  PHONE_COUNTRY_CODES,
  apiSubmitContact,
  type ContactTopic,
  type InstituteType,
} from "@/lib/api/contact";
import { useAuth } from "@/lib/auth-context";
import { BRAND } from "@/lib/brand";
import { pushMarketingEvent } from "@/lib/seo/analytics";
import { CONTACT_PAGE_SEO } from "@/lib/seo/marketing-pages-content";
import { cn } from "@/lib/utils";

const C = BRAND.contact;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function whatsappUrl(text: string): string {
  return `https://wa.me/${C.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

type FormState = {
  topic: ContactTopic;
  name: string;
  email: string;
  phoneCountry: string;
  phone: string;
  school: string;
  instituteType: InstituteType;
  message: string;
  website: string;
};
type FormErrors = Partial<Record<keyof FormState, string>>;

const inputClass =
  "h-12 w-full rounded-xl border bg-white px-4 text-[14.5px] text-[var(--mkt-ink)] outline-none transition-[border-color,box-shadow] placeholder:text-black/35 focus:border-[var(--mkt-green)] focus:ring-4 focus:ring-[var(--mkt-green)]/15";

const selectTriggerClass =
  "h-12 rounded-xl border border-[var(--mkt-line)] bg-white px-3 text-[14.5px] text-[var(--mkt-ink)] shadow-none focus:border-[var(--mkt-green)] focus:ring-4 focus:ring-[var(--mkt-green)]/15 focus:ring-offset-0 data-[placeholder]:text-black/35";

const selectContentClass =
  "z-[130] rounded-xl border border-[var(--mkt-line)] bg-white p-1.5 text-[var(--mkt-ink)] shadow-[0_18px_48px_-18px_rgba(26,28,44,0.45)]";

const selectItemClass =
  "cursor-pointer rounded-lg py-2.5 pl-3 pr-8 text-[14px] focus:bg-[var(--mkt-soft)] focus:text-[var(--mkt-ink)] data-[state=checked]:bg-[var(--mkt-soft)] data-[state=checked]:font-semibold";

function composePhone(country: string, local: string): string {
  const digits = local.replace(/[^\d]/g, "");
  if (!digits) return "";
  return `${country}${digits}`;
}

export function ContactForm({ compact = false }: { compact?: boolean }) {
  const { session } = useAuth();
  const startedAt = useRef(Date.now());
  const [form, setForm] = useState<FormState>(() => ({
    topic: "demo",
    name: session?.displayName ?? "",
    email: session?.email ?? "",
    phoneCountry: "+91",
    phone: "",
    school: session?.tenantName ?? "",
    instituteType: "school",
    message: "",
    website: "",
  }));
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [done, setDone] = useState<{ reference: string } | null>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
    setServerError(null);
  };

  const topicLabel = CONTACT_TOPICS.find((t) => t.id === form.topic)?.label ?? "Enquiry";
  const whatsappDraft = () =>
    whatsappUrl(
      [
        `Hi Feezo team — ${topicLabel}.`,
        form.name && `Name: ${form.name}`,
        form.school && `School: ${form.school}`,
        form.instituteType && `Institute: ${form.instituteType}`,
        form.message,
      ]
        .filter(Boolean)
        .join("\n"),
    );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const e: FormErrors = {};
    if (!form.name.trim()) e.name = "Please tell us your name";
    if (!form.school.trim()) e.school = "Please enter your school or academy name";
    if (!EMAIL_RE.test(form.email.trim())) e.email = "Enter a valid email";
    if (!form.phone.trim()) e.phone = "Enter a phone number";
    else if (!/^\d{6,15}$/.test(form.phone.replace(/[^\d]/g, ""))) {
      e.phone = "Enter a valid phone number";
    }
    setErrors(e);
    const first = (["name", "school", "email", "phone"] as const).find((k) => e[k]);
    if (first) {
      document.getElementById(`contact-${first}`)?.focus();
      return;
    }

    setSubmitting(true);
    setServerError(null);
    try {
      const res = await apiSubmitContact({
        topic: form.topic,
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: composePhone(form.phoneCountry, form.phone) || undefined,
        school: form.school.trim() || undefined,
        instituteType: form.instituteType,
        message: form.message.trim() || `Demo / trial request · ${form.instituteType}`,
        website: form.website,
        elapsedMs: Date.now() - startedAt.current,
        page: typeof window !== "undefined" ? window.location.pathname : undefined,
        leadSource: compact ? "home_demo" : "contact",
      });
      // Show success immediately — confirmation mail is sent in the background.
      setDone({ reference: res.reference });
      // Only form success maps to GA4 generate_lead (demo clicks use select_content).
      pushMarketingEvent("lead_form_submit", {
        cta_location: "form",
        topic: form.topic,
        lead_type: form.topic === "demo" ? "demo" : form.topic,
        method: "form",
      });
    } catch (err) {
      setServerError(
        err instanceof ApiError && err.status < 500
          ? err.message
          : "We couldn't send your message right now.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-[28px] border border-[var(--mkt-line)] bg-white px-6 py-14 text-center shadow-[0_24px_60px_-40px_rgba(26,28,44,0.5)]">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--mkt-soft)]">
          <CheckCircle2 className="h-7 w-7 text-[var(--mkt-green)]" aria-hidden />
        </span>
        <h2 className="mt-4 text-[1.4rem] font-bold text-[var(--mkt-ink)]">Message sent</h2>
        <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-[var(--mkt-muted)]">
          Thanks {form.name.split(" ")[0]} — we've emailed a confirmation to{" "}
          <span className="font-semibold text-[var(--mkt-ink)]">{form.email}</span>.{" "}
          {C.responseTime}.
        </p>
        {done.reference ? (
          <p className="mt-4 rounded-full bg-[var(--mkt-soft)] px-3 py-1 text-[12.5px] font-semibold text-[var(--mkt-green-deep)]">
            Reference {done.reference}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <a
            href={whatsappUrl(`Hi Feezo team, following up on ${done.reference || "my enquiry"}.`)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => pushMarketingEvent("whatsapp_click", { cta_location: "form" })}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--mkt-line)] px-4 text-[13px] font-semibold text-[var(--mkt-ink)] hover:border-[var(--mkt-green)]/40"
          >
            <WhatsAppIcon className="h-4 w-4" /> Need it sooner?
          </a>
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--mkt-green)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--mkt-green-deep)]"
          >
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      autoComplete="on"
      className="relative rounded-[28px] border border-[var(--mkt-line)] bg-white p-5 shadow-[0_24px_60px_-40px_rgba(26,28,44,0.5)] sm:p-8"
    >
      <h2 className="text-[1.35rem] font-bold tracking-tight text-[var(--mkt-ink)] sm:text-[1.6rem]">
        {compact ? "Request a demo" : CONTACT_PAGE_SEO.form.h2}
      </h2>
      <p className="mt-1 text-[14px] text-[var(--mkt-muted)]">
        Tell us a little about your school and we'll get back with the right person.
      </p>

      {!compact ? (
        <fieldset className="mt-6">
          <legend className="mb-2 text-[12.5px] font-semibold text-[var(--mkt-ink)]/80">
            What can we help with?
          </legend>
          <div role="radiogroup" className="flex flex-wrap gap-2">
            {CONTACT_TOPICS.map((t) => {
              const on = form.topic === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set("topic", t.id)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
                    on
                      ? "border-[var(--mkt-green)] bg-[var(--mkt-soft)] text-[var(--mkt-ink)]"
                      : "border-[var(--mkt-line)] bg-white text-[var(--mkt-ink)]/70 hover:border-[var(--mkt-green)]/40",
                  )}
                >
                  {on ? <Check className="h-3.5 w-3.5 text-[var(--mkt-green)]" aria-hidden /> : null}
                  {t.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <FormField id="contact-name" label="Your name" required error={errors.name}>
          <input
            id="contact-name"
            name="name"
            autoComplete="name"
            className={cn(inputClass, errors.name ? "border-red-300" : "border-[var(--mkt-line)]")}
            placeholder="Full name"
            value={form.name}
            maxLength={120}
            onChange={(e) => set("name", e.target.value)}
          />
        </FormField>
        <FormField id="contact-school" label="School / academy name" required error={errors.school}>
          <input
            id="contact-school"
            name="organization"
            autoComplete="organization"
            className={cn(inputClass, errors.school ? "border-red-300" : "border-[var(--mkt-line)]")}
            placeholder="School or academy name"
            value={form.school}
            maxLength={200}
            onChange={(e) => set("school", e.target.value)}
          />
        </FormField>
        <FormField id="contact-instituteType" label="Institute type" required>
          <Select
            value={form.instituteType}
            onValueChange={(value) => set("instituteType", value as InstituteType)}
          >
            <SelectTrigger
              id="contact-instituteType"
              className={cn(selectTriggerClass, "w-full")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className={selectContentClass} position="popper">
              {INSTITUTE_TYPES.map((t) => (
                <SelectItem key={t.id} value={t.id} className={selectItemClass}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="contact-email" label="Email" required error={errors.email}>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            className={cn(inputClass, errors.email ? "border-red-300" : "border-[var(--mkt-line)]")}
            placeholder="you@school.edu"
            value={form.email}
            maxLength={255}
            onChange={(e) => set("email", e.target.value)}
          />
        </FormField>
        <FormField
          id="contact-phone"
          label="Phone / WhatsApp"
          required
          error={errors.phone}
          className="sm:col-span-2"
        >
          <div className="flex w-full min-w-0 items-stretch gap-2">
            <Select
              value={form.phoneCountry}
              onValueChange={(value) => set("phoneCountry", value)}
            >
              <SelectTrigger
                aria-label="Country code"
                className={cn(
                  selectTriggerClass,
                  "w-[6.75rem] max-w-[6.75rem] shrink-0 grow-0 gap-1 px-2.5 tabular-nums [&>span]:min-w-0 [&>span]:flex-1 [&>span]:truncate [&>span]:text-left",
                )}
              >
                <SelectValue placeholder="+91" />
              </SelectTrigger>
              <SelectContent
                className={cn(selectContentClass, "min-w-[10rem]")}
                position="popper"
                align="start"
              >
                {PHONE_COUNTRY_CODES.map((c) => (
                  <SelectItem key={c.code} value={c.code} className={selectItemClass}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input
              id="contact-phone"
              name="tel"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              className={cn(
                inputClass,
                "w-auto min-w-0 flex-1 basis-0 px-3 tracking-wide tabular-nums sm:px-4",
                errors.phone ? "border-red-300" : "border-[var(--mkt-line)]",
              )}
              placeholder="98765 43210"
              value={form.phone}
              maxLength={15}
              onChange={(e) => set("phone", e.target.value)}
            />
          </div>
        </FormField>
      </div>

      <div className="mt-4">
        <FormField id="contact-message" label="Message" error={errors.message}>
          <textarea
            id="contact-message"
            name="message"
            rows={5}
            maxLength={4000}
            className={cn(
              inputClass,
              "h-auto min-h-[132px] resize-y py-3",
              errors.message ? "border-red-300" : "border-[var(--mkt-line)]",
            )}
            placeholder={
              form.topic === "demo"
                ? "Number of students, branches, and a good time for a call…"
                : "How can we help?"
            }
            value={form.message}
            onChange={(e) => set("message", e.target.value)}
          />
        </FormField>
        <p className="mt-1 text-right text-[11px] text-[var(--mkt-muted)]">
          {form.message.length}/4000
        </p>
      </div>

      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={(e) => set("website", e.target.value)}
        />
      </div>

      {serverError ? (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{serverError}</span>
          <a
            href={whatsappDraft()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
          >
            <WhatsAppIcon className="h-4 w-4" /> Send on WhatsApp instead
          </a>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12px] leading-relaxed text-[var(--mkt-muted)]">
          By sending, you agree to our{" "}
          <a href={BRAND.legal.privacyPath} className="underline hover:text-[var(--mkt-ink)]">
            Privacy Policy
          </a>
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--mkt-green)] px-6 text-[14.5px] font-semibold text-white shadow-[0_12px_28px_-14px_rgba(107,168,50,0.7)] transition-all hover:-translate-y-0.5 hover:bg-[var(--mkt-green-deep)] disabled:translate-y-0 disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Sending…
            </>
          ) : (
            <>
              Send message <ArrowRight className="h-4 w-4" aria-hidden />
            </>
          )}
        </button>
      </div>
    </form>
  );
}

function FormField({
  id,
  label,
  required,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[12.5px] font-semibold text-[var(--mkt-ink)]/80"
      >
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-[12px] text-red-500" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
