import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  HelpCircle,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";

import {
  BlogDomainAuthorityCard,
  BlogDomainAuthorityCardSkeleton,
} from "./BlogDomainAuthorityCard";
import {
  SEO_GROUP_LABELS,
  type SeoCheck,
  type SeoGradeResult,
} from "./blogSeoGradeLogic";
import { BlogAiAskButton } from "./BlogAiAssistant";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface CheckGuide {
  what: string;
  where: string;
  steps: string[];
  example?: string;
}

const SEO_CHECK_GUIDES: Record<string, CheckGuide> = {
  focus_keyword: {
    what: "The main search phrase you want this article to rank for on Google.",
    where: "SEO & Metadata -> Focus Keyword",
    steps: [
      "Pick a 2–5 word phrase school owners or parents actually search.",
      "Type it into the Focus Keyword field.",
    ],
    example: "school fee receipt software",
  },
  title_keyword: {
    what: "Putting your focus keyword in the main H1 title tells Google and readers immediately what the page is about.",
    where: "Top of editor -> Blog Title",
    steps: [
      "Include your exact focus keyword naturally in the Blog Title (ideally near the start).",
      "Keep the title clear and under 65 characters.",
    ],
    example: "Online Fee Receipts vs Handwritten Receipts: What Schools Should Change",
  },
  slug: {
    what: "The URL path of your post. Short, clean, keyword-rich slugs rank and share better.",
    where: "SEO & Metadata -> URL Slug",
    steps: [
      "Use lowercase words separated by hyphens (no spaces or special characters).",
      "Keep it short (3–6 words) and include your main keyword.",
    ],
    example: "online-fee-receipts-vs-handwritten",
  },
  category: {
    what: "Categories group related posts together for readers and internal SEO structure.",
    where: "Post Details -> Category",
    steps: ["Select the most relevant category from the Category dropdown."],
  },
  meta_title: {
    what: "The blue clickable headline shown on Google search results.",
    where: "SEO & Metadata -> Meta Title",
    steps: [
      "Write a compelling 50–60 character title that includes your focus keyword.",
      "Avoid cutting off important words at the end.",
    ],
    example: "Online Fee Receipts vs Handwritten Slips for Schools | Feezo",
  },
  meta_description: {
    what: "The 2-line summary under your title on Google. A clear description increases clicks (CTR).",
    where: "SEO & Metadata -> Meta Description",
    steps: [
      "Write 120–155 characters summarizing the benefit of reading the post.",
      "Include your focus keyword once and end with a subtle reason to click.",
    ],
  },
  robots: {
    what: "Controls whether Google is allowed to index this page.",
    where: "SEO & Metadata -> Robots / Indexing",
    steps: [
      "Make sure indexing is set to 'index, follow' (do not leave noindex on a live blog).",
    ],
  },
  canonical: {
    what: "Tells Google the official URL of this post so duplicate URLs don't split ranking power.",
    where: "SEO & Metadata -> Canonical URL",
    steps: [
      "Leave it blank to use the default post URL, or enter the exact https://www.feezo.app/blog/... URL.",
    ],
  },
  word_count: {
    what: "Longer, thorough guides usually outrank thin posts because they answer every reader question.",
    where: "Content Blocks -> Content editor",
    steps: [
      "Aim for at least 900–1,200 words of practical, non-fluff advice.",
      "Add real school examples, step-by-step checklists, or a comparison table.",
    ],
  },
  intro_keyword: {
    what: "Mentioning your focus keyword in the opening paragraph confirms topic relevance immediately.",
    where: "Content Blocks -> Block 1 -> First paragraph",
    steps: [
      "Work your focus keyword naturally into the first 2–3 sentences of Block 1.",
    ],
  },
  headings: {
    what: "H2/H3 subheadings break up long text so busy readers and Google can scan the structure.",
    where: "Content Blocks -> Block Title (H2) or toolbar H2/H3",
    steps: [
      "Add at least 3–5 clear Content Blocks with descriptive H2 titles.",
      "Use question-style H2s where helpful (e.g. 'Why do handwritten receipts cause disputes?').",
    ],
  },
  internal_links: {
    what: "Links to other Feezo pages/blogs keep readers on the site and pass SEO authority.",
    where: "Content Blocks + Right Sidebar -> Internal link suggestions",
    steps: [
      "Click inside a Content Block paragraph.",
      "In the right sidebar under 'Internal link suggestions', click the Insert (↵) icon on 2–3 related Feezo pages.",
    ],
  },
  faqs: {
    what: "FAQs answer common follow-up questions and can appear directly in Google's rich results & AI answers.",
    where: "FAQs section (below Content Blocks)",
    steps: [
      "Add 3–5 real questions school admins or parents ask.",
      "Keep each answer concise (2–4 sentences).",
    ],
  },
  table: {
    what: "Comparison or summary tables make complex info easy to scan and win featured snippets.",
    where: "Content Blocks -> '+ Add table'",
    steps: [
      "Click '+ Add table' inside a relevant Content Block.",
      "Add 2–3 columns comparing options, steps, or before/after results.",
    ],
  },
  thumbnail: {
    what: "The main cover image shown on the blog card, article header, and Google Discover.",
    where: "Media -> Cover / Thumbnail image",
    steps: [
      "Upload a crisp 16:9 cover image.",
      "Fill in the Alt text field describing what's in the image.",
    ],
  },
  og_image: {
    what: "The preview image shown when someone shares your post on WhatsApp, LinkedIn, or X.",
    where: "SEO & Metadata -> OG / Social Image",
    steps: [
      "Upload a 1200×630px social preview image (or reuse your cover image).",
    ],
  },
  media: {
    what: "Visuals inside the article break up walls of text and keep readers scrolling.",
    where: "Content Blocks -> Images / Videos",
    steps: [
      "Upload at least one relevant screenshot, diagram, or photo inside a Content Block.",
      "Add descriptive alt text for every uploaded image.",
    ],
  },
  keyword_coverage: {
    what: "Using your focus keyword naturally across headings and body confirms the article stays on topic.",
    where: "Content Blocks -> Titles & Content",
    steps: [
      "Include the focus keyword in 1–2 H2 headings and a few times naturally in the body.",
      "Don't stuff it — use natural variations too.",
    ],
  },
  readability_flesch: {
    what: "Measures how easy the text is to read. A Flesch score of 60+ is ideal for busy school staff.",
    where: "Content Blocks -> Content editor",
    steps: [
      "Replace long, complex words with everyday words (e.g. 'use' instead of 'utilize').",
      "Split long sentences into two shorter ones.",
    ],
  },
  sentence_length: {
    what: "Short sentences (under 20 words) are much easier to read on mobile screens.",
    where: "Content Blocks -> Content editor",
    steps: [
      "Scan for sentences spanning 3+ lines and split them at 'and', 'which', or 'because'.",
      "Aim for 75%+ of sentences to stay at or under 20 words.",
    ],
  },
  paragraph_length: {
    what: "Short paragraphs (2–4 lines) prevent 'walls of text' and reduce bounce rate.",
    where: "Content Blocks -> Content editor",
    steps: [
      "Press Enter to split any paragraph longer than 4 lines into two smaller paragraphs.",
      "Use bullet lists for 3 or more items.",
    ],
  },
  transition_words: {
    what: "Transition words connect ideas smoothly so readers flow from one sentence to the next. Aim for ~30% of sentences to include one.",
    where: "Content Blocks -> Content editor (any paragraph)",
    steps: [
      "Read through your paragraphs and add natural connectors at the start or middle of sentences.",
      "For contrast: use 'However,', 'Instead,', 'On the other hand,', 'Yet'.",
      "For cause & effect: use 'Therefore,', 'As a result,', 'Because of this,', 'So'.",
      "For sequence & examples: use 'First,', 'Next,', 'Finally,', 'For example,', 'In addition,'.",
    ],
    example:
      "Before: 'Handwritten slips get lost. Month-end tallying takes days.' -> After: 'Handwritten slips often get lost. As a result, month-end tallying takes days.'",
  },
  subheading_distribution: {
    what: "Adding an H2/H3 subheading every 150–300 words keeps long sections scannable.",
    where: "Content Blocks -> Add a new Block or use H2/H3 in toolbar",
    steps: [
      "If a section runs over 300 words without a heading, split it into a new Content Block or insert an H3 subheading.",
    ],
  },
  image_alts: {
    what: "Alt text describes images for visually impaired readers and helps images rank in Google Images.",
    where: "Cover image & Content Blocks -> Image alt text input",
    steps: [
      "Write a short, clear description (5–12 words) of what each image shows.",
    ],
  },
  conversion_cta: {
    what: "A Call-to-Action button or lead form turns blog readers into demo bookings.",
    where: "Content Blocks -> Call-to-action buttons ('+ Add CTA') or Lead Capture Form",
    steps: [
      "Add a CTA button (e.g. 'Book a Demo') linking to /signup/school or WhatsApp, or enable the Lead Capture Form.",
    ],
  },
  team_lead_capture: {
    what: "Captures school name + phone/email so the sales team gets qualified leads directly from the blog.",
    where: "Lead Capture Form settings",
    steps: [
      "Enable the Lead Capture Form and make sure both School Name and Phone/Email fields are active.",
    ],
  },
};

