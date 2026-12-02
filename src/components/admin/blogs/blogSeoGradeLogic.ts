import type {
  BlogFAQPayload,
  ContentBlockPayload,
} from "@/lib/api/blogs";
import {
  BLOG_SERP_TITLE_MAX,
  blogMetaTitleBudget,
  formatBlogSerpTitle,
  normalizeBlogTitleWhitespace,
} from "@/lib/seo/blogSerpTitle";

export type SeoCheckStatus = "pass" | "warn" | "fail";

export type SeoCheck = {
  id: string;
  label: string;
  status: SeoCheckStatus;
  message: string;
  /** Concrete steps for writers when status is warn/fail. */
  fix?: string;
  weight: number;
  group: "essentials" | "onpage" | "content" | "readability" | "trust";
};

const SEO_FIX_TIPS: Record<string, Partial<Record<SeoCheckStatus, string>>> = {
  focus_keyword: {
    fail: "In SEO → Focus keyword, enter one primary phrase from GSC (e.g. “fee reminder sms to parents”). One keyword per post.",
  },
  title_keyword: {
    fail: "Edit Blog Details → Title so the focus keyword is in the first ~40 characters, then save.",
    warn: "Rewrite the Title to start with the focus keyword (keep it natural, ~50–60 chars).",
  },
  slug: {
    fail: "Edit Blog Details → Slug to a short kebab-case URL that includes the keyword words.",
    warn: "Shorten the Slug and include the focus keyword words (example: fee-reminder-sms-to-parents).",
  },
  category: {
    fail: "Blog Details → Category: pick the matching topic bucket before publishing.",
  },
  meta_title: {
    fail: "SEO → Meta title: write a click-worthy title with the keyword (SERP shows “| Feezo” when it fits ≤60).",
    warn: `SEO → Meta title: keep the field ≤${blogMetaTitleBudget()} chars so the live SERP title stays ≤${BLOG_SERP_TITLE_MAX}, and include the focus keyword near the front.`,
  },
  meta_description: {
    fail: "SEO → Meta description: write benefit + who it’s for + soft CTA in ~140–160 characters.",
    warn: "SEO → Meta description: weave the focus keyword in naturally and land around 140–160 characters.",
  },
  robots: {
    fail: "SEO → Robots: switch to “index, follow” for public posts (use noindex only for drafts/private).",
  },
  canonical: {
    warn: "SEO → Canonical: clear the field unless this article is reprinted elsewhere; Feezo will self-canonicalize.",
  },
  word_count: {
    fail: "Add more Content Blocks with a clear answer to the query. Aim for 600+ useful words.",
    warn: "Expand the body toward 600+ words with examples, steps, or templates readers can use.",
  },
  intro_keyword: {
    warn: "In the first content block, answer the search query in the opening ~100 words and use the focus keyword once.",
    fail: "Set a focus keyword, then mention it in the first paragraph of Block 1.",
  },
  headings: {
    fail: "Add block Titles or TipTap H2s that match related queries (e.g. “fees message to parents”).",
    warn: "Add 2–3 more H2s / block titles for related GSC phrases and FAQ-style subtopics.",
  },
  internal_links: {
    fail: "In TipTap, select text → Link and add at least one internal URL like /signup or /pricing (or a related /blog/… post).",
    warn: "Add one more internal link to /signup, pricing, or a related Feezo blog post.",
  },
  faqs: {
    warn: "Scroll to FAQs and add 2–3 questions parents/admins actually ask, using natural wording from GSC.",
  },
  table: {
    warn: "In a content block, click + Add table and compare plans, reminder types, or before/after outcomes.",
  },
  thumbnail: {
    fail: "Blog Details → Thumbnail: upload a real product/context image.",
    warn: "Under the thumbnail, fill Alt text and include the focus keyword once.",
  },
  og_image: {
    warn: "SEO → OG image URL: paste a 1200×630 image URL, or upload a thumbnail so social shares have a preview.",
  },
  media: {
    warn: "In a content block → Images, upload at least one in-article image to improve engagement.",
  },
  keyword_coverage: {
    fail: "Use the focus keyword in the title, intro, one H2, and meta description — keep it natural.",
    warn: "Reduce repeated keyword stuffing; keep mentions natural across intro, one H2, and conclusion.",
  },
  readability_flesch: {
    fail: "Shorten sentences and prefer everyday words so parents/admins can skim (aim Flesch 60+).",
    warn: "Tighten long sentences and swap jargon for plain language to push Flesch toward 60+.",
  },
  sentence_length: {
    warn: "Split sentences over ~20 words. Aim for most sentences under 20 words.",
    fail: "Rewrite the densest paragraphs into shorter sentences (under 20 words each).",
  },
  paragraph_length: {
    warn: "Break paragraphs longer than ~150 words into shorter blocks with a clear point each.",
  },
  transition_words: {
    warn: "Add connectors like “for example”, “however”, “next”, “because” so ideas flow (target ~30% of sentences).",
  },
  subheading_distribution: {
    warn: "Add an H2 / block title roughly every 300 words so scanners can jump sections.",
  },
  image_alts: {
    warn: "Give every in-content image meaningful alt text (product/context, not “image1”).",
    fail: "Add alt text to each block image in Content Blocks → Images.",
  },
  conversion_cta: {
    warn: "Add a CTA block or link to /signup or /pricing so ranking traffic can convert to school demos.",
    fail: "Add at least one conversion path: CTA form, /signup link, or Team lead popup.",
  },
  team_lead_capture: {
    warn: "Enable Popup Lead with school-name + phone/WhatsApp fields so ranking posts create sales-ready team leads.",
  },
};

