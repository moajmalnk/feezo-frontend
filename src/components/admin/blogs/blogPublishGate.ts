/**
 * Strict blog publish gate. Drafts always save; publishing requires every rule to pass.
 * Rule ids and thresholds must stay in sync with feezo-backend/lib/blog_publish_gate.php,
 * which re-validates on the server and returns 422 `publish_gate_failed`.
 */
import type { ContentBlockPayload, FormFieldPayload, LeadPopupPayload } from "@/lib/api/blogs";
import { resolveBlogSlugRedirect } from "@/lib/seo/blogSlugRedirects";

export const BLOG_GATE = {
  metaTitleMin: 30,
  metaTitleMax: 60,
  metaDescMin: 120,
  metaDescMax: 160,
  minWords: 600,
  minWordsByType: { glossary: 350, standard: 600, pillar: 1200 },
  introWords: 100,
  minH2: 2,
  minInternalLinks: 2,
  minExternalLinks: 1,
  maxSlugStopwords: 3,
  maxSlugLength: 65,
  minAltLength: 5,
  maxKeywordDensity: 0.025,
  tocMinWords: 1000,
  tocMinH2: 4,
} as const;

export type BlogPostType = keyof typeof BLOG_GATE.minWordsByType;
export const BLOG_POST_TYPES: BlogPostType[] = ["standard", "glossary", "pillar"];

/**
 * Public frontend routes an internal link may point at (besides /blog/{slug} and /author/{slug}).
 * Mirrors BLOG_GATE_STATIC_ROUTES in blog_publish_gate.php.
 */
export const BLOG_GATE_STATIC_ROUTES = new Set([
  "/",
  "/why-feezo",
  "/who-is-feezo-for",
  "/product",
  "/features",
  "/setup",
  "/pricing",
  "/blog",
  "/contact",
  "/support",
  "/download",
  "/where-we-serve",
  "/about",
  "/editorial-policy",
  "/signup",
  "/signup/school",
  "/login",
  "/school-fee-management-software-kerala",
  "/school-fee-management-software-uae",
  "/school-fee-management-software-saudi-arabia",
  "/school-fee-management-software-qatar",
  "/school-fee-management-software-kuwait",
  "/school-fee-management-software-oman",
  "/school-fee-management-software-bahrain",
  "/features/school-fee-management",
  "/features/school-accounting",
  "/solutions",
  "/solutions/kerala-schools",
  "/solutions/cbse-schools",
  "/solutions/tamil-nadu-schools",
  "/solutions/karnataka-schools",
  "/solutions/tuition-and-coaching-centres",
  "/compare",
  "/compare/feezo-vs-excel",
  "/compare/feezo-vs-tally",
  "/compare/feezo-vs-traditional-erp",
  "/tools/fee-reminder-generator",
  "/tools/late-fee-calculator",
  "/tools/fee-collection-rate-calculator",
  "/privacy",
  "/terms",
  "/refund-policy",
  "/payment-policy",
  "/data-deletion",
]);

const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "of",
  "for",
  "and",
  "or",
  "but",
  "to",
  "in",
  "on",
  "at",
  "by",
  "with",
  "from",
  "is",
  "are",
  "was",
  "be",
  "it",
  "its",
  "this",
  "that",
  "your",
  "you",
  "our",
  "we",
  "how",
  "what",
  "why",
  "when",
  "into",
  "about",
  "as",
  "do",
  "does",
  "can",
]);

const GENERIC_ALTS = new Set([
  "image",
  "photo",
  "picture",
  "img",
  "thumbnail",
  "banner",
  "screenshot",
  "cover",
  "pic",
  "graphic",
]);

/** Social networks and link shorteners do not count as authoritative external sources. */
const NON_AUTHORITATIVE_HOSTS = [
  "facebook.com",
  "fb.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "pinterest.com",
  "tiktok.com",
  "whatsapp.com",
  "wa.me",
  "t.me",
  "threads.net",
  "reddit.com",
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "buff.ly",
  "rebrand.ly",
  "is.gd",
  "cutt.ly",
  "lnkd.in",
];

export type PublishGateRuleId =
  | "h1_single"
  | "heading_order"
  | "h2_min"
  | "meta_title"
  | "meta_description"
  | "focus_keyword"
  | "keyword_cannibalization"
  | "slug_format"
  | "slug_unique"
  | "slug_redirected"
  | "slug_stopwords"
  | "slug_length"
  | "word_count"
  | "keyword_density_cap"
  | "toc_required"
  | "image_alts"
  | "internal_links"
  | "broken_internal_links"
  | "external_link"
  | "lead_capture";

