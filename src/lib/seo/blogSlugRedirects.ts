/**
 * Permanent blog slug redirects (301) for Google-indexed URL changes.
 * Keep old → new only. Never serve content on the old slug (duplicate risk).
 */
export const BLOG_SLUG_REDIRECTS: Record<string, string> = {
  // Indexed 404s (Nov 2026 slug updates)
  "what-parents-expect-from-school-fee-systems":
    "school-fee-management-system-parents",
  "choose-school-fee-management-software-india":
    "school-fee-management-software-india",
  // Dec 2026 slug updates
  "stop-chasing-school-fee-payments": "school-fee-collection-stop-chasing-payments",
  "track-fee-dues-without-excel": "replace-excel-for-school-fee-collection",
  "track-school-fee-dues-without-excel": "replace-excel-for-school-fee-collection",
  "multi-branch-fee-collection-for-growing-academies":
    "multi-branch-fee-collection-academies",
  "online-fee-receipts-vs-handwritten-receipts":
    "online-fee-receipts-vs-handwritten",
  "fee-management-software-small-schools":
    "fee-management-software-for-small-schools",
};

export function resolveBlogSlugRedirect(slug: string): string | null {
  const key = slug.trim().toLowerCase().replace(/^\/+|\/+$/g, "");
  if (!key) return null;
  return BLOG_SLUG_REDIRECTS[key] ?? null;
}

/** Retired slugs stay as redirects and must not appear as live cards or sitemap URLs. */
export function isRedirectedBlogSlug(slug: string): boolean {
  return resolveBlogSlugRedirect(slug) !== null;
}

export function withoutRedirectedBlogSlugs<T extends { slug: string }>(items: T[]): T[] {
  return items.filter((item) => !isRedirectedBlogSlug(item.slug));
}