type Props = {
  grade: SeoGradeResult;
  published: boolean;
  className?: string;
  /** Sticky right-rail layout for the blog editor */
  variant?: "inline" | "sidebar";
};

export function BlogOnPageSeoPanelSkeleton({
  className,
  variant = "sidebar",
}: {
  className?: string;
  variant?: "inline" | "sidebar";
}) {
  const sidebar = variant === "sidebar";
  return (
    <div
      className={cn(
        "space-y-4",
        sidebar &&
          "rounded-[1.75rem] border border-[#E8E8E8] bg-gradient-to-b from-white to-[#F7F8FA] p-4 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.45)]",
        className,
      )}
      aria-busy="true"
      aria-label="Loading SEO grader"
    >
      {sidebar ? (
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] pb-3">
          <div className="space-y-2">
            <Skeleton className="h-2.5 w-20 rounded-full bg-black/[0.06]" />
            <Skeleton className="h-4 w-36 rounded-full bg-black/[0.08]" />
          </div>
          <Skeleton className="h-11 w-11 rounded-2xl bg-amber-100/80" />
        </div>
      ) : null}

      <BlogDomainAuthorityCardSkeleton compact={sidebar} />

      <div className="rounded-2xl border border-[#E5E5E5] bg-[#0B1220] p-4">
        <div className={cn("flex flex-col gap-4", !sidebar && "sm:flex-row sm:items-center")}>
          <Skeleton className="mx-auto h-24 w-24 rounded-full bg-white/10 sm:mx-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-28 rounded-full bg-white/10" />
            <Skeleton className="h-4 w-48 rounded-full bg-white/12" />
            <Skeleton className="h-3 w-40 rounded-full bg-white/8" />
          </div>
        </div>
      </div>

      <div className="space-y-2 rounded-2xl border border-amber-200/70 bg-amber-50/70 p-3">
        <Skeleton className="h-3 w-36 rounded-full bg-amber-200/70" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex gap-2">
            <Skeleton className="mt-0.5 h-4 w-4 rounded-full bg-amber-200/80" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-[66%] rounded-full bg-amber-200/60" />
              <Skeleton className="h-3 w-full rounded-full bg-amber-100/80" />
            </div>
          </div>
        ))}
      </div>

      <div className={cn("grid gap-3", !sidebar && "sm:grid-cols-2")}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="space-y-2.5 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-3"
          >
            <Skeleton className="h-2.5 w-20 rounded-full bg-black/[0.06]" />
            {Array.from({ length: 3 }).map((_, j) => (
              <div key={j} className="flex gap-2">
                <Skeleton className="h-4 w-4 rounded-full bg-black/[0.06]" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-[75%] rounded-full bg-black/[0.07]" />
                  <Skeleton className="h-2.5 w-full rounded-full bg-black/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: SeoCheck["status"] }) {
  if (status === "pass") {
    return <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />;
  }
  if (status === "warn") {
    return <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />;
  }
  return <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />;
}

function ringColor(tone: SeoGradeResult["tone"]) {
  switch (tone) {
    case "excellent":
      return "#059669";
    case "good":
      return "#0F766E";
    case "needs_work":
      return "#D97706";
    default:
      return "#DC2626";
  }
}

export function BlogOnPageSeoPanel({
  grade,
  published,
  className,
  variant = "inline",
}: Props) {
  const sidebar = variant === "sidebar";
  const [openFixes, setOpenFixes] = useState<Record<string, boolean>>({});

  const toggleFix = (id: string) =>
    setOpenFixes((prev) => ({ ...prev, [id]: !prev[id] }));

  const groups = (
    ["essentials", "onpage", "content", "readability", "trust"] as const
  ).map((group) => ({
    group,
    label: SEO_GROUP_LABELS[group],
    items: grade.checks.filter((c) => c.group === group),
  }));

  const challenges = grade.checks
    .filter((c) => c.status !== "pass" && c.fix)
    .sort((a, b) => {
      if (a.status === b.status) return 0;
      return a.status === "fail" ? -1 : 1;
    })
    .slice(0, sidebar ? 8 : 5);

  const circumference = 2 * Math.PI * 42;
  const offset = circumference - (grade.score / 100) * circumference;
  const color = ringColor(grade.tone);

  return (
    <TooltipProvider delayDuration={150}>
      <div
        className={cn(
          "space-y-4",
          sidebar &&
            "rounded-[1.75rem] border border-[#E8E8E8] bg-gradient-to-b from-white to-[#F7F8FA] p-4 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.45)]",
          className,
        )}
      >
        {sidebar ? (
          <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-black/35">
                Live grader
              </p>
              <p className="mt-1 text-[16px] font-semibold tracking-tight text-black">
                Score & challenges
              </p>
            </div>
            <div
              className={cn(
                "flex h-11 min-w-11 flex-col items-center justify-center rounded-2xl px-2.5",
                grade.tone === "excellent" && "bg-emerald-50 text-emerald-800",
                grade.tone === "good" && "bg-teal-50 text-teal-800",
                grade.tone === "needs_work" && "bg-amber-50 text-amber-900",
                grade.tone === "critical" && "bg-red-50 text-red-800",
              )}
            >
              <span className="text-[15px] font-bold tabular-nums leading-none">
                {grade.score}
              </span>
              <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wide opacity-70">
                /100
              </span>
            </div>
          </div>
        ) : null}

        <BlogDomainAuthorityCard compact={sidebar} />

        <div
          className={cn(
            "flex flex-col gap-4 rounded-2xl border border-[#E5E5E5] bg-[#0B1220] p-4 text-white",
            !sidebar && "sm:flex-row sm:items-center sm:gap-5",
          )}
        >
          <div
            className={cn(
              "relative mx-auto shrink-0",
              sidebar ? "h-24 w-24" : "h-28 w-28 sm:mx-0",
            )}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="8"
              />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke={color}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="transition-[stroke-dashoffset] duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={cn(
                  "font-bold tabular-nums leading-none",
                  sidebar ? "text-2xl" : "text-3xl",
                )}
              >
                {grade.score}
              </span>
              <span className="mt-1 text-[10px] uppercase tracking-[0.14em] text-white/50">
                SEO
              </span>
            </div>
          </div>

          <div
            className={cn(
              "min-w-0 flex-1",
              sidebar ? "text-center" : "text-center sm:text-left",
            )}
          >
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white/80">
              <Sparkles className="h-3.5 w-3.5 text-[#8fca4a]" />
              On-page grader
            </div>
            <p className="mt-2 text-[15px] font-semibold leading-snug sm:text-[17px]">
              {grade.label}
            </p>
            <p className="mt-1 text-[12px] text-white/60 sm:text-[13px]">
              {grade.passCount} pass · {grade.warnCount} warn · {grade.failCount}{" "}
              fail
              {grade.keyword ? (
                <>
                  {" "}
                  · targeting{" "}
                  <span className="font-medium text-white/90">
                    “{grade.keyword}”
                  </span>
                </>
              ) : null}
              {" · "}
              Flesch{" "}
              <span
                className={
                  grade.fleschScore >= 60 ? "text-emerald-300" : "text-amber-200"
                }
              >
                {grade.fleschScore}
              </span>
            </p>
            {published && grade.score < 75 ? (
              <p className="mt-2 inline-flex items-start gap-1.5 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-left text-[12px] text-amber-100">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Published with a weak score — fix warnings to lift CTR/rankings.
              </p>
            ) : null}
            {grade.failCount > 0 ? (
              <p className="mt-2 inline-flex items-start gap-1.5 rounded-xl bg-red-500/15 px-2.5 py-1.5 text-left text-[12px] text-red-100">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {published
                  ? "Publish blocked — save still works as a draft until fails are fixed."
                  : "Draft save is allowed. Fix failing checks before publishing."}
              </p>
            ) : null}
          </div>
        </div>

        {challenges.length > 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-900/70">
              Challenges · how to fix
            </p>
            <ol className="mt-2 space-y-2.5">
              {challenges.map((item, idx) => {
                const guide = SEO_CHECK_GUIDES[item.id];
                return (
                  <li key={item.id} className="flex gap-2 text-[12px] leading-snug">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-200/80 text-[10px] font-bold text-amber-950">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-amber-950">
                        {item.label}
                        <span className="ml-1.5 font-medium text-amber-800/70">
                          ({item.status})
                        </span>
                      </p>
                      <p className="text-amber-900/80">{item.fix}</p>
                      {guide ? (
                        <p className="mt-0.5 text-[11px] text-amber-900/65">
                          <span className="font-semibold">Where:</span> {guide.where}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-[12px] text-emerald-900/80">
            No open challenges — keep keyword, links, and FAQs sharp as you edit.
          </div>
        )}

        <div className={cn("grid gap-3", !sidebar && "sm:grid-cols-2")}>
          {groups.map(({ group, label, items }) => (
            <div
              key={group}
              className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-3"
            >
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-black/45">
                {label}
              </p>
              <ul className="space-y-2.5">
                {items.map((item) => {
                  const guide = SEO_CHECK_GUIDES[item.id];
                  const hasFixDetails = Boolean(guide || item.fix);
                  const isOpen = Boolean(openFixes[item.id]);

                  return (
                    <li
                      key={item.id}
                      className={cn(
                        "rounded-xl px-2 py-1.5 transition-colors",
                        item.status === "warn" && "bg-amber-50/70 border border-amber-200/70",
                        item.status === "fail" && "bg-red-50/70 border border-red-200/70",
                      )}
                    >
                      <div className="flex items-start gap-2">
                        <StatusIcon status={item.status} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <p className="text-[13px] font-medium text-black/85">
                              {item.label}
                            </p>
                            {guide ? (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    aria-label={`What is ${item.label}?`}
                                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-black/35 hover:text-black/70"
                                  >
                                    <HelpCircle className="h-3.5 w-3.5" />
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent side="left" className="max-w-xs space-y-1.5 text-xs">
                                  <p className="font-semibold">{item.label}</p>
                                  <p className="text-muted-foreground">{guide.what}</p>
                                  <p className="text-[11px]">
                                    <span className="font-semibold">Where:</span> {guide.where}
                                  </p>
                                </TooltipContent>
                              </Tooltip>
                            ) : null}
                          </div>
                          <p className="text-[12px] leading-snug text-black/55">
                            {item.message}
                          </p>

                          {hasFixDetails && item.status !== "pass" ? (
                            <button
                              type="button"
                              onClick={() => toggleFix(item.id)}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline"
                            >
                              <span>{isOpen ? "Hide steps" : "How to fix"}</span>
                              <ChevronDown
                                className={cn(
                                  "h-3 w-3 transition-transform",
                                  isOpen && "rotate-180",
                                )}
                              />
                            </button>
                          ) : null}

                          {isOpen && guide ? (
                            <div className="mt-1.5 space-y-1.5 rounded-lg border border-black/10 bg-white p-2.5 text-[11px] leading-relaxed text-black/75">
                              <p>
                                <span className="font-semibold text-black">What: </span>
                                {guide.what}
                              </p>
                              <p>
                                <span className="font-semibold text-black">Where: </span>
                                {guide.where}
                              </p>
                              {item.fix ? (
                                <p className="text-amber-900">
                                  <span className="font-semibold">Issue: </span>
                                  {item.fix}
                                </p>
                              ) : null}
                              <div>
                                <p className="font-semibold text-black">Steps to fix:</p>
                                <ol className="mt-0.5 list-decimal space-y-0.5 pl-4">
                                  {guide.steps.map((step, i) => (
                                    <li key={i}>{step}</li>
                                  ))}
                                </ol>
                              </div>
                              {guide.example ? (
                                <p className="rounded bg-black/[0.04] px-2 py-1 text-[10.5px] text-black/70">
                                  <span className="font-semibold text-black">Example: </span>
                                  {guide.example}
                                </p>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-start gap-2 rounded-xl border border-dashed border-[#D4D4D4] bg-white px-3 py-2.5 text-[12px] text-black/55">
          <CircleHelp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-black/35" />
          <p className="min-w-0 flex-1 leading-relaxed">
            After publish, monitors cover HTTP, sitemap, IndexNow, and GSC —{" "}
            <Link
              to="/super-admin/blogs/seo"
              className="font-semibold text-[#0F766E] underline-offset-2 hover:underline"
            >
              Blog SEO Checks
            </Link>
            .
          </p>
          <BlogAiAskButton
            prompt="Explain this post's on-page SEO score and the next fix I should make."
            label="Ask Blog AI"
          />
        </div>
      </div>
    </TooltipProvider>
  );
}
