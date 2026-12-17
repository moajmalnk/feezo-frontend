/** Edge-safe canonical URL helpers shared by the app, middleware and prerender parity. */
export const CANONICAL_ORIGIN = "https://www.feezo.app";

/**
 * "/blog/x/?utm=1#a" → "/blog/x"; keeps "/" for the homepage.
 * Always strips query/hash so tracking params (utm_*, fbclid, gclid, etc.) never enter canonicals.
 * Collapses accidental `//` segments (e.g. `/blog//slug` from a leading-slash slug).
 */
export function normalizeCanonicalPath(pathname: string): string {
  const path = (pathname || "/").replace(/[?#].*$/, "").replace(/\/{2,}/g, "/");
  if (path === "/" || path === "") return "/";
  const trimmed = path.replace(/\/+$/, "");
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function canonicalUrl(pathname: string): string {
  const path = normalizeCanonicalPath(pathname);
  return path === "/" ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${path}`;
}

/**
 * Strip leading/trailing slashes and collapse internals so `/blog/${slug}` never becomes `/blog//…`.
 * Returns "" for empty/invalid input.
 */
export function normalizeBlogSlug(slug: string | null | undefined): string {
  if (!slug) return "";
  return String(slug)
    .trim()
    .replace(/^\/+/, "")
    .replace(/\/+$/, "")
    .replace(/\/{2,}/g, "/")
    .replace(/^blog\//i, "");
}

/** Path only: `/blog/my-slug` (no trailing slash). */
export function blogPath(slug: string | null | undefined): string {
  const clean = normalizeBlogSlug(slug);
  return clean ? `/blog/${clean}` : "/blog";
}

/** Absolute canonical: `https://www.feezo.app/blog/my-slug`. */
export function blogCanonicalUrl(slug: string | null | undefined): string {
  const clean = normalizeBlogSlug(slug);
  return clean ? canonicalUrl(`/blog/${clean}`) : canonicalUrl("/blog");
}

/**
 * Absolute URL → canonical form. URLs on feezo.app (any subdomain casing / apex) are
 * rebuilt on the www origin without query or trailing slash; other hosts pass through.
 */
export function normalizeCanonicalUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return value;
  if (value.startsWith("/")) return canonicalUrl(value);
  try {
    const url = new URL(value);
    if (/(^|\.)feezo\.app$/i.test(url.hostname)) return canonicalUrl(url.pathname);
    return value;
  } catch {
    return value;
  }
}
