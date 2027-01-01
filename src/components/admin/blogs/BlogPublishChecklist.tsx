import { useState } from "react";
import { CheckCircle2, ChevronDown, HelpCircle, ShieldCheck, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { BlogAiAskButton } from "./BlogAiAssistant";
import { scrollToSeoFix } from "./blogSeoGradeLogic";
import {
  PUBLISH_GATE_ANCHORS,
  type PublishGateCheck,
  type PublishGateRuleId,
} from "./blogPublishGate";

type RuleGuide = {
  what: string;
  steps: string[];
  example?: string;
};

const RULE_GUIDE: Record<PublishGateRuleId, RuleGuide> = {
  h1_single: {
    what: "Every blog post must have exactly one main H1 heading (the Blog Title) — never add extra H1s inside the article body.",
    steps: [
      "Keep the main headline in the Blog Title field at the top.",
      "Inside the article content, change any H1 headings to H2 or H3.",
    ],
  },
  heading_order: {
    what: "Headings must follow a clean hierarchy (H1 -> H2 -> H3) without skipping levels like jumping from H2 straight to H4.",
    steps: [
      "Use H2 for main sections and H3 for sub-sections inside an H2.",
      "Change any H4 or skipped heading to H2 or H3.",
    ],
  },
  h2_min: {
    what: "Posts need at least 2 H2 section headings so readers and Google can scan the structure easily.",
    steps: [
      "Break your article into clear sections and add at least two H2 headings.",
      "Tip: Write H2s as questions readers ask on Google (e.g. 'How does automated fee collection work?').",
    ],
  },
  meta_title: {
    what: "The Meta Title is the blue clickable headline shown in Google search results (ideal length: 50–60 characters).",
    steps: [
      "Click 'Go there' to jump to SEO Meta Title.",
      "Write a clear 50–60 character title that includes your Focus Keyword near the start.",
    ],
    example: "School Fee Management Software in India | Feezo (47 chars)",
  },
  meta_description: {
    what: "The Meta Description is the 2-line summary shown under your title on Google (ideal length: 140–160 characters).",
    steps: [
      "Click 'Go there' to jump to SEO Meta Description.",
      "Summarize the benefit of the post in 140–160 characters and include your Focus Keyword.",
    ],
  },
  focus_keyword: {
    what: "Your Focus Keyword is the main search phrase you want this post to rank for — it must appear in the Meta Title, H1 Title, URL Slug, and first 100 words.",
    steps: [
      "Set a clear 2–5 word Focus Keyword in the SEO section.",
      "Use that exact phrase naturally in the Title, Meta Title, URL Slug, and opening paragraph.",
    ],
    example: "school fee reminder message",
  },
  keyword_cannibalization: {
    what: "Two posts targeting the exact same Focus Keyword compete against each other on Google and hurt both rankings.",
    steps: [
      "Pick a distinct, more specific Focus Keyword for this post.",
      "Or merge this topic into the existing published post instead.",
    ],
  },
  slug_format: {
    what: "The URL slug must use only lowercase letters, numbers, and hyphens — no spaces, uppercase, or special symbols.",
    steps: [
      "Click 'Go there' to open the URL Slug field.",
      "Use lowercase words separated by hyphens only.",
    ],
    example: "school-fee-reminder-whatsapp-templates",
  },
  slug_unique: {
    what: "Every blog post needs its own unique URL slug so it does not overwrite another post.",
    steps: [
      "Click 'Go there' and slightly adjust the URL slug so no other post uses it.",
    ],
  },
  slug_redirected: {
    what: "Some old blog URLs permanently redirect to a newer post. A post cannot stay published on a redirected slug, because the public URL never shows this draft.",
    steps: [
      "Click 'Go there' and change the URL slug to one that is not redirected.",
      "Keep the focus keyword inside the new slug.",
      "If this draft is an update of the live article, edit that live post instead of publishing the old slug.",
    ],
  },
  slug_stopwords: {
    what: "Remove filler words (like 'the', 'and', 'of', 'for', 'in', 'a', 'to') from the URL slug to keep it short and keyword-focused.",
    steps: [
      "Click 'Go there' and trim filler words from the URL slug.",
    ],
    example: "Change 'how-to-send-a-fee-reminder' -> 'send-fee-reminder-guide'",
  },
  slug_length: {
    what: "Short URLs perform better in search and look cleaner when shared (keep under 60 characters / 3–6 words).",
    steps: [
      "Click 'Go there' and shorten the slug to the core 3–5 keywords.",
    ],
  },
  word_count: {
    what: "In-depth articles rank higher on Google and AI search. Meet the minimum word count for this post type.",
    steps: [
      "Expand thin sections with practical examples, checklists, or FAQs.",
      "Avoid fluff — add real steps schools or institutes can use right away.",
    ],
  },
  keyword_density_cap: {
    what: "Repeating the Focus Keyword too many times looks like keyword stuffing and can trigger Google spam filters.",
    steps: [
      "Replace a few repeated uses of your Focus Keyword with natural synonyms or pronouns.",
    ],
  },
  toc_required: {
    what: "Longer posts (1,000+ words or 4+ H2 headings) need a Table of Contents so readers can jump to sections.",
    steps: [
      "Click 'Go there' and turn ON the 'Show Table of Contents (ToC)' toggle.",
    ],
  },
  image_alts: {
    what: "Every image (cover image + all images in the article) needs descriptive Alt Text for Google Images and accessibility.",
    steps: [
      "Upload a cover image and fill in its Alt Text describing what is shown.",
      "Check every image block inside the article and add a short descriptive Alt Text.",
    ],
    example: "Feezo dashboard showing automated WhatsApp fee reminders",
  },
  internal_links: {
    what: "Internal links connect this post to other Feezo pages or blogs so Google can crawl your site and pass SEO authority.",
    steps: [
      "Option 1 (Fastest — Sidebar): Click inside any Content Block text, then click 'Insert' on a page in the 'Internal link suggestions' panel on the right.",
      "Option 2 (Editor Toolbar): Highlight words in any Content Block, click the Link icon in the toolbar, enter a Feezo path (e.g. /pricing), and click 'Apply link'.",
      "Option 3 (CTA Button): Inside a Content Block, click '+ Add CTA' -> 'Internal link' and enter a live Feezo path.",
    ],
    example: "/pricing, /contact, /school-fee-management-software, /blog",
  },
  broken_internal_links: {
    what: "One or more internal links in your article text or CTA buttons point to a page that does not exist or is still an unpublished draft.",
    steps: [
      "Check the broken path shown above (e.g. /signup/school).",
      "Option 1 (In article text): Click the linked text inside your Content Block -> click the Link icon in the toolbar to edit the URL, or click Unlink to remove it.",
      "Option 2 (In a CTA button): Scroll to the CTAs section under each Content Block and check every CTA URL field.",
      "Option 3 (Draft blog link): If it points to another Feezo blog post, publish that post first.",
    ],
    example: "Replace with live routes: /signup, /pricing, /contact, /school-fee-management-software, or /blog",
  },
  external_link: {
    what: "Linking to at least 1 trustworthy external source (non-Feezo, non-social-media) proves your facts are researched and boosts E-E-A-T trust.",
    steps: [
      "Option 1 (One-click Sidebar): Click inside any Content Block, then scroll to 'External link suggestions' in this sidebar and click the Insert (↵) button on a topic-matched source.",
      "Option 2 (Editor Toolbar): Highlight a phrase in any Content Block -> click the Link icon in the editor toolbar -> paste an https:// URL -> click 'Apply link'.",
      "Option 3 (Paste directly): Highlight text in the Content Block and paste (Ctrl+V / Cmd+V) any https:// URL directly onto it.",
      "Do not use Facebook, Instagram, YouTube, X/Twitter, or LinkedIn — social links do not count.",
    ],
    example: "Use the 'External link suggestions' panel below (NPCI, RBI, CBSE, UDISE+, MoRTH, ICAI, etc.).",
  },
  lead_capture: {
    what: "Every blog post should capture leads so readers can book a demo or contact Feezo right from the article.",
    steps: [
      "Click 'Go there' to open the Lead Capture Form settings.",
      "Enable the Lead Form and make sure at least one contact field (Phone or Email) is active.",
    ],
  },
};

const GROUPS: { title: string; ids: PublishGateRuleId[] }[] = [
  { title: "Headings", ids: ["h1_single", "heading_order", "h2_min"] },
  {
    title: "Meta & URL slug",
    ids: [
      "meta_title",
      "meta_description",
      "focus_keyword",
      "keyword_cannibalization",
      "slug_format",
      "slug_unique",
      "slug_redirected",
      "slug_stopwords",
      "slug_length",
    ],
  },
  {
    title: "Content & media",
    ids: [
      "word_count",
      "keyword_density_cap",
      "toc_required",
      "image_alts",
      "internal_links",
      "broken_internal_links",
      "external_link",
      "lead_capture",
    ],
  },
];

type Props = {
  checks: PublishGateCheck[];
  /** Non-blocking AEO advisory: question H2s opening with a 40–60 word direct answer. */
  aeoSummary?: { questionH2s: number; capsuleReady: number };
  className?: string;
};

/** Live pass/fail list for the strict publish gate. Publish unlocks at 100%. */
export function BlogPublishChecklist({ checks, aeoSummary, className }: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const passed = checks.filter((c) => c.passed).length;
  const total = checks.length;
  const ready = passed === total;
  const pct = total ? Math.round((passed / total) * 100) : 0;
  const byId = new Map(checks.map((c) => [c.id, c]));

  const toggleHelp = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <TooltipProvider delayDuration={150}>
      <section
        aria-label="SEO readiness checklist"
        className={cn(
          "rounded-[1.75rem] border bg-white p-4 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.45)]",
          ready ? "border-emerald-200" : "border-amber-200/80",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-black/40">
              SEO readiness checklist
            </p>
            <p
              className={cn(
                "mt-0.5 text-[14px] font-semibold",
                ready ? "text-emerald-800" : "text-amber-950",
              )}
            >
              {ready
                ? "Ready to publish"
                : `${total - passed} check${total - passed === 1 ? "" : "s"} blocking publish`}
            </p>
          </div>
          <div
            className={cn(
              "flex h-11 min-w-11 items-center justify-center rounded-2xl px-2 text-[13px] font-bold tabular-nums",
              ready ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900",
            )}
          >
            {ready ? <ShieldCheck className="h-5 w-5" aria-hidden /> : `${passed}/${total}`}
          </div>
        </div>
        <div className="mt-3">
          <BlogAiAskButton
            prompt="Why is publish locked on this post? List the failing checks and the next fix."
            label="Ask Blog AI why publish is locked"
          />
        </div>

        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[0.06]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <div
            className={cn(
              "h-full rounded-full transition-all",
              ready ? "bg-emerald-500" : "bg-amber-400",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] text-black/45">
          Save draft works anytime. Hover <HelpCircle className="inline h-3 w-3 align-text-bottom" />{" "}
          or click <strong>How to fix</strong> on any item for step-by-step instructions.
        </p>

        <div className="mt-3 space-y-3">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-black/35">
                {group.title}
              </p>
              <ul className="mt-1.5 space-y-1.5">
                {group.ids.map((id) => {
                  const check = byId.get(id);
                  if (!check) return null;
                  const guide = RULE_GUIDE[id];
                  const isOpen = !!expanded[id];
                  return (
                    <li
                      key={id}
                      className={cn(
                        "rounded-xl px-2.5 py-2 transition-colors",
                        check.passed ? "bg-emerald-50/50" : "bg-amber-50/80",
                      )}
                    >
                      <div className="flex items-start gap-2">
                        {check.passed ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                            aria-label="Pass"
                          />
                        ) : (
                          <XCircle
                            className="mt-0.5 h-4 w-4 shrink-0 text-red-500"
                            aria-label="Fail"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <p className="text-[12px] font-semibold text-black/80">{check.label}</p>
                            {guide ? (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    onClick={() => toggleHelp(id)}
                                    aria-label={`Explain ${check.label}`}
                                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-black/40 transition hover:bg-black/5 hover:text-black/75"
                                  >
                                    <HelpCircle className="h-3.5 w-3.5" />
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent
                                  side="top"
                                  className="max-w-[260px] rounded-lg bg-zinc-900 px-3 py-2 text-[11px] leading-relaxed text-white shadow-lg"
                                >
                                  <p className="font-semibold text-white">{check.label}</p>
                                  <p className="mt-1 text-white/85">{guide.what}</p>
                                  <p className="mt-1.5 text-[10px] text-emerald-300">
                                    Click to see step-by-step fix
                                  </p>
                                </TooltipContent>
                              </Tooltip>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-black/55">
                            {check.message}
                          </p>
                          {guide && !check.passed ? (
                            <button
                              type="button"
                              onClick={() => toggleHelp(id)}
                              className="mt-1 inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#0F766E] hover:underline"
                            >
                              {isOpen ? "Hide steps" : "How to fix"}
                              <ChevronDown
                                className={cn(
                                  "h-3 w-3 transition-transform",
                                  isOpen && "rotate-180",
                                )}
                              />
                            </button>
                          ) : null}
                        </div>
                        {!check.passed ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-6 shrink-0 rounded-full border-amber-300/80 bg-white px-2 text-[10px] text-amber-950 hover:bg-amber-50"
                            onClick={() => scrollToSeoFix(PUBLISH_GATE_ANCHORS[check.field])}
                          >
                            Go there
                          </Button>
                        ) : null}
                      </div>

                      {guide && isOpen ? (
                        <div className="mt-2 rounded-lg border border-black/10 bg-white/90 px-2.5 py-2 text-[11px] leading-relaxed text-black/75">
                          <p className="font-medium text-black/85">{guide.what}</p>
                          <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-black/70">
                            {guide.steps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                          {guide.example ? (
                            <p className="mt-1.5 rounded-md bg-black/[0.04] px-2 py-1 font-mono text-[10px] text-black/75">
                              Example: {guide.example}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        {aeoSummary ? (
          <div className="mt-3 rounded-xl border border-sky-200/80 bg-sky-50/70 px-3 py-2 text-[11px] leading-snug text-sky-950">
            <p className="font-semibold">
              AEO Answer Capsule (advisory)
              {aeoSummary.questionH2s > 0
                ? ` · ${aeoSummary.capsuleReady}/${aeoSummary.questionH2s} question H2s ready`
                : ""}
            </p>
            <p className="mt-0.5 text-sky-900/80">
              {aeoSummary.questionH2s === 0
                ? 'Add an H2 ending with "?" and answer it in 40–60 words in the first paragraph for AI Overview & LLM citations.'
                : aeoSummary.capsuleReady === aeoSummary.questionH2s
                  ? "Great — every question H2 opens with a concise 40–60 word direct answer."
                  : "Keep the first paragraph under each question H2 to 40–60 words for direct AI citation."}
            </p>
          </div>
        ) : null}
      </section>
    </TooltipProvider>
  );
}