export type PublishGateField =
  | "title"
  | "slug"
  | "metaTitle"
  | "metaDescription"
  | "focusKeyword"
  | "thumbnailAlt"
  | "contentBlocks"
  | "showToc"
  | "leadPopup";

export type PublishGateCheck = {
  id: PublishGateRuleId;
  label: string;
  passed: boolean;
  message: string;
  field: PublishGateField;
};

/** Server failure shape (422 `errors.failures`); DB-backed rules add structured `context`. */
export type PublishGateFailure = Omit<PublishGateCheck, "passed"> & {
  context?: Record<string, unknown>;
};

export type PublishGateInput = {
  title: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  thumbnail: string;
  thumbnailAlt: string;
  blocks: ContentBlockPayload[];
  leadPopup: LeadPopupPayload | null;
  postType?: string | null;
  /** Defaults to true, like the DB column. */
  showToc?: boolean;
  /** Set from the server's 422 response; the client cannot check DB uniqueness. */
  slugTaken?: boolean;
  /** Live post already targeting the focus keyword (server 422). */
  keywordConflict?: { title: string; slug: string } | null;
  /**
   * Path existence check. Defaults to the static allowlist, treating /blog/* and /author/*
   * as live unless listed in `brokenLinks` (only the server can check those).
   */
  linkExists?: (path: string) => boolean;
  /** Internal paths the server reported as broken. */
  brokenLinks?: string[];
};

/** Editor section anchor for each gate field (matches BlogEditorView ids). */
export const PUBLISH_GATE_ANCHORS: Record<PublishGateField, string> = {
  title: "blog-details",
  slug: "blog-details",
  thumbnailAlt: "blog-details",
  showToc: "blog-details",
  metaTitle: "blog-seo",
  metaDescription: "blog-seo",
  focusKeyword: "blog-seo",
  contentBlocks: "blog-content",
  leadPopup: "blog-lead-capture",
};

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'");
}

function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function normalizeKeyword(raw: string): string {
  return raw.toLowerCase().replace(/\s+/g, " ").trim();
}

function keywordSlug(keyword: string): string {
  return keyword
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Matches formatBlogSerpTitle: append " | Feezo" only when it fits. */
function serpTitle(base: string): string {
  const trimmed = base.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  if (/\|\s*feezo\s*$/i.test(trimmed)) return trimmed;
  const branded = `${trimmed} | Feezo`;
  return branded.length <= BLOG_GATE.metaTitleMax ? branded : trimmed;
}

function headingLevels(html: string): number[] {
  return Array.from(html.matchAll(/<h([1-6])\b/gi), (m) => Number(m[1]));
}

function hrefs(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)) {
    const href = decodeEntities(m[1]!).trim();
    if (!href || href.startsWith("#") || /^(mailto|tel|javascript):/i.test(href)) continue;
    out.push(href);
  }
  return out;
}

function hrefHost(href: string): string | null {
  const absolute = href.startsWith("//") ? `https:${href}` : href;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(absolute)) return null;
  try {
    const host = new URL(absolute).hostname.toLowerCase();
    return host.startsWith("www.") ? host.slice(4) : host;
  } catch {
    return null;
  }
}

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function isInternalHref(href: string): boolean {
  if (href.startsWith("/") && !href.startsWith("//")) return true;
  if (href.startsWith("./") || href.startsWith("../")) return true;
  const host = hrefHost(href);
  return host !== null && hostMatches(host, "feezo.app");
}