/** Where in the editor to fix each check (section + field). */
export const SEO_FIX_WHERE: Record<string, { section: string; anchor: string; field: string }> = {
  focus_keyword: { section: "SEO", anchor: "blog-seo", field: "Focus keyword" },
  title_keyword: { section: "Blog Details", anchor: "blog-details", field: "Title" },
  slug: { section: "Blog Details", anchor: "blog-details", field: "Slug" },
  category: { section: "Blog Details", anchor: "blog-details", field: "Category" },
  meta_title: { section: "SEO", anchor: "blog-seo", field: "Meta title" },
  meta_description: { section: "SEO", anchor: "blog-seo", field: "Meta description" },
  robots: { section: "SEO", anchor: "blog-seo", field: "Robots" },
  canonical: { section: "SEO", anchor: "blog-seo", field: "Canonical URL" },
  word_count: { section: "Content Blocks", anchor: "blog-content", field: "Body copy" },
  intro_keyword: { section: "Content Blocks", anchor: "blog-content", field: "First block intro" },
  headings: { section: "Content Blocks", anchor: "blog-content", field: "Block titles / H2s" },
  internal_links: { section: "Content Blocks", anchor: "blog-content", field: "TipTap links" },
  faqs: { section: "FAQs", anchor: "blog-faqs", field: "FAQ list" },
  table: { section: "Content Blocks", anchor: "blog-content", field: "Add table" },
  thumbnail: { section: "Blog Details", anchor: "blog-details", field: "Thumbnail / alt" },
  og_image: { section: "SEO", anchor: "blog-seo", field: "OG image URL" },
  media: { section: "Content Blocks", anchor: "blog-content", field: "Block images" },
  keyword_coverage: { section: "SEO + Content", anchor: "blog-seo", field: "Keyword placement" },
  readability_flesch: { section: "Content Blocks", anchor: "blog-content", field: "Sentence clarity" },
  sentence_length: { section: "Content Blocks", anchor: "blog-content", field: "Sentence length" },
  paragraph_length: { section: "Content Blocks", anchor: "blog-content", field: "Paragraph length" },
  transition_words: { section: "Content Blocks", anchor: "blog-content", field: "Transitions" },
  subheading_distribution: { section: "Content Blocks", anchor: "blog-content", field: "H2 spacing" },
  image_alts: { section: "Content Blocks", anchor: "blog-content", field: "Image alt text" },
  conversion_cta: { section: "Content Blocks / Popup Lead", anchor: "blog-lead-capture", field: "CTA or popup" },
  team_lead_capture: { section: "Team lead capture", anchor: "blog-lead-capture", field: "Popup Lead" },
};

function withFix(check: SeoCheck): SeoCheck {
  if (check.status === "pass") return check;
  const tip = SEO_FIX_TIPS[check.id]?.[check.status] || SEO_FIX_TIPS[check.id]?.fail;
  if (!tip) return check;
  return { ...check, fix: tip };
}

