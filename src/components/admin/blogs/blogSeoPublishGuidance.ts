import type { SeoCheckStatus } from "@/lib/api/blog-seo";

export type SeoPublishGuide = {
  /** Human label for the check */
  label: string;
  /** Exact place in Feezo / infra to act */
  where: string;
  /** Deep-link style hint for writers */
  editorAnchor?: "blog-details" | "blog-seo" | "blog-content" | "blog-faqs" | "settings";
  /** Expert how-to by status (fallback uses fail) */
  how: Partial<Record<"pass" | "warn" | "fail" | "pending" | "skipped", string>>;
  /** Short professional principle (always shown for warn/fail) */
  expert: string;
};

/**
 * Post-publish SEO check guidance — where to fix + how, written for content operators.
 * Keys match SEO_CHECK_KEYS (+ GSC monitors).
 */
export const SEO_PUBLISH_GUIDANCE: Record<string, SeoPublishGuide> = {
  http_status: {
    label: "HTTP status",
    where: "Live URL · hosting / CDN / redirects (not the blog editor)",
    how: {
      pass: "Public URL returns HTTP 200 with no redirect hop — crawlers can fetch the article cleanly.",
      fail: "Open the live blog URL in an incognito window. Fix 4xx/5xx at Hostinger/CDN, or remove www↔apex / trailing-slash redirect chains so the final URL matches the sitemap loc exactly.",
      warn: "Investigate soft redirects or alternate hosts so Googlebot lands on one canonical URL.",
    },
    expert:
      "Googlebot treats redirect chains as weaker signals. One stable 200 URL = stronger crawl budget and cleaner canonicalization.",
  },
  indexable: {
    label: "Indexable",
    where: "Editor → SEO → Robots · also robots.txt on the site origin",
    editorAnchor: "blog-seo",
    how: {
      pass: "No noindex in meta/DB/X-Robots-Tag, and robots.txt allows the path.",
      fail: "Set Robots to “index, follow”. If robots.txt Disallow blocks /blog/, remove that rule on the marketing host. Confirm the live HTML has no meta robots noindex.",
    },
    expert:
      "Published posts must be crawlable. noindex + sitemap listing wastes crawl and confuses Search Console coverage.",
  },
  canonical: {
    label: "Canonical",
    where: "Editor → SEO → Canonical URL (leave blank to self-canonicalize)",
    editorAnchor: "blog-seo",
    how: {
      pass: "Exactly one absolute, self-referencing canonical on the live page.",
      fail: "Clear Canonical unless this is a reprint. Re-publish so the page emits one <link rel=\"canonical\"> pointing at this post’s public URL (https, correct host, matching slash policy).",
    },
    expert:
      "Multiple or relative canonicals split ranking signals. Self-canonical absolute HTTPS is the gold standard for unique articles.",
  },
  title_description: {
    label: "Title & description",
    where: "Editor → SEO → Meta title · Meta description",
    editorAnchor: "blog-seo",
    how: {
      pass: "Unique meta title/description within the configured length band (SERP title ≤60 after optional “| Feezo”).",
      warn: "Keep meta title ≤52 chars so “| Feezo” still fits in 60, description ~140–160, and the focus keyword near the front. Re-run after save.",
      fail: "Write a unique Meta title and Meta description — never reuse another post’s. Include the primary query + benefit + soft CTA in the description.",
    },
    expert:
      "Editor grade and SEO Checks use the same SERP title rules. Brand suffix is added only when it fits — a 100 score should not leave TITLE/DESC in warn.",
  },
  h1: {
    label: "H1",
    where: "Live template + Editor → Blog Details → Title (maps to page H1)",
    editorAnchor: "blog-details",
    how: {
      pass: "Live HTML has exactly one H1.",
      fail: "Ensure the post title is the sole H1. Remove extra H1s from content blocks (use H2/H3) and check the public template isn’t doubling the heading.",
    },
    expert:
      "One H1 = clear topical focus for crawlers and accessibility. Extra H1s dilute the primary entity of the page.",
  },
  links: {
    label: "Links",
    where: "Editor → Content Blocks → TipTap links · SEO Checks → Settings (min links / approved CTAs)",
    editorAnchor: "blog-content",
    how: {
      pass: "Enough healthy internal links; no broken content URLs; CTAs match approved phones/WhatsApp.",
      fail: "Add internal links to /signup, /pricing, or related /blog/… posts. Fix or remove 4xx links in content. Align tel:/wa.me links with approved numbers in SEO Checks → Settings.",
    },
    expert:
      "Internal links distribute PageRank and keep users in-funnel. Broken or unapproved CTAs hurt trust and conversion tracking.",
  },
  sitemap: {
    label: "Sitemap listing",
    where: "Public /sitemap.xml · publish pipeline (auto-list published posts)",
    how: {
      pass: "URL appears exactly once in sitemap.xml with sensible lastmod.",
      warn: "The check message shows the sitemap lastmod and the content date. Re-run after /sitemap.xml shows the content date. Re-save only if the stored content date is wrong.",
      fail: "Confirm the post is Published, then re-run checks. If still missing, fix sitemap generation so every published blog slug gets one <loc>.",
    },
    expert:
      "Sitemaps are discovery hints, not guarantees — but missing locs delay indexing for new/updated URLs.",
  },
  sitemap_health: {
    label: "Sitemap health",
    where: "Site-wide /sitemap.xml · noindex posts · redirecting locs",
    how: {
      pass: "Sitemap XML is valid; sampled blog locs don’t redirect or look spammy; noindex posts aren’t listed.",
      fail: "Remove noindex posts from the sitemap, fix redirecting blog URLs to 200 self-URLs, and purge spam-pattern locs. Re-deploy sitemap generation if XML is invalid.",
    },
    expert:
      "A dirty sitemap trains Google to distrust your submissions. Only indexable, 200, canonical URLs belong in it.",
  },
  indexnow: {
    label: "IndexNow",
    where: "Server .env → INDEXNOW_KEY · host {key}.txt on www.feezo.app · SEO Checks Settings alerts",
    how: {
      pass: "IndexNow accepted the URL ping — engines were notified of the change.",
      warn: "Add INDEXNOW_KEY to production API .env and publish https://www.feezo.app/{KEY}.txt containing the same key. Then Re-run this post.",
      fail: "Verify the key file is publicly reachable, key matches .env, and IndexNow endpoint isn’t blocking the host. Retry after fixing credentials.",
      skipped: "IndexNow skipped until INDEXNOW_KEY is configured on the API host.",
    },
    expert:
      "IndexNow doesn’t guarantee ranking — it accelerates discovery after publish/update. Pair it with a clean sitemap and GSC monitoring.",
  },
  gsc_index: {
    label: "GSC index",
    where: "Server .env → GSC_SERVICE_ACCOUNT_JSON + GSC_PROPERTY · Google Search Console",
    how: {
      pass: "Indexed, or still inside the first 72 hours after publish (Day-0 crawl lag is treated as pass so alerts stay quiet).",
      warn: "Still not indexed after the 72-hour grace (day 3–6). Confirm 200 + self canonical, then request indexing once in Search Console.",
      fail: "Still not indexed after day 7. Fix crawl blockers, strengthen internal links, request indexing once, then Re-run.",
      pending: "No Search Console result stored yet. Click Re-run so Feezo inspects this URL.",
    },
    expert:
      "A dash means no inspection was stored. Re-run writes GSC index. Day-0 “URL is unknown to Google” is normal for 48–72h and does not warn or alert.",
  },
  gsc_canonical: {
    label: "GSC canonical",
    where: "Editor → SEO → Canonical · Search Console URL Inspection (Google-selected canonical)",
    editorAnchor: "blog-seo",
    how: {
      pass: "Google-selected canonical matches the live public URL, or Google has not selected one yet because the URL is still awaiting index.",
      warn: "Rare intermediate state — Re-run after the next crawl. Prefer checking gsc_index for day-0 not-indexed coverage.",
      fail: "Clear a mistyped Canonical URL so the page emits the live /blog/{slug} URL, then Re-run.",
      pending: "No Search Console canonical result stored yet. Click Re-run.",
    },
    expert:
      "Day-0 “no Google canonical yet” is normal while gsc_index is still not indexed. A wrong CMS canonical that 404s is the usual real fail.",
  },
};

export function resolvePublishGuide(
  checkKey: string,
  status: string | undefined,
  apiMessage?: string,
): {
  guide: SeoPublishGuide | null;
  where: string;
  how: string;
  expert: string;
  label: string;
  apiMessage: string;
} {
  const guide = SEO_PUBLISH_GUIDANCE[checkKey] ?? null;
  const st = (status || "pending") as SeoCheckStatus;
  const how =
    guide?.how[st] ||
    guide?.how.fail ||
    guide?.how.warn ||
    (apiMessage?.trim()
      ? apiMessage
      : "Open Update on this post, fix the related SEO field, publish, then Re-run.");

  return {
    guide,
    label: guide?.label || checkKey,
    where: guide?.where || "Editor → Update this post · then Re-run checks",
    how,
    expert:
      guide?.expert ||
      "Treat each warn/fail as a crawl or snippet risk — fix before pushing more content live.",
    apiMessage: apiMessage?.trim() || "",
  };
}

export function isActionableSeoStatus(status: string | undefined): boolean {
  return status === "fail" || status === "warn" || status === "skipped";
}