/** Internal href → normalized path, dropping host, query, hash and trailing slash. */
export function internalPath(href: string): string | null {
  if (!isInternalHref(href) || href.startsWith(".")) return null;
  let path = href;
  if (!href.startsWith("/")) {
    try {
      path = new URL(href.startsWith("//") ? `https:${href}` : href).pathname;
    } catch {
      return null;
    }
  }
  path = path.replace(/[?#].*$/, "");
  return `/${path.replace(/^\/+|\/+$/g, "")}`.toLowerCase();
}

export function staticPathExists(path: string): boolean {
  return BLOG_GATE_STATIC_ROUTES.has(path);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countPhrase(haystackLower: string, phraseLower: string): number {
  if (!phraseLower) return 0;
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(phraseLower)}(?![\\p{L}\\p{N}])`, "gu");
  return Array.from(haystackLower.matchAll(re)).length;
}

export function normalizePostType(raw?: string | null): BlogPostType {
  const value = (raw || "").trim().toLowerCase();
  return (BLOG_POST_TYPES as string[]).includes(value) ? (value as BlogPostType) : "standard";
}

function isAuthoritativeExternalHref(href: string): boolean {
  if (!/^https:\/\//i.test(href)) return false;
  const host = hrefHost(href);
  if (!host || hostMatches(host, "feezo.app")) return false;
  return !NON_AUTHORITATIVE_HOSTS.some((domain) => hostMatches(host, domain));
}

export function altIsDescriptive(alt?: string | null): boolean {
  const value = (alt ?? "").trim();
  if (value.length < BLOG_GATE.minAltLength) return false;
  if (GENERIC_ALTS.has(value.toLowerCase())) return false;
  if (/\.(jpe?g|png|webp|gif|svg|avif|bmp)$/i.test(value)) return false;
  if (/^(img|image|dsc|photo|screenshot|pxl)[-_ ]?\d+$/i.test(value)) return false;
  return true;
}

function inlineImgAlts(html: string): (string | null)[] {
  return Array.from(html.matchAll(/<img\b[^>]*>/gi), (m) => {
    const alt = m[0].match(/\balt\s*=\s*(["'])([\s\S]*?)\1/i);
    return alt ? decodeEntities(alt[2]!) : null;
  });
}

function fieldIsContact(field: Pick<FormFieldPayload, "label" | "fieldType">): boolean {
  const type = (field.fieldType || "").toLowerCase();
  return (
    type === "phone" ||
    type === "email" ||
    /phone|whatsapp|mobile|email|contact/.test((field.label || "").toLowerCase())
  );
}

function hasLeadCapture(
  leadPopup: LeadPopupPayload | null,
  blocks: ContentBlockPayload[],
): boolean {
  if (leadPopup?.enabled && (leadPopup.form?.fields || []).some(fieldIsContact)) return true;
  return blocks.some((block) =>
    (block.ctas || []).some(
      (cta) => cta.ctaType === "form" && (cta.fields || []).some(fieldIsContact),
    ),
  );
}

export function evaluatePublishGate(input: PublishGateInput): PublishGateCheck[] {
  const postType = normalizePostType(input.postType);
  const minWords = BLOG_GATE.minWordsByType[postType];
  const showToc = input.showToc !== false;
  const title = input.title.trim();
  const slug = input.slug.trim();
  const metaTitle = input.metaTitle.trim();
  const metaDescription = input.metaDescription.trim();
  const keyword = normalizeKeyword(input.focusKeyword);
  const thumbnail = input.thumbnail.trim();
  const blocks = input.blocks;

  let bodyHtml = "";
  let highlighted = "";
  const outline: number[] = title ? [1] : [];
  let contentH1 = 0;
  let h2Count = 0;
  for (const block of blocks) {
    const content = block.content || "";
    bodyHtml += `\n${content}`;
    highlighted += ` ${block.highlightedText || ""}`;
    if ((block.title || "").trim()) {
      outline.push(2);
      h2Count += 1;
    }
    for (const level of headingLevels(content)) {
      outline.push(level);
      if (level === 1) contentH1 += 1;
      if (level === 2) h2Count += 1;
    }
  }
  const bodyText = stripHtml(bodyHtml);
  const wordCount = words(`${bodyText} ${stripHtml(highlighted)}`).length;
  const introText = words(bodyText).slice(0, BLOG_GATE.introWords).join(" ").toLowerCase();

  const checks: PublishGateCheck[] = [];
  const add = (
    id: PublishGateRuleId,
    label: string,
    passed: boolean,
    message: string,
    field: PublishGateField,
  ) => checks.push({ id, label, passed, message, field });

  // Headings
  add(
    "h1_single",
    "Exactly one H1",
    (title ? 1 : 0) + contentH1 === 1,
    !title
      ? "Add a post title — it renders as the page H1."
      : contentH1 > 0
        ? `Remove ${contentH1} H1 heading(s) from block content; the post title is the only H1.`
        : "Post title is the single H1.",
    "title",
  );

  let skip: [number, number] | null = null;
  for (let i = 1; i < outline.length; i += 1) {
    if (outline[i]! > outline[i - 1]! + 1) {
      skip = [outline[i - 1]!, outline[i]!];
      break;
    }
  }
  add(
    "heading_order",
    "Heading order has no skipped levels",
    skip === null,
    skip === null
      ? "Headings step down one level at a time."
      : `Heading jumps from H${skip[0]} to H${skip[1]}; use H${skip[0] + 1} instead.`,
    "contentBlocks",
  );

  add(
    "h2_min",
    `At least ${BLOG_GATE.minH2} H2 subheadings`,
    h2Count >= BLOG_GATE.minH2,
    `Found ${h2Count} H2 subheading(s) (block titles count as H2).`,
    "contentBlocks",
  );

  // Meta & slug
  const serpLen = serpTitle(metaTitle).length;
  add(
    "meta_title",
    `Meta title ${BLOG_GATE.metaTitleMin}–${BLOG_GATE.metaTitleMax} characters`,
    Boolean(metaTitle) && serpLen >= BLOG_GATE.metaTitleMin && serpLen <= BLOG_GATE.metaTitleMax,
    !metaTitle
      ? "Meta title is required."
      : `Search title is ${serpLen} characters (including " | Feezo" when it fits).`,
    "metaTitle",
  );

  const descLen = metaDescription.length;
  add(
    "meta_description",
    `Meta description ${BLOG_GATE.metaDescMin}–${BLOG_GATE.metaDescMax} characters`,
    Boolean(metaDescription) &&
      descLen >= BLOG_GATE.metaDescMin &&
      descLen <= BLOG_GATE.metaDescMax,
    !metaDescription
      ? "Meta description is required."
      : `Meta description is ${descLen} characters.`,
    "metaDescription",
  );

  const missing: string[] = [];
  if (keyword) {
    if (!metaTitle.toLowerCase().includes(keyword)) missing.push("meta title");
    if (!title.toLowerCase().includes(keyword)) missing.push("H1 title");
    const kwSlug = keywordSlug(keyword);
    if (!kwSlug || !slug.includes(kwSlug)) missing.push("URL slug");
    if (!introText.includes(keyword)) missing.push(`first ${BLOG_GATE.introWords} words`);
  }
  add(
    "focus_keyword",
    "Focus keyword in title, H1, slug and intro",
    Boolean(keyword) && missing.length === 0,
    !keyword
      ? "Focus keyword is required."
      : missing.length === 0
        ? "Focus keyword appears everywhere it should."
        : `Focus keyword missing from: ${missing.join(", ")}.`,
    "focusKeyword",
  );

  const conflict = keyword ? input.keywordConflict ?? null : null;
  add(
    "keyword_cannibalization",
    "Focus keyword not used by another live post",
    conflict === null,
    conflict
      ? `Already targeted by "${conflict.title}" (/blog/${conflict.slug}); pick a different focus keyword.`
      : "Checked against live posts when you publish.",
    "focusKeyword",
  );

  const slugOk = Boolean(slug) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
  add(
    "slug_format",
    "Slug is lowercase and hyphen-separated",
    slugOk,
    !slug
      ? "URL slug is required."
      : slugOk
        ? "Slug format is valid."
        : "Use only lowercase letters, numbers and single hyphens.",
    "slug",
  );

  const taken = Boolean(slug) && Boolean(input.slugTaken);
  add(
    "slug_unique",
    "Slug is unique",
    Boolean(slug) && !taken,
    taken
      ? "Another post already uses this slug."
      : !slug
        ? "URL slug is required."
        : "Checked on the server when you publish.",
    "slug",
  );

  const redirectTarget = slug ? resolveBlogSlugRedirect(slug) : null;
  add(
    "slug_redirected",
    "Slug is a live URL, not a redirect",
    redirectTarget === null,
    redirectTarget
      ? `This slug redirects to /blog/${redirectTarget}. Choose a different slug before publishing, or edit the live post at that URL.`
      : !slug
        ? "URL slug is required."
        : "Slug is not a retired redirect.",
    "slug",
  );

  const keywordWords = new Set(keyword ? keyword.split(/\s+/) : []);
  const stopHits = slug
    .split("-")
    .filter((part) => part && STOPWORDS.has(part) && !keywordWords.has(part));
  add(
    "slug_stopwords",
    "Slug has no stop-word bloat",
    stopHits.length <= BLOG_GATE.maxSlugStopwords,
    stopHits.length === 0
      ? "Slug has no filler words."
      : `Filler words in slug: ${stopHits.join(", ")} (max ${BLOG_GATE.maxSlugStopwords}).`,
    "slug",
  );

  add(
    "slug_length",
    `Slug at most ${BLOG_GATE.maxSlugLength} characters`,
    Boolean(slug) && slug.length <= BLOG_GATE.maxSlugLength,
    !slug ? "URL slug is required." : `Slug is ${slug.length} characters.`,
    "slug",
  );

  // Content & media
  add(
    "word_count",
    `At least ${minWords} words (${postType})`,
    wordCount >= minWords,
    `Body has ${wordCount} words; ${postType} posts need ${minWords}.`,
    "contentBlocks",
  );

  const bodyWords = words(bodyText).length;
  const occurrences = countPhrase(bodyText.toLowerCase(), keyword);
  const kwWordCount = keywordWords.size ? keyword.split(/\s+/).length : 0;
  const density = bodyWords > 0 && kwWordCount > 0 ? (occurrences * kwWordCount) / bodyWords : 0;
  add(
    "keyword_density_cap",
    `Keyword density at most ${(BLOG_GATE.maxKeywordDensity * 100).toFixed(1)}%`,
    density <= BLOG_GATE.maxKeywordDensity,
    `Focus keyword used ${occurrences} time(s), ${(density * 100).toFixed(1)}% of body words.`,
    "contentBlocks",
  );

  const tocNeeded = wordCount >= BLOG_GATE.tocMinWords || h2Count >= BLOG_GATE.tocMinH2;
  add(
    "toc_required",
    "Table of contents on long posts",
    !tocNeeded || showToc,
    tocNeeded
      ? showToc
        ? "Table of contents is enabled."
        : `Long post (${BLOG_GATE.tocMinWords}+ words or ${BLOG_GATE.tocMinH2}+ H2s): turn on the table of contents.`
      : "Table of contents not required for this length.",
    "showToc",
  );

  const altProblems: string[] = [];
  if (!thumbnail) altProblems.push("cover image missing");
  else if (!altIsDescriptive(input.thumbnailAlt)) altProblems.push("cover image alt");
  let badBlockImages = 0;
  let badInline = 0;
  for (const block of blocks) {
    for (const img of block.images || []) {
      if (!altIsDescriptive(img.alt)) badBlockImages += 1;
    }
    for (const alt of inlineImgAlts(block.content || "")) {
      if (!altIsDescriptive(alt)) badInline += 1;
    }
  }
  if (badBlockImages > 0) altProblems.push(`${badBlockImages} block image(s)`);
  if (badInline > 0) altProblems.push(`${badInline} inline image(s)`);
  add(
    "image_alts",
    "Cover and every image have descriptive alt text",
    altProblems.length === 0,
    altProblems.length === 0
      ? "All images have descriptive alt text."
      : `Fix alt text (min ${BLOG_GATE.minAltLength} chars, not a filename): ${altProblems.join(", ")}.`,
    "thumbnailAlt",
  );

  const allHrefs = hrefs(bodyHtml);
  const internal = new Set(allHrefs.filter(isInternalHref)).size;
  const external = new Set(allHrefs.filter(isAuthoritativeExternalHref)).size;
  add(
    "internal_links",
    `At least ${BLOG_GATE.minInternalLinks} internal links`,
    internal >= BLOG_GATE.minInternalLinks,
    `Found ${internal} unique internal link(s) to Feezo pages.`,
    "contentBlocks",
  );

  const serverBroken = new Set(input.brokenLinks ?? []);
  const linkExists =
    input.linkExists ??
    ((path: string) =>
      !serverBroken.has(path) &&
      (staticPathExists(path) || /^\/(blog|author)\/[a-z0-9-]+$/.test(path)));
  const linkHrefs = [...allHrefs];
  for (const block of blocks) {
    for (const cta of block.ctas || []) {
      if ((cta.url || "").trim()) linkHrefs.push(cta.url!.trim());
    }
  }
  const broken = Array.from(
    new Set(
      Array.from(new Set(linkHrefs))
        .map(internalPath)
        .filter((path): path is string => path !== null && !linkExists(path)),
    ),
  );
  add(
    "broken_internal_links",
    "No broken internal links",
    broken.length === 0,
    broken.length === 0
      ? "Every internal link points at a live page."
      : `Broken or unpublished: ${broken.slice(0, 5).join(", ")}${broken.length > 5 ? "…" : ""}.`,
    "contentBlocks",
  );
  add(
    "external_link",
    `At least ${BLOG_GATE.minExternalLinks} authoritative external link`,
    external >= BLOG_GATE.minExternalLinks,
    `Found ${external} https link(s) to non-Feezo, non-social sources.`,
    "contentBlocks",
  );

  const lead = hasLeadCapture(input.leadPopup, blocks);
  add(
    "lead_capture",
    "Lead capture form enabled",
    lead,
    lead
      ? "A lead form with a contact field is active."
      : "Enable the lead popup or add a form CTA, with a phone/email field.",
    "leadPopup",
  );

  return checks;
}