export function scrollToSeoFix(anchor: string) {
  if (typeof document === "undefined") return;
  const el = document.getElementById(anchor);
  if (!el) return;

  // Prefer scrolling the editor column when it has its own overflow.
  let scroller: HTMLElement | null = el.parentElement;
  while (scroller) {
    const style = window.getComputedStyle(scroller);
    const canScroll =
      (style.overflowY === "auto" || style.overflowY === "scroll") &&
      scroller.scrollHeight > scroller.clientHeight + 8;
    if (canScroll) break;
    scroller = scroller.parentElement;
  }

  if (scroller) {
    const top =
      el.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop -
      12;
    scroller.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  } else {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  el.classList.add("ring-2", "ring-[#0F766E]/35");
  window.setTimeout(() => {
    el.classList.remove("ring-2", "ring-[#0F766E]/35");
  }, 1400);
}

export type SeoGradeLeadInput = {
  enabled: boolean;
  formTitle: string;
  formDescription: string;
  fieldCount: number;
  hasContactField: boolean;
  hasSchoolField: boolean;
};

export type SeoGradeInput = {
  title: string;
  slug: string;
  categoryId: string;
  excerpt: string;
  thumbnail: string;
  thumbnailAlt: string;
  published: boolean;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  canonicalUrl: string;
  ogImageUrl: string;
  robots: string;
  blocks: ContentBlockPayload[];
  faqs: BlogFAQPayload[];
  /** Optional: popup + CTA conversion quality (team lead capture). */
  leadCapture?: SeoGradeLeadInput | null;
};

export type SeoGradeResult = {
  score: number;
  label: string;
  tone: "excellent" | "good" | "needs_work" | "critical";
  checks: SeoCheck[];
  passCount: number;
  warnCount: number;
  failCount: number;
  keyword: string;
  effectiveTitle: string;
  effectiveDescription: string;
  previewTitle: string;
  wordCount: number;
  internalLinkCount: number;
  h2Count: number;
  fleschScore: number;
};

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeKeyword(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function includesKeyword(haystack: string, keyword: string): boolean {
  if (!keyword) return false;
  return haystack.toLowerCase().includes(keyword);
}

function keywordNearFront(text: string, keyword: string, within = 40): boolean {
  if (!keyword || !text) return false;
  const idx = text.toLowerCase().indexOf(keyword);
  return idx >= 0 && idx <= within;
}

function countWords(text: string): number {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  return parts.length;
}

function extractInternalHrefs(html: string): string[] {
  const hrefs: string[] = [];
  const re = /href=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const href = m[1]!.trim();
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
      continue;
    }
    if (
      href.startsWith("/") ||
      /feezo\.app/i.test(href) ||
      href.startsWith("./") ||
      href.startsWith("../")
    ) {
      hrefs.push(href);
    }
  }
  return hrefs;
}

function countH2(html: string): number {
  return (html.match(/<h2\b/gi) || []).length;
}

/** Rough syllable estimate for Flesch (English / Hinglish-friendly). */
function estimateSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const cleaned = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = cleaned.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length || 1);
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => countWords(s) > 0);
}

function splitParagraphs(html: string): string[] {
  const fromTags = html
    .split(/<\/(?:p|div|li|h[1-6])>/i)
    .map((chunk) => stripHtml(chunk))
    .filter((p) => countWords(p) > 0);
  if (fromTags.length > 0) return fromTags;
  return bodyTextAsParagraphs(stripHtml(html));
}

function bodyTextAsParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => countWords(p) > 0);
}

/** Yoast-style Flesch Reading Ease (higher = easier). */
export function fleschReadingEase(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const sentences = splitSentences(text);
  if (words.length < 8 || sentences.length === 0) return 70;
  const syllables = words.reduce((sum, w) => sum + estimateSyllables(w), 0);
  const asl = words.length / sentences.length;
  const asw = syllables / words.length;
  return Math.round(206.835 - 1.015 * asl - 84.6 * asw);
}

const TRANSITION_WORDS = [
  "additionally",
  "also",
  "although",
  "because",
  "besides",
  "consequently",
  "finally",
  "first",
  "for example",
  "for instance",
  "furthermore",
  "however",
  "in addition",
  "in conclusion",
  "in fact",
  "in other words",
  "instead",
  "meanwhile",
  "moreover",
  "next",
  "on the other hand",
  "otherwise",
  "similarly",
  "since",
  "so",
  "still",
  "then",
  "therefore",
  "thus",
  "to summarize",
  "yet",
];

function transitionSentenceRatio(sentences: string[]): number {
  if (sentences.length === 0) return 0;
  let hit = 0;
  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();
    if (TRANSITION_WORDS.some((tw) => lower.includes(tw))) hit += 1;
  }
  return hit / sentences.length;
}

function scoreLabel(score: number): SeoGradeResult["label"] {
  if (score >= 90) return "Excellent optimization";
  if (score >= 75) return "Strong — a few polish items left";
  if (score >= 55) return "Needs work before ranking well";
  return "Critical gaps — fix before publishing";
}

function scoreTone(score: number): SeoGradeResult["tone"] {
  if (score >= 90) return "excellent";
  if (score >= 75) return "good";
  if (score >= 55) return "needs_work";
  return "critical";
}

