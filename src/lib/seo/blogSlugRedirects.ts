/**
 * Permanent blog slug redirects (301) for Google-indexed URL changes.
 * Keep old → new only. Never serve content on the old slug (duplicate risk).
 */
export const BLOG_SLUG_REDIRECTS: Record<string, string> = {
  // Indexed 404s (Nov 2026 slug updates)
  "what-parents-expect-from-school-fee-systems": "school-fee-management-system-parents",
  "choose-school-fee-management-software-india": "best-school-fee-management-software-in-india",
  "school-fee-management-software-india": "best-school-fee-management-software-in-india",
  "school-fee-management-software-cost-under-9500-year":
    "school-fee-management-software-price-india",
  "fee-management-software-for-coaching-academies-india":
    "fee-management-software-for-tuition-centres",
  // Dec 2026 slug updates
  "stop-chasing-school-fee-payments": "school-fee-collection-stop-chasing-payments",
  "track-fee-dues-without-excel": "track-school-fee-dues-without-excel",
  "multi-branch-fee-collection-for-growing-academies": "multi-branch-fee-collection-academies",
  "online-fee-receipts-vs-handwritten-receipts": "online-fee-receipts-vs-handwritten",
  "fee-management-software-small-schools": "fee-management-software-for-small-schools",
};

export function resolveBlogSlugRedirect(slug: string): string | null {
  const key = slug
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "");
  if (!key) return null;
  return BLOG_SLUG_REDIRECTS[key] ?? null;
}

/**
 * Point links at redirected blog posts to their final URLs.
 * Image filenames that contain an old slug keep their extension and stay unchanged.
 */
export function rewriteRedirectedBlogLinks(text: string): string {
  if (!text || !text.includes("/blog/")) return text;
  return text.replace(/\/blog\/([a-z0-9-]+)(?![A-Za-z0-9._-])/gi, (match, slug: string) => {
    const target = resolveBlogSlugRedirect(slug);
    return target ? `/blog/${target}` : match;
  });
}

/** Retired slugs stay as redirects and must not appear as live cards or sitemap URLs. */
export function isRedirectedBlogSlug(slug: string): boolean {
  return resolveBlogSlugRedirect(slug) !== null;
}

export function withoutRedirectedBlogSlugs<T extends { slug: string }>(items: T[]): T[] {
  return items.filter((item) => !isRedirectedBlogSlug(item.slug));
}
