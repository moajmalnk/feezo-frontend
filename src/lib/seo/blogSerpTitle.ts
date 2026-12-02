/** SERP title budget Google typically displays before truncation. */
export const BLOG_SERP_TITLE_MAX = 60;
export const BLOG_BRAND_SUFFIX = " | Feezo";

/** Collapse internal whitespace so length checks match live HTML. */
export function normalizeBlogTitleWhitespace(title: string): string {
  return title.trim().replace(/\s+/g, " ");
}

/**
 * Build the document/SERP title shown to crawlers.
 * Appends "| Feezo" only when it fits the SERP budget — never inflate past max.
 */
export function formatBlogSerpTitle(
  titleBase: string,
  maxLen: number = BLOG_SERP_TITLE_MAX,
): string {
  const trimmed = normalizeBlogTitleWhitespace(titleBase);
  if (!trimmed) return "Feezo Blog";
  if (/\|\s*feezo\s*$/i.test(trimmed)) return trimmed;
  const branded = `${trimmed}${BLOG_BRAND_SUFFIX}`;
  return branded.length <= maxLen ? branded : trimmed;
}

/** Max length authors should type so branded SERP title still fits. */
export function blogMetaTitleBudget(maxLen: number = BLOG_SERP_TITLE_MAX): number {
  return Math.max(1, maxLen - BLOG_BRAND_SUFFIX.length);
}