export function gradeBlogSeo(input: SeoGradeInput): SeoGradeResult {
  const keyword = normalizeKeyword(input.focusKeyword);
  const effectiveTitle = normalizeBlogTitleWhitespace(
    input.metaTitle.trim() || input.title.trim(),
  );
  const effectiveDescription = (
    input.metaDescription.trim() || input.excerpt.trim()
  ).trim();
  // Grade the live SERP title (brand suffix only when it fits ≤60).
  const serpTitle = formatBlogSerpTitle(effectiveTitle || "Untitled", BLOG_SERP_TITLE_MAX);
  const titleLen = serpTitle.length;
  const metaFieldLen = effectiveTitle.length;
  const metaBudget = blogMetaTitleBudget(BLOG_SERP_TITLE_MAX);
  const descLen = effectiveDescription.length;
  const slug = input.slug.trim().toLowerCase();

  const bodyHtml = input.blocks.map((b) => b.content || "").join("\n");
  const bodyText = stripHtml(bodyHtml);
  const blockTitles = input.blocks.map((b) => b.title || "").join(" ");
  const highlighted = input.blocks.map((b) => b.highlightedText || "").join(" ");
  const fullText = [input.title, blockTitles, highlighted, bodyText, input.excerpt]
    .filter(Boolean)
    .join(" ");
  const wordCount = countWords(bodyText);
  const h2Count =
    countH2(bodyHtml) +
    input.blocks.filter((b) => (b.title || "").trim().length > 0).length;
  const internalLinkCount = new Set(extractInternalHrefs(bodyHtml)).size;
  const faqCount = input.faqs.filter(
    (f) => (f.question || "").trim() && (f.answer || "").trim(),
  ).length;
  const hasTable = input.blocks.some((b) => (b.table?.rows?.length || 0) > 0);
  const hasImage =
    Boolean(input.thumbnail) ||
    input.blocks.some((b) => (b.images || []).length > 0);

  const checks: SeoCheck[] = [];

  // Essentials
  checks.push(
    keyword
      ? {
          id: "focus_keyword",
          label: "Focus keyword",
          status: "pass",
          message: `Targeting “${keyword}”`,
          weight: 12,
          group: "essentials",
        }
      : {
          id: "focus_keyword",
          label: "Focus keyword",
          status: "fail",
          message: "Set one primary phrase (e.g. fee reminder sms to parents)",
          weight: 12,
          group: "essentials",
        },
  );

  checks.push(
    input.title.trim()
      ? keyword && includesKeyword(input.title, keyword)
        ? keywordNearFront(input.title, keyword)
          ? {
              id: "title_keyword",
              label: "Keyword in title (H1)",
              status: "pass",
              message: "Keyword appears near the front of the title",
              weight: 10,
              group: "essentials",
            }
          : {
              id: "title_keyword",
              label: "Keyword in title (H1)",
              status: "warn",
              message: "Keyword is in the title — move it closer to the front",
              weight: 10,
              group: "essentials",
            }
        : {
            id: "title_keyword",
            label: "Keyword in title (H1)",
            status: keyword ? "fail" : "warn",
            message: keyword
              ? "Add the focus keyword near the front of the title"
              : "Add a clear, keyword-led title",
            weight: 10,
            group: "essentials",
          }
      : {
          id: "title_keyword",
          label: "Keyword in title (H1)",
          status: "fail",
          message: "Title is required",
          weight: 10,
          group: "essentials",
        },
  );

  const slugKeywordOk =
    Boolean(keyword) &&
    slug.includes(keyword.replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""));

  checks.push(
    !slug
      ? {
          id: "slug",
          label: "SEO slug",
          status: "fail",
          message: "Add a short keyword-based slug",
          weight: 8,
          group: "essentials",
        }
      : slug.length > 75
        ? {
            id: "slug",
            label: "SEO slug",
            status: "warn",
            message: "Slug is long — shorten for cleaner URLs",
            weight: 8,
            group: "essentials",
          }
        : keyword && !slugKeywordOk
          ? {
              id: "slug",
              label: "SEO slug",
              status: "warn",
              message: "Include the focus keyword words in the slug",
              weight: 8,
              group: "essentials",
            }
          : {
              id: "slug",
              label: "SEO slug",
              status: "pass",
              message: `/blog/${slug}`,
              weight: 8,
              group: "essentials",
            },
  );

  checks.push(
    !input.categoryId
      ? {
          id: "category",
          label: "Category",
          status: "fail",
          message: "Pick a category for topical consistency",
          weight: 4,
          group: "essentials",
        }
      : {
          id: "category",
          label: "Category",
          status: "pass",
          message: "Category selected",
          weight: 4,
          group: "essentials",
        },
  );

  // On-page meta — length uses the live SERP title (same rules as bot HTML + SEO Checks)
  checks.push(
    !effectiveTitle
      ? {
          id: "meta_title",
          label: "Meta title",
          status: "fail",
          message: `Add a click-worthy meta title (≤${metaBudget} chars so “| Feezo” fits in ${BLOG_SERP_TITLE_MAX})`,
          weight: 10,
          group: "onpage",
        }
      : titleLen > BLOG_SERP_TITLE_MAX
        ? {
            id: "meta_title",
            label: "Meta title",
            status: "warn",
            message: `SERP title ${titleLen}/${BLOG_SERP_TITLE_MAX} — shorten meta title to ≤${metaBudget} chars`,
            weight: 10,
            group: "onpage",
          }
        : metaFieldLen < 30
          ? {
              id: "meta_title",
              label: "Meta title",
              status: "warn",
              message: `${metaFieldLen} chars in field — a bit short for CTR`,
              weight: 10,
              group: "onpage",
            }
          : keyword && !includesKeyword(effectiveTitle, keyword)
            ? {
                id: "meta_title",
                label: "Meta title",
                status: "warn",
                message: "Include the focus keyword in the meta title",
                weight: 10,
                group: "onpage",
              }
            : {
                id: "meta_title",
                label: "Meta title",
                status: "pass",
                message:
                  serpTitle === effectiveTitle
                    ? `${titleLen}/${BLOG_SERP_TITLE_MAX} SERP characters`
                    : `${titleLen}/${BLOG_SERP_TITLE_MAX} SERP (field ${metaFieldLen}, brand fits)`,
                weight: 10,
                group: "onpage",
              },
  );

  checks.push(
    !effectiveDescription
      ? {
          id: "meta_description",
          label: "Meta description",
          status: "fail",
          message: "Write a benefit + audience + soft CTA (~155 chars)",
          weight: 10,
          group: "onpage",
        }
      : descLen > 160
        ? {
            id: "meta_description",
            label: "Meta description",
            status: "warn",
            message: `${descLen}/160 — may truncate in Google`,
            weight: 10,
            group: "onpage",
          }
        : descLen < 120
          ? {
              id: "meta_description",
              label: "Meta description",
              status: "warn",
              message: `${descLen}/160 — aim for 140–160 for better CTR`,
              weight: 10,
              group: "onpage",
            }
          : keyword && !includesKeyword(effectiveDescription, keyword)
            ? {
                id: "meta_description",
                label: "Meta description",
                status: "warn",
                message: "Mention the focus keyword naturally in the description",
                weight: 10,
                group: "onpage",
              }
            : {
                id: "meta_description",
                label: "Meta description",
                status: "pass",
                message: `${descLen}/160 characters`,
                weight: 10,
                group: "onpage",
              },
  );

  const robotsOk = /index/i.test(input.robots) && !/noindex/i.test(input.robots);
  // Always grade robots for publish readiness (not only when the toggle is on).
  checks.push(
    !robotsOk
      ? {
          id: "robots",
          label: "Robots",
          status: "fail",
          message: "Use index, follow before publishing",
          weight: 8,
          group: "onpage",
        }
      : {
          id: "robots",
          label: "Robots",
          status: "pass",
          message: input.robots || "index, follow",
          weight: 8,
          group: "onpage",
        },
  );

  const canonical = input.canonicalUrl.trim();
  checks.push(
    !canonical
      ? {
          id: "canonical",
          label: "Canonical",
          status: "pass",
          message: "Blank — self-canonical will be used (recommended)",
          weight: 3,
          group: "onpage",
        }
      : /feezo\.app\/blog\//i.test(canonical)
        ? {
            id: "canonical",
            label: "Canonical",
            status: "pass",
            message: "Points at a Feezo blog URL",
            weight: 3,
            group: "onpage",
          }
        : {
            id: "canonical",
            label: "Canonical",
            status: "warn",
            message: "Only set canonical when this post is reprinted elsewhere",
            weight: 3,
            group: "onpage",
          },
  );

  // Content quality
  checks.push(
    wordCount >= 600
      ? {
          id: "word_count",
          label: "Content depth",
          status: "pass",
          message: `${wordCount} words in body`,
          weight: 8,
          group: "content",
        }
      : wordCount >= 300
        ? {
            id: "word_count",
            label: "Content depth",
            status: "warn",
            message: `${wordCount} words — aim for 600+ for competitive queries`,
            weight: 8,
            group: "content",
          }
        : {
            id: "word_count",
            label: "Content depth",
            status: "fail",
            message: `${wordCount || 0} words — add a useful answer in the first blocks`,
            weight: 8,
            group: "content",
          },
  );

  const firstWords = bodyText.split(/\s+/).slice(0, 100).join(" ");
  checks.push(
    !keyword
      ? {
          id: "intro_keyword",
          label: "Keyword in intro",
          status: "warn",
          message: "Set a focus keyword to check the first ~100 words",
          weight: 6,
          group: "content",
        }
      : includesKeyword(firstWords, keyword)
        ? {
            id: "intro_keyword",
            label: "Keyword in intro",
            status: "pass",
            message: "Focus keyword appears in the opening",
            weight: 6,
            group: "content",
          }
        : {
            id: "intro_keyword",
            label: "Keyword in intro",
            status: "warn",
            message: "Answer the query in the first 100 words using the keyword",
            weight: 6,
            group: "content",
          },
  );

  checks.push(
    h2Count >= 2
      ? {
          id: "headings",
          label: "H2 structure",
          status: "pass",
          message: `${h2Count} section headings (blocks/H2s)`,
          weight: 6,
          group: "content",
        }
      : h2Count === 1
        ? {
            id: "headings",
            label: "H2 structure",
            status: "warn",
            message: "Add more H2s that mirror related search queries",
            weight: 6,
            group: "content",
          }
        : {
            id: "headings",
            label: "H2 structure",
            status: "fail",
            message: "Add block titles or H2s for related queries",
            weight: 6,
            group: "content",
          },
  );

  checks.push(
    internalLinkCount >= 2
      ? {
          id: "internal_links",
          label: "Internal links",
          status: "pass",
          message: `${internalLinkCount} internal links in content`,
          weight: 7,
          group: "content",
        }
      : internalLinkCount === 1
        ? {
            id: "internal_links",
            label: "Internal links",
            status: "warn",
            message: "Add another internal link (signup, pricing, or related blog)",
            weight: 7,
            group: "content",
          }
        : {
            id: "internal_links",
            label: "Internal links",
            status: "fail",
            message: "Link to /signup or a related Feezo page from the body",
            weight: 7,
            group: "content",
          },
  );

  checks.push(
    faqCount >= 2
      ? {
          id: "faqs",
          label: "FAQ block",
          status: "pass",
          message: `${faqCount} FAQs ready for snippet eligibility`,
          weight: 6,
          group: "content",
        }
      : faqCount === 1
        ? {
            id: "faqs",
            label: "FAQ block",
            status: "warn",
            message: "Add at least 2–3 FAQs using exact parent/admin questions",
            weight: 6,
            group: "content",
          }
        : {
            id: "faqs",
            label: "FAQ block",
            status: "warn",
            message: "FAQs help win People Also Ask / rich results",
            weight: 6,
            group: "content",
          },
  );

  checks.push(
    hasTable
      ? {
          id: "table",
          label: "Comparison table",
          status: "pass",
          message: "Table present for scannable comparisons",
          weight: 3,
          group: "content",
        }
      : {
          id: "table",
          label: "Comparison table",
          status: "warn",
          message: "Optional: add a table for plans, reminder types, or before/after",
          weight: 3,
          group: "content",
        },
  );

  // Trust / media
  checks.push(
    !input.thumbnail
      ? {
          id: "thumbnail",
          label: "Thumbnail",
          status: "fail",
          message: "Upload a real product/context image",
          weight: 6,
          group: "trust",
        }
      : !input.thumbnailAlt.trim()
        ? {
            id: "thumbnail",
            label: "Thumbnail alt text",
            status: "warn",
            message: "Add alt text (include the keyword once)",
            weight: 6,
            group: "trust",
          }
        : keyword && !includesKeyword(input.thumbnailAlt, keyword)
          ? {
              id: "thumbnail",
              label: "Thumbnail alt text",
              status: "warn",
              message: "Include the focus keyword once in the alt text",
              weight: 6,
              group: "trust",
            }
          : {
              id: "thumbnail",
              label: "Thumbnail + alt",
              status: "pass",
              message: "Image and alt text look good",
              weight: 6,
              group: "trust",
            },
  );

  checks.push(
    input.ogImageUrl.trim() || input.thumbnail
      ? {
          id: "og_image",
          label: "OG / social image",
          status: "pass",
          message: input.ogImageUrl.trim()
            ? "Custom OG image set"
            : "Will fall back to thumbnail",
          weight: 3,
          group: "trust",
        }
      : {
          id: "og_image",
          label: "OG / social image",
          status: "warn",
          message: "Set OG image or thumbnail for social CTR",
          weight: 3,
          group: "trust",
        },
  );

  checks.push(
    hasImage
      ? {
          id: "media",
          label: "In-content media",
          status: "pass",
          message: "At least one image on the post",
          weight: 2,
          group: "trust",
        }
      : {
          id: "media",
          label: "In-content media",
          status: "warn",
          message: "Add a block image to improve engagement",
          weight: 2,
          group: "trust",
        },
  );

  // Soft keyword stuffing / coverage
  if (keyword) {
    const occurrences = (
      fullText.toLowerCase().match(new RegExp(keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ||
      []
    ).length;
    const density = wordCount > 0 ? (occurrences * keyword.split(" ").length) / wordCount : 0;
    checks.push(
      occurrences === 0
        ? {
            id: "keyword_coverage",
            label: "Keyword coverage",
            status: "fail",
            message: "Focus keyword not found in the draft yet",
            weight: 4,
            group: "content",
          }
        : density > 0.035
          ? {
              id: "keyword_coverage",
              label: "Keyword coverage",
              status: "warn",
              message: "Keyword may be overused — keep it natural",
              weight: 4,
              group: "content",
            }
          : {
              id: "keyword_coverage",
              label: "Keyword coverage",
              status: "pass",
              message: `${occurrences} natural mention(s)`,
              weight: 4,
              group: "content",
            },
    );
  }

  // Readability (Yoast-class)
  const sentences = splitSentences(bodyText);
  const flesch = fleschReadingEase(bodyText);
  const longSentenceShare =
    sentences.length === 0
      ? 0
      : sentences.filter((s) => countWords(s) > 20).length / sentences.length;
  const paragraphs = splitParagraphs(bodyHtml);
  const longParagraphs = paragraphs.filter((p) => countWords(p) > 150).length;
  const transitionRatio = transitionSentenceRatio(sentences);
  const wordsPerHeading = h2Count > 0 ? wordCount / h2Count : wordCount;

  checks.push(
    flesch >= 60
      ? {
          id: "readability_flesch",
          label: "Reading ease (Flesch)",
          status: "pass",
          message: `Flesch ${flesch} — easy enough for busy school staff`,
          weight: 6,
          group: "readability",
        }
      : flesch >= 45
        ? {
            id: "readability_flesch",
            label: "Reading ease (Flesch)",
            status: "warn",
            message: `Flesch ${flesch} — shorten sentences and cut jargon (target 60+)`,
            weight: 6,
            group: "readability",
          }
        : {
            id: "readability_flesch",
            label: "Reading ease (Flesch)",
            status: wordCount < 80 ? "warn" : "fail",
            message:
              wordCount < 80
                ? "Add enough body copy to measure readability"
                : `Flesch ${flesch} — too hard to skim; rewrite dense passages`,
            weight: 6,
            group: "readability",
          },
  );

  checks.push(
    longSentenceShare <= 0.25
      ? {
          id: "sentence_length",
          label: "Sentence length",
          status: "pass",
          message:
            sentences.length === 0
              ? "Add body copy to check sentence length"
              : `${Math.round((1 - longSentenceShare) * 100)}% of sentences stay ≤20 words`,
          weight: 5,
          group: "readability",
        }
      : longSentenceShare <= 0.4
        ? {
            id: "sentence_length",
            label: "Sentence length",
            status: "warn",
            message: `${Math.round(longSentenceShare * 100)}% of sentences exceed 20 words`,
            weight: 5,
            group: "readability",
          }
        : {
            id: "sentence_length",
            label: "Sentence length",
            status: "fail",
            message: `${Math.round(longSentenceShare * 100)}% of sentences are too long — split them`,
            weight: 5,
            group: "readability",
          },
  );

  checks.push(
    longParagraphs === 0
      ? {
          id: "paragraph_length",
          label: "Paragraph length",
          status: "pass",
          message: "Paragraphs stay scannable",
          weight: 3,
          group: "readability",
        }
      : {
          id: "paragraph_length",
          label: "Paragraph length",
          status: "warn",
          message: `${longParagraphs} paragraph(s) over ~150 words`,
          weight: 3,
          group: "readability",
        },
  );

  checks.push(
    wordCount < 120
      ? {
          id: "transition_words",
          label: "Transition words",
          status: "warn",
          message: "Write more copy to check flow connectors",
          weight: 3,
          group: "readability",
        }
      : transitionRatio >= 0.3
        ? {
            id: "transition_words",
            label: "Transition words",
            status: "pass",
            message: `${Math.round(transitionRatio * 100)}% of sentences use transitions`,
            weight: 3,
            group: "readability",
          }
        : {
            id: "transition_words",
            label: "Transition words",
            status: "warn",
            message: `Only ${Math.round(transitionRatio * 100)}% use transitions (aim ~30%)`,
            weight: 3,
            group: "readability",
          },
  );

  checks.push(
    wordCount < 350
      ? {
          id: "subheading_distribution",
          label: "Subheading distribution",
          status: h2Count >= 1 ? "pass" : "warn",
          message:
            h2Count >= 1
              ? "Enough headings for this length"
              : "Add an H2 so readers can jump sections",
          weight: 4,
          group: "readability",
        }
      : wordsPerHeading <= 300
        ? {
            id: "subheading_distribution",
            label: "Subheading distribution",
            status: "pass",
            message: `~${Math.round(wordsPerHeading)} words per H2`,
            weight: 4,
            group: "readability",
          }
        : {
            id: "subheading_distribution",
            label: "Subheading distribution",
            status: "warn",
            message: `~${Math.round(wordsPerHeading)} words per H2 — add headings every ~300 words`,
            weight: 4,
            group: "readability",
          },
  );

  // Trust: image alts + conversion / team lead capture
  const blockImages = input.blocks.flatMap((b) => b.images || []);
  const imagesMissingAlt = blockImages.filter((img) => !(img.alt || "").trim()).length;
  if (blockImages.length > 0) {
    checks.push(
      imagesMissingAlt === 0
        ? {
            id: "image_alts",
            label: "In-content image alts",
            status: "pass",
            message: `All ${blockImages.length} block image(s) have alt text`,
            weight: 3,
            group: "trust",
          }
        : {
            id: "image_alts",
            label: "In-content image alts",
            status: imagesMissingAlt === blockImages.length ? "fail" : "warn",
            message: `${imagesMissingAlt}/${blockImages.length} image(s) missing alt text`,
            weight: 3,
            group: "trust",
          },
    );
  }

  const hasBlockCta = input.blocks.some((b) => (b.ctas || []).length > 0);
  const conversionHrefs = extractInternalHrefs(bodyHtml).filter((href) =>
    /\/(signup|pricing|contact|download|features|product)(\/|$|\?)/i.test(href),
  );
  const lead = input.leadCapture;
  const hasLeadPopup = Boolean(lead?.enabled);
  const hasConversionPath = hasBlockCta || conversionHrefs.length > 0 || hasLeadPopup;

  checks.push(
    hasConversionPath
      ? {
          id: "conversion_cta",
          label: "Conversion path",
          status: "pass",
          message: hasLeadPopup
            ? "Team lead popup / CTA path present"
            : hasBlockCta
              ? "In-content CTA present"
              : `Conversion link: ${conversionHrefs[0]}`,
          weight: 5,
          group: "trust",
        }
      : {
          id: "conversion_cta",
          label: "Conversion path",
          status: "warn",
          message: "No /signup, CTA, or lead popup — traffic won’t create demos",
          weight: 5,
          group: "trust",
        },
  );

  if (lead) {
    const leadQuality =
      lead.enabled &&
      lead.formTitle.trim().length >= 8 &&
      lead.fieldCount >= 2 &&
      lead.hasContactField &&
      lead.hasSchoolField;
    checks.push(
      !lead.enabled
        ? {
            id: "team_lead_capture",
            label: "Team lead capture",
            status: "warn",
            message: "Optional: enable popup to turn SEO traffic into school team leads",
            weight: 4,
            group: "trust",
          }
        : leadQuality
          ? {
              id: "team_lead_capture",
              label: "Team lead capture",
              status: "pass",
              message: "Popup ready: school + contact fields for sales-qualified leads",
              weight: 4,
              group: "trust",
            }
          : {
              id: "team_lead_capture",
              label: "Team lead capture",
              status: "warn",
              message:
                "Popup on — add a clear offer title, school name, and phone/WhatsApp fields",
              weight: 4,
              group: "trust",
            },
    );
  }

  const gradedChecks = checks.map(withFix);

  let earned = 0;
  let total = 0;
  for (const check of gradedChecks) {
    total += check.weight;
    if (check.status === "pass") earned += check.weight;
    else if (check.status === "warn") earned += check.weight * 0.45;
  }
  const score = total > 0 ? Math.round((earned / total) * 100) : 0;

  return {
    score,
    label: scoreLabel(score),
    tone: scoreTone(score),
    checks: gradedChecks,
    passCount: gradedChecks.filter((c) => c.status === "pass").length,
    warnCount: gradedChecks.filter((c) => c.status === "warn").length,
    failCount: gradedChecks.filter((c) => c.status === "fail").length,
    keyword,
    effectiveTitle,
    effectiveDescription,
    previewTitle: serpTitle,
    wordCount,
    internalLinkCount,
    h2Count,
    fleschScore: flesch,
  };
}

export const SEO_GROUP_LABELS: Record<SeoCheck["group"], string> = {
  essentials: "Essentials",
  onpage: "Search snippet",
  content: "On-page content",
  readability: "Readability",
  trust: "Media, trust & leads",
};
