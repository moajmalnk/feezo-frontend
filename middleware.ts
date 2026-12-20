/**
 * Serve a real HTTP 404 for unknown paths while keeping SPA routes on index.html.
 * Prerendered marketing pages are left to the filesystem.
 * Blog posts: every user agent gets the same response — page meta, one JSON-LD @graph,
 * the server-rendered article in #root and a bootstrap JSON payload so React's first
 * render matches (no skeleton flash). `/blog/{slug}.md` or `Accept: text/markdown`
 * returns a Markdown version for AI agents. Author profiles at /author/{slug}.
 * Unknown / unpublished slugs return a real 404 to every user agent.
 * Blog index: live post list + Blog/ItemList JSON-LD in the prerendered HTML.
 * Dynamic sitemap, llms.txt and llms-full.txt merge published posts.
 */

import {
  BLOG_SSR_STYLE,
  blogCoverUrl,
  buildBlogBootstrapScript,
  buildBlogBotArticleHtml,
  buildBlogIndexGraphNodes,
  buildBlogMarkdown,
  buildBlogBotJsonLdScripts,
  buildBlogIndexListHtml,
  buildBlogPostMeta,
  blogModifiedAt,
  buildLlmsFullTxt,
  escapeHtml,
  fetchBlogLlmsEntries,
  fetchSitemapDataForBot,
  lookupBlogPublicDetail,
  replaceLlmsBlogList,
  BLOG_SITE_ORIGIN,
} from "./src/lib/seo/blogBotHtml.js";
import { isRedirectedBlogSlug, resolveBlogSlugRedirect } from "./src/lib/seo/blogSlugRedirects.js";
import {
  buildAuthorBootstrapScript,
  buildAuthorJsonLdScripts,
  buildAuthorMeta,
  buildAuthorPageHtml,
  lookupBlogAuthorProfile,
} from "./src/lib/seo/authorSeo.js";
import { BUILD_DATE } from "./src/lib/seo/buildMeta.generated.js";
import { blogCanonicalUrl, blogPath, normalizeBlogSlug } from "./src/lib/seo/canonical.js";
import { entityGraphScript } from "./src/lib/seo/entityGraph.js";

const PRERENDERED = new Set([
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
  "/school-fee-management-software-kerala",
  "/school-fee-management-software-uae",
  "/school-fee-management-software-saudi-arabia",
  "/school-fee-management-software-qatar",
  "/school-fee-management-software-kuwait",
  "/school-fee-management-software-oman",
  "/school-fee-management-software-bahrain",
]);

const SPA_PREFIXES = [
  "/login",
  "/signup",
  "/tenant",
  "/super-admin",
  "/family",
  "/forgot-password",
  "/reset-password",
  "/impersonate",
  "/privacy",
  "/terms",
  "/refund-policy",
  "/payment-policy",
  "/data-deletion",
  "/staff",
  "/parent",
  "/home",
  "/blog",
  "/author",
] as const;

const BOT_USER_AGENTS = [
  "googlebot",
  "bingbot",
  "yandex",
  "duckduckbot",
  "baiduspider",
  "facebookexternalhit",
  "twitterbot",
  "linkedinbot",
  "slackbot",
  "whatsapp",
  "telegrambot",
  "discordbot",
  "applebot",
  "pinterestbot",
  "screaming frog",
  "ahrefsbot",
  "semrushbot",
  // Answer engines / AI crawlers (GEO + citation eligibility)
  "gptbot",
  "chatgpt-user",
  "oai-searchbot",
  "claudebot",
  "anthropic-ai",
  "perplexitybot",
  "bytespider",
  "ccbot",
  "google-extended",
  "amazonbot",
  "meta-externalagent",
  "cohere-ai",
  "youbot",
  "diffbot",
];

/** Static marketing / legal lastmod = deploy date (scripts/write-build-meta.mjs). */
const STATIC_LASTMOD = BUILD_DATE;

const BLOG_POST_CACHE = "public, max-age=0, s-maxage=300, stale-while-revalidate=3600";

/** Indexable routes only — noindex pages (e.g. /signup) must never be listed. */
const STATIC_SITEMAP: { loc: string; changefreq: string; priority: string }[] = [
  { loc: "/", changefreq: "weekly", priority: "1.0" },
  { loc: "/why-feezo", changefreq: "monthly", priority: "0.9" },
  { loc: "/who-is-feezo-for", changefreq: "monthly", priority: "0.9" },
  { loc: "/product", changefreq: "monthly", priority: "0.9" },
  { loc: "/features", changefreq: "monthly", priority: "0.9" },
  { loc: "/features/school-fee-management", changefreq: "monthly", priority: "0.9" },
  { loc: "/features/school-accounting", changefreq: "monthly", priority: "0.9" },
  { loc: "/solutions", changefreq: "monthly", priority: "0.85" },
  { loc: "/solutions/kerala-schools", changefreq: "monthly", priority: "0.9" },
  { loc: "/solutions/cbse-schools", changefreq: "monthly", priority: "0.85" },
  { loc: "/solutions/tamil-nadu-schools", changefreq: "monthly", priority: "0.85" },
  { loc: "/solutions/karnataka-schools", changefreq: "monthly", priority: "0.85" },
  { loc: "/solutions/tuition-and-coaching-centres", changefreq: "monthly", priority: "0.85" },
  { loc: "/compare", changefreq: "monthly", priority: "0.85" },
  { loc: "/compare/feezo-vs-excel", changefreq: "monthly", priority: "0.9" },
  { loc: "/compare/feezo-vs-tally", changefreq: "monthly", priority: "0.9" },
  { loc: "/compare/feezo-vs-traditional-erp", changefreq: "monthly", priority: "0.9" },
  { loc: "/tools/fee-reminder-generator", changefreq: "monthly", priority: "0.85" },
  { loc: "/tools/late-fee-calculator", changefreq: "monthly", priority: "0.85" },
  { loc: "/tools/fee-collection-rate-calculator", changefreq: "monthly", priority: "0.85" },
  { loc: "/setup", changefreq: "monthly", priority: "0.8" },
  { loc: "/pricing", changefreq: "weekly", priority: "0.9" },
  { loc: "/where-we-serve", changefreq: "monthly", priority: "0.85" },
  { loc: "/about", changefreq: "monthly", priority: "0.6" },
  { loc: "/editorial-policy", changefreq: "yearly", priority: "0.5" },
  { loc: "/school-fee-management-software-kerala", changefreq: "monthly", priority: "0.85" },
  { loc: "/school-fee-management-software-uae", changefreq: "monthly", priority: "0.85" },
  { loc: "/school-fee-management-software-saudi-arabia", changefreq: "monthly", priority: "0.85" },
  { loc: "/school-fee-management-software-qatar", changefreq: "monthly", priority: "0.85" },
  { loc: "/school-fee-management-software-kuwait", changefreq: "monthly", priority: "0.85" },
  { loc: "/school-fee-management-software-oman", changefreq: "monthly", priority: "0.85" },
  { loc: "/school-fee-management-software-bahrain", changefreq: "monthly", priority: "0.85" },
  { loc: "/download", changefreq: "monthly", priority: "0.8" },
  { loc: "/contact", changefreq: "monthly", priority: "0.7" },
  { loc: "/support", changefreq: "monthly", priority: "0.7" },
  { loc: "/blog", changefreq: "daily", priority: "0.8" },
  { loc: "/terms", changefreq: "yearly", priority: "0.4" },
  { loc: "/privacy", changefreq: "yearly", priority: "0.4" },
  { loc: "/refund-policy", changefreq: "yearly", priority: "0.3" },
  { loc: "/payment-policy", changefreq: "yearly", priority: "0.3" },
  { loc: "/data-deletion", changefreq: "yearly", priority: "0.3" },
];

function isSpaPath(pathname: string): boolean {
  return SPA_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function hasFileExtension(pathname: string): boolean {
  const last = pathname.split("/").pop() ?? "";
  return last.includes(".");
}

function detectDownloadTarget(userAgent: string): "ios" | "android" | "other" {
  const value = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(value)) return "ios";
  if (/android/.test(value)) return "android";
  return "other";
}

function playStoreUrl(placement: string): string {
  const referrer = `utm_source=feezo.app&utm_medium=website&utm_campaign=download_${placement}`;
  return `https://play.google.com/store/apps/details?id=com.bzole.feezo&referrer=${encodeURIComponent(referrer)}`;
}

function appStoreUrl(placement: string): string {
  return `https://apps.apple.com/app/id6811416005?ct=download_${placement}&mt=8`;
}

function isBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return BOT_USER_AGENTS.some((bot) => ua.includes(bot));
}

/** Staff draft preview (?preview=1|true) must not get published edge meta. */
function isBlogPreviewRequest(url: URL): boolean {
  const preview = url.searchParams.get("preview");
  return preview === "1" || preview === "true";
}

function normalizePathname(pathname: string): string {
  if (pathname.length <= 1) return pathname || "/";
  return pathname.replace(/\/+$/, "") || "/";
}

function passthrough(): Response {
  return new Response(null, {
    headers: { "x-middleware-next": "1" },
  });
}

function replaceOrInsert(html: string, regex: RegExp, tag: string): string {
  return regex.test(html) ? html.replace(regex, tag) : html.replace("</head>", `${tag}\n</head>`);
}

function injectMeta(
  html: string,
  meta: {
    title: string;
    description: string;
    canonical: string;
    robots: string;
    ogTitle: string;
    ogDescription: string;
    ogImage: string;
    ogUrl: string;
    articlePublishedTime?: string;
    articleModifiedTime?: string;
    articleAuthor?: string;
  },
): string {
  html = replaceOrInsert(
    html,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(meta.title)}</title>`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+name=["']robots["'][^>]*>/i,
    `<meta name="robots" content="${escapeHtml(meta.robots)}" />`,
  );
  html = replaceOrInsert(
    html,
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${escapeHtml(meta.ogTitle)}" />`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${escapeHtml(meta.ogDescription)}" />`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${escapeHtml(meta.ogUrl)}" />`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+property=["']og:image["'][^>]*>/i,
    `<meta property="og:image" content="${escapeHtml(meta.ogImage)}" />`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+property=["']og:type["'][^>]*>/i,
    `<meta property="og:type" content="article" />`,
  );
  if (meta.articlePublishedTime) {
    html = replaceOrInsert(
      html,
      /<meta\s+property=["']article:published_time["'][^>]*>/i,
      `<meta property="article:published_time" content="${escapeHtml(meta.articlePublishedTime)}" />`,
    );
  }
  if (meta.articleModifiedTime) {
    html = replaceOrInsert(
      html,
      /<meta\s+property=["']article:modified_time["'][^>]*>/i,
      `<meta property="article:modified_time" content="${escapeHtml(meta.articleModifiedTime)}" />`,
    );
  }
  if (meta.articleAuthor) {
    html = replaceOrInsert(
      html,
      /<meta\s+property=["']article:author["'][^>]*>/i,
      `<meta property="article:author" content="${escapeHtml(meta.articleAuthor)}" />`,
    );
  }
  html = replaceOrInsert(
    html,
    /<meta\s+name=["']twitter:card["'][^>]*>/i,
    `<meta name="twitter:card" content="summary_large_image" />`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${escapeHtml(meta.ogTitle)}" />`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${escapeHtml(meta.ogDescription)}" />`,
  );
  html = replaceOrInsert(
    html,
    /<meta\s+name=["']twitter:image["'][^>]*>/i,
    `<meta name="twitter:image" content="${escapeHtml(meta.ogImage)}" />`,
  );
  return html;
}

function injectHeadScripts(html: string, scripts: string): string {
  if (!scripts) return html;
  return html.replace("</head>", `${scripts}\n</head>`);
}

/** Remove homepage boot markup so bot HTML has exactly one H1 (the article). */
function stripBootShells(html: string): string {
  let next = html.replace(/<!--feezo-boot-start-->[\s\S]*?<!--feezo-boot-end-->\s*/gi, "");
  // Fallback if markers were stripped from the built HTML
  if (/id=["']boot-shell["']/i.test(next)) {
    next = next.replace(
      /<div\s+id=["']boot-shell["'][\s\S]*?(?=<div\s+id=["'](?:app-boot-shell|root)["'])/i,
      "",
    );
  }
  if (/id=["']app-boot-shell["']/i.test(next)) {
    next = next.replace(/<div\s+id=["']app-boot-shell["'][\s\S]*?(?=<div\s+id=["']root["'])/i, "");
  }
  if (!/\bclass=["'][^"']*\bno-boot\b/i.test(next)) {
    next = next.replace(/<html([^>]*)>/i, '<html$1 class="no-boot">');
  }
  return next;
}

/**
 * /blog/* rewrites to the prerendered homepage; drop its JSON-LD and #seo-content
 * (which carries the homepage H1) so blog HTML has one H1 and one schema set.
 */
function stripPrerenderedHomepage(html: string): string {
  return html
    .replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi, "")
    .replace(/<(?:div|main)\s+id=["']seo-content["'][\s\S]*?(?=<div\s+id=["']root["'])/i, "");
}

function applyNoindex(html: string): string {
  const withoutCanonical = html.replace(/<link\s+rel=["']canonical["'][^>]*>\s*/gi, "");
  return replaceOrInsert(
    withoutCanonical,
    /<meta\s+name=["']robots["'][^>]*>/i,
    `<meta name="robots" content="noindex, nofollow" />`,
  );
}

/** /login is a utility page: crawlable noindex, and no inherited homepage canonical. */
function applyLoginNoindex(html: string): string {
  const withoutCanonical = html.replace(/<link\s+rel=["']canonical["'][^>]*>\s*/gi, "");
  return replaceOrInsert(
    withoutCanonical,
    /<meta\s+name=["']robots["'][^>]*>/i,
    `<meta name="robots" content="noindex, follow" />`,
  );
}

async function rewriteHtml(
  upstream: Response,
  transform: (html: string) => string,
  init: { status?: number; cacheControl: string; noindex?: boolean; vary?: string },
): Promise<Response> {
  const contentType = upstream.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return upstream;
  const html = transform(await upstream.text());
  const headers = new Headers(upstream.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");
  headers.set("cache-control", init.cacheControl);
  if (init.noindex) headers.set("x-robots-tag", "noindex, nofollow");
  if (init.vary) headers.set("vary", init.vary);
  return new Response(html, {
    status: init.status ?? upstream.status,
    headers,
  });
}

function textResponse(body: string, cacheControl = "public, max-age=3600"): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": cacheControl,
    },
  });
}

async function notFoundPage(origin: string): Promise<Response> {
  const page = await fetch(new URL("/not-found.html", origin));
  return new Response(page.body, {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "max-age=0, must-revalidate",
      "x-robots-tag": "noindex",
    },
  });
}

/** LCP cover preload — the browser fetches it before parsing the body. */
function coverPreloadTag(href: string | null): string {
  return href
    ? `<link rel="preload" as="image" href="${escapeHtml(href)}" fetchpriority="high" />`
    : "";
}

function wantsMarkdown(request: Request): boolean {
  const accept = (request.headers.get("accept") || "").toLowerCase();
  return accept.includes("text/markdown") && !accept.startsWith("text/html");
}

function markdownResponse(body: string, canonical: string): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": BLOG_POST_CACHE,
      link: `<${canonical}>; rel="canonical"`,
      "x-robots-tag": "noindex",
      vary: "Accept",
    },
  });
}

const INDEXNOW_KEY_RE = /^\/([A-Za-z0-9-]{8,128})\.txt$/;

function injectArticleIntoRoot(html: string, articleHtml: string): string {
  if (!articleHtml) return html;
  const next = stripBootShells(html);
  if (/<div\s+id=["']root["']\s*>\s*<\/div>/i.test(next)) {
    return next.replace(
      /<div\s+id=["']root["']\s*>\s*<\/div>/i,
      `<div id="root">${articleHtml}</div>`,
    );
  }
  return next.replace("</body>", `${articleHtml}\n</body>`);
}

async function collectSitemapEntries(): Promise<
  { loc: string; lastmod: string; changefreq: string; priority: string }[]
> {
  const { blogs, authors } = await fetchSitemapDataForBot();
  const newestBlog = blogs
    .map((blog) => blogModifiedAt(blog).slice(0, 10))
    .filter(Boolean)
    .sort()
    .pop();
  const entries = STATIC_SITEMAP.map((route) => ({
    loc: `${BLOG_SITE_ORIGIN}${route.loc === "/" ? "/" : route.loc}`,
    lastmod:
      route.loc === "/blog" && newestBlog && newestBlog > STATIC_LASTMOD
        ? newestBlog
        : STATIC_LASTMOD,
    changefreq: route.changefreq,
    priority: route.priority,
  }));
  for (const blog of blogs) {
    const lastmod = (blogModifiedAt(blog) || STATIC_LASTMOD).slice(0, 10);
    const clean = normalizeBlogSlug(blog.slug);
    if (!clean || clean.includes(".") || clean.includes("?") || isRedirectedBlogSlug(clean))
      continue;
    entries.push({
      loc: blogCanonicalUrl(clean),
      lastmod,
      changefreq: "weekly",
      priority: "0.7",
    });
  }
  for (const author of authors) {
    entries.push({
      loc: `${BLOG_SITE_ORIGIN}/author/${encodeURIComponent(author.slug)}`,
      lastmod: (author.lastPostAt || author.updatedAt || STATIC_LASTMOD).slice(0, 10),
      changefreq: "monthly",
      priority: "0.5",
    });
  }
  return entries;
}

async function buildSitemapXml(): Promise<string> {
  const entries = await collectSitemapEntries();
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const entry of entries) {
    lines.push(`  <url>
    <loc>${entry.loc}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`);
  }
  lines.push("</urlset>");
  return lines.join("\n");
}

async function buildSitemapTxt(): Promise<string> {
  const entries = await collectSitemapEntries();
  const lines = [
    "# Feezo public URL list (plain-text sitemap)",
    `# Canonical host: ${BLOG_SITE_ORIGIN}`,
    `# Generated: ${new Date().toISOString().slice(0, 10)}`,
    "# Prefer https://www.feezo.app (apex redirects here).",
    `# Also see: ${BLOG_SITE_ORIGIN}/sitemap.xml, ${BLOG_SITE_ORIGIN}/llms.txt and ${BLOG_SITE_ORIGIN}/llms-full.txt`,
    "",
  ];
  for (const entry of entries) {
    lines.push(entry.loc);
  }
  lines.push("");
  return lines.join("\n");
}

type SearchHit = {
  title: string;
  path: string;
  type: "Page" | "Solution" | "Compare" | "Tool" | "Location" | "Article";
  summary: string;
};

const SEARCH_PAGES: SearchHit[] = [
  {
    title: "Feezo school fee management software",
    path: "/",
    type: "Page",
    summary:
      "School fee management and accounting software for schools, tuition centres and academies in Kerala, India and the Gulf.",
  },
  {
    title: "Why schools choose Feezo",
    path: "/why-feezo",
    type: "Page",
    summary:
      "Replace paper receipts, Excel registers and manual parent follow-ups with one fee collection system.",
  },
  {
    title: "Who Feezo is for",
    path: "/who-is-feezo-for",
    type: "Page",
    summary:
      "Fee management software for schools, tuition centres, coaching institutes, madrasas and academies.",
  },
  {
    title: "Feezo product overview",
    path: "/product",
    type: "Page",
    summary:
      "School ERP for fee collection, online receipts, reminders, dues tracking, reports and school accounts.",
  },
  {
    title: "School fee software features",
    path: "/features",
    type: "Page",
    summary: "Online fee receipts, parent reminders, dues tracking, reports and school accounts.",
  },
  {
    title: "School fee management features",
    path: "/features/school-fee-management",
    type: "Page",
    summary: "Collect fees, issue receipts and track pending fees for each student.",
  },
  {
    title: "School accounting features",
    path: "/features/school-accounting",
    type: "Page",
    summary: "Track income, expenses and cash position on one school accounts dashboard.",
  },
  {
    title: "Fee management solutions",
    path: "/solutions",
    type: "Solution",
    summary:
      "Fee software for Kerala, CBSE, Tamil Nadu and Karnataka schools, plus tuition and coaching centres.",
  },
  {
    title: "Fee software for Kerala schools",
    path: "/solutions/kerala-schools",
    type: "Solution",
    summary: "School fee management for Kerala schools and academies.",
  },
  {
    title: "Fee software for CBSE schools",
    path: "/solutions/cbse-schools",
    type: "Solution",
    summary: "Fee collection and receipts for CBSE schools.",
  },
  {
    title: "Fee software for Tamil Nadu schools",
    path: "/solutions/tamil-nadu-schools",
    type: "Solution",
    summary: "Fee collection and school accounts for Tamil Nadu schools.",
  },
  {
    title: "Fee software for Karnataka schools",
    path: "/solutions/karnataka-schools",
    type: "Solution",
    summary: "Fee collection and school accounts for Karnataka schools.",
  },
  {
    title: "Fee software for tuition and coaching centres",
    path: "/solutions/tuition-and-coaching-centres",
    type: "Solution",
    summary: "Monthly and course fee collection for tuition centres and coaching institutes.",
  },
  {
    title: "Compare Feezo",
    path: "/compare",
    type: "Compare",
    summary: "Compare Feezo with Excel, Tally and traditional school ERP.",
  },
  {
    title: "Feezo vs Excel",
    path: "/compare/feezo-vs-excel",
    type: "Compare",
    summary: "Replace Excel fee registers with receipts, dues tracking and reminders.",
  },
  {
    title: "Feezo vs Tally",
    path: "/compare/feezo-vs-tally",
    type: "Compare",
    summary:
      "Fee collection and school accounts without using a general accounting package for daily fee work.",
  },
  {
    title: "Feezo vs traditional school ERP",
    path: "/compare/feezo-vs-traditional-erp",
    type: "Compare",
    summary: "A mini ERP focused on fees and school accounts.",
  },
  {
    title: "Fee reminder generator",
    path: "/tools/fee-reminder-generator",
    type: "Tool",
    summary: "Draft fee reminder messages for parents.",
  },
  {
    title: "Late fee calculator",
    path: "/tools/late-fee-calculator",
    type: "Tool",
    summary: "Calculate late fees for pending school payments.",
  },
  {
    title: "Fee collection rate calculator",
    path: "/tools/fee-collection-rate-calculator",
    type: "Tool",
    summary: "Measure how much of billed school fees has been collected.",
  },
  {
    title: "Feezo setup",
    path: "/setup",
    type: "Page",
    summary: "Create a school account, add students, set fee structures and start collecting.",
  },
  {
    title: "Feezo pricing",
    path: "/pricing",
    type: "Page",
    summary: "INR plans for school fee software, with a 14-day free trial.",
  },
  {
    title: "Where Feezo serves",
    path: "/where-we-serve",
    type: "Location",
    summary: "School fee software for Kerala, India and Gulf countries.",
  },
  {
    title: "Feezo school fee software for Kerala offices",
    path: "/school-fee-management-software-kerala",
    type: "Location",
    summary:
      "INR fee collection, receipts and Malappuram support for Kerala schools and academies.",
  },
  {
    title: "School fee management software in the UAE",
    path: "/school-fee-management-software-uae",
    type: "Location",
    summary: "Fee collection for schools and institutes serving Indian families in the UAE.",
  },
  {
    title: "School fee management software in Saudi Arabia",
    path: "/school-fee-management-software-saudi-arabia",
    type: "Location",
    summary: "Fee collection for schools and institutes serving Indian families in Saudi Arabia.",
  },
  {
    title: "School fee management software in Qatar",
    path: "/school-fee-management-software-qatar",
    type: "Location",
    summary: "Fee collection for schools and institutes serving Indian families in Qatar.",
  },
  {
    title: "School fee management software in Kuwait",
    path: "/school-fee-management-software-kuwait",
    type: "Location",
    summary: "Fee collection for schools and institutes serving Indian families in Kuwait.",
  },
  {
    title: "School fee management software in Oman",
    path: "/school-fee-management-software-oman",
    type: "Location",
    summary: "Fee collection for schools and institutes serving Indian families in Oman.",
  },
  {
    title: "School fee management software in Bahrain",
    path: "/school-fee-management-software-bahrain",
    type: "Location",
    summary: "Fee collection for schools and institutes serving Indian families in Bahrain.",
  },
  {
    title: "Download the Feezo app",
    path: "/download",
    type: "Page",
    summary: "Feezo for iOS and Android.",
  },
  {
    title: "Contact Feezo",
    path: "/contact",
    type: "Page",
    summary: "Sales and demo enquiries for Feezo school fee software.",
  },
  {
    title: "Feezo support",
    path: "/support",
    type: "Page",
    summary: "Help topics for school fee collection, receipts and accounts.",
  },
  {
    title: "Feezo blog",
    path: "/blog",
    type: "Article",
    summary: "Guides on school fee collection, receipts, reminders and Excel replacement.",
  },
  {
    title: "About Feezo",
    path: "/about",
    type: "Page",
    summary: "Feezo is operated by MAC ADZ in Malappuram, Kerala.",
  },
];

function searchTokens(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);
}

function scoreSearchHit(hit: SearchHit, tokens: string[]): number {
  const title = hit.title.toLowerCase();
  const hay = `${hit.title} ${hit.summary} ${hit.path} ${hit.type}`.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (title.includes(token)) score += 5;
    else if (hay.includes(token)) score += 2;
  }
  return score;
}

function searchMarkdown(statusLine: string, body: string, status: number): Response {
  return new Response(`${statusLine}\n\n${body}\n`, {
    status,
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=300",
      "x-robots-tag": "noindex",
      "access-control-allow-origin": "*",
    },
  });
}

async function siteSearchResponse(url: URL): Promise<Response> {
  const query = (url.searchParams.get("q") || "").trim();
  if (!query) {
    return searchMarkdown(
      '# Search results for: ""',
      "Add a query: `/.well-known/search?q=fee%20receipt`.",
      400,
    );
  }

  const tokens = searchTokens(query);
  const blogs = (await fetchBlogLlmsEntries()) ?? [];
  const catalog: SearchHit[] = [
    ...SEARCH_PAGES,
    ...blogs.map((blog) => ({
      title: blog.title,
      path: blogPath(blog.slug),
      type: "Article" as const,
      summary:
        blog.metaDescription?.trim() ||
        blog.excerpt?.trim() ||
        "Feezo blog guide on school fee management.",
    })),
  ];

  const ranked = catalog
    .map((hit) => ({ hit, score: scoreSearchHit(hit, tokens) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.hit.title.localeCompare(b.hit.title))
    .slice(0, 10);

  const lines = ranked.length
    ? ranked.map((item, index) => {
        const href = `${BLOG_SITE_ORIGIN}${item.hit.path}`;
        return `${index + 1}. [${item.hit.title}](${href}) (${item.hit.type})\n   ${item.hit.summary}`;
      })
    : ["No matching Feezo pages. Try a shorter query, or read https://www.feezo.app/llms.txt."];

  return searchMarkdown(
    `# Search results for: "${query.replace(/"/g, "")}"`,
    lines.join("\n\n"),
    200,
  );
}

/**
 * Keep middleware OFF the marketing homepage and other static prerenders.
 * A catch-all matcher cold-starts Edge on every `/` hit and can add multi-second
 * TTFB in Lighthouse (document latency), which tanks LCP / Speed Index.
 * Soft 404s for unknown paths fall through to the Vite SPA rewrite.
 */
export const config = {
  matcher: [
    "/login",
    "/login/:path*",
    "/signup/school",
    "/signup/school/",
    "/get",
    "/get/",
    "/blog/:path*",
    "/author",
    "/author/:path*",
    "/sitemap.xml",
    "/sitemap.txt",
    "/llms.txt",
    "/llms-full.txt",
    "/.well-known/search",
    "/.well-known/agent-skills/site-search/SKILL.md",
    // IndexNow ownership file (key from INDEXNOW_KEY); other .txt names pass through.
    "/:key([A-Za-z0-9-]{8,128}).txt",
  ],
};

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;

  if (pathname === "/.well-known/search") {
    return siteSearchResponse(url);
  }
  if (pathname === "/.well-known/agent-skills/site-search/SKILL.md") {
    return passthrough();
  }

  if (pathname === "/sitemap.xml") {
    const xml = await buildSitemapXml();
    return new Response(xml, {
      status: 200,
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    });
  }

  if (pathname === "/sitemap.txt") {
    const txt = await buildSitemapTxt();
    return new Response(txt, {
      status: 200,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    });
  }

  if (pathname === "/llms.txt" || pathname === "/llms-full.txt") {
    // /llms.txt is the hand-written static file; llms-full.txt builds on it.
    const staticRes = await fetch(
      pathname === "/llms.txt" ? request : new URL("/llms.txt", url.origin),
    );
    const base = staticRes.ok ? await staticRes.text() : "";
    const blogs = await fetchBlogLlmsEntries();
    if (pathname === "/llms.txt") {
      if (!base) return passthrough();
      return textResponse(blogs ? replaceLlmsBlogList(base, blogs) : base);
    }
    if (!base && !blogs) return passthrough();
    return textResponse(blogs ? buildLlmsFullTxt(base, blogs) : base);
  }

  const indexNowMatch = pathname.match(INDEXNOW_KEY_RE);
  if (indexNowMatch) {
    const key = (typeof process !== "undefined" ? process.env.INDEXNOW_KEY : "")?.trim();
    if (key && indexNowMatch[1] === key) {
      return textResponse(key, "public, max-age=86400");
    }
    // Ownership probe for a non-matching or missing key — do not serve a wrong body.
    if (!key) {
      console.warn(
        "[feezo IndexNow] INDEXNOW_KEY is not set on Vercel; cannot serve /{KEY}.txt. Set the same key as the API host.",
      );
    } else if (indexNowMatch[1] !== key) {
      console.warn(
        "[feezo IndexNow] .txt path does not match INDEXNOW_KEY (request rejected with passthrough/404).",
      );
    }
    return passthrough();
  }

  // Markdown for AI agents: /blog/{slug}.md
  const mdMatch = pathname.match(/^\/blog\/([a-z0-9-]+)\.md$/i);
  if (mdMatch) {
    const slug = mdMatch[1]!.toLowerCase();
    // Markdown copies stay on their own URL and carry X-Robots-Tag: noindex.
    // Slug redirects apply only to the HTML post URL.
    const lookup = await lookupBlogPublicDetail(slug);
    if (lookup.status === "found") {
      return markdownResponse(
        buildBlogMarkdown(lookup.blog, slug),
        buildBlogPostMeta(lookup.blog, slug).canonical,
      );
    }
    if (lookup.status === "missing") return notFoundPage(url.origin);
    return new Response("Temporarily unavailable", {
      status: 503,
      headers: { "retry-after": "60" },
    });
  }

  // No author index page: send /author and /author/ to the blog hub in one hop.
  if (url.pathname === "/author" || url.pathname === "/author/") {
    const destination = new URL(request.url);
    destination.pathname = "/blog";
    destination.search = "";
    return Response.redirect(destination.toString(), 301);
  }

  // Permanent redirects for renamed blog slugs, including a trailing slash, in one hop.
  if (pathname.startsWith("/blog/")) {
    const parts = normalizePathname(pathname).split("/").filter(Boolean);
    if (parts.length === 2 && !parts[1]!.includes(".")) {
      const targetSlug = resolveBlogSlugRedirect(parts[1]!);
      if (targetSlug) {
        const destination = new URL(`/blog/${targetSlug}`, BLOG_SITE_ORIGIN);
        destination.search = url.search;
        return Response.redirect(destination.toString(), 301);
      }
    }
  }

  if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
    const destination = new URL(request.url);
    destination.pathname = normalizePathname(url.pathname);
    return Response.redirect(destination.toString(), 301);
  }

  const normalized = normalizePathname(pathname);

  if (normalized === "/get") {
    const target = detectDownloadTarget(request.headers.get("user-agent") || "");
    const destination =
      target === "android"
        ? playStoreUrl("hero")
        : target === "ios"
          ? appStoreUrl("hero")
          : `${BLOG_SITE_ORIGIN}/download`;
    return new Response(null, {
      status: 302,
      headers: {
        location: destination,
        "x-robots-tag": "noindex",
        "cache-control": "private, no-store",
        vary: "User-Agent",
      },
    });
  }

  if (normalized === "/login" || normalized === "/signup/school") {
    const response = await rewriteHtml(await fetch(request), applyLoginNoindex, {
      cacheControl: "public, max-age=0, must-revalidate",
    });
    response.headers.set("x-robots-tag", "noindex, follow");
    return response;
  }

  // Blog index: live crawlable post list + one @graph (site entities + Blog / ItemList).
  if (normalized === "/blog") {
    const blogs = await fetchBlogLlmsEntries();
    if (!blogs?.length) return passthrough();
    const graph = entityGraphScript([
      ...buildBlogIndexGraphNodes(blogs),
      {
        "@type": "BreadcrumbList",
        "@id": `${BLOG_SITE_ORIGIN}/blog#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Feezo", item: `${BLOG_SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${BLOG_SITE_ORIGIN}/blog` },
        ],
      },
    ]);
    return rewriteHtml(
      await fetch(request),
      (html) =>
        injectHeadScripts(
          html
            .replace(
              /<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi,
              "",
            )
            .replace("<!--feezo-blog-list-->", buildBlogIndexListHtml(blogs)),
          graph,
        ),
      { cacheControl: "public, max-age=0, s-maxage=300, stale-while-revalidate=86400" },
    );
  }

  if (normalized.startsWith("/author/")) {
    const parts = normalized.split("/").filter(Boolean);
    if (parts.length !== 2) return notFoundPage(url.origin);
    const lookup = await lookupBlogAuthorProfile(parts[1]!);
    if (lookup.status === "error") return passthrough();
    if (lookup.status === "missing") return notFoundPage(url.origin);
    const profile = lookup.profile;
    return rewriteHtml(
      await fetch(request),
      (html) => {
        let next = injectMeta(stripPrerenderedHomepage(html), buildAuthorMeta(profile));
        next = next.replace(
          /<meta\s+property=["']og:type["'][^>]*>/i,
          '<meta property="og:type" content="profile" />',
        );
        next = injectHeadScripts(next, `${buildAuthorJsonLdScripts(profile)}\n${BLOG_SSR_STYLE}`);
        next = injectArticleIntoRoot(next, buildAuthorPageHtml(profile));
        return next.replace("</body>", `${buildAuthorBootstrapScript(profile)}\n</body>`);
      },
      { cacheControl: BLOG_POST_CACHE },
    );
  }

  if (normalized.startsWith("/blog/")) {
    const parts = normalized.split("/").filter(Boolean);
    if (parts.length === 2) {
      // Staff draft preview: authenticated client render, never indexable.
      if (isBlogPreviewRequest(url)) {
        return rewriteHtml(
          await fetch(request),
          (html) => applyNoindex(stripPrerenderedHomepage(html)),
          { cacheControl: "private, no-store", noindex: true },
        );
      }

      // Identical HTML for every user agent (rendering parity — no cloaking).
      const slug = parts[1]!;
      const bot = isBot(request.headers.get("user-agent"));
      const lookup = await lookupBlogPublicDetail(slug);
      // API outage: serve the SPA rather than 404-ing live posts.
      if (lookup.status === "error") return passthrough();
      if (lookup.status === "missing") {
        if (bot) return notFoundPage(url.origin);
        // Browsers keep the SPA "Article not found" UX, but with a real 404 status.
        return rewriteHtml(
          await fetch(request),
          (html) => applyNoindex(stripPrerenderedHomepage(html)),
          { status: 404, cacheControl: "max-age=0, must-revalidate", noindex: true },
        );
      }
      const blog = lookup.blog;
      const meta = buildBlogPostMeta(blog, slug);
      if (wantsMarkdown(request))
        return markdownResponse(buildBlogMarkdown(blog, slug), meta.canonical);
      const headScripts = [
        coverPreloadTag(blogCoverUrl(blog)),
        `<link rel="alternate" type="text/markdown" href="${escapeHtml(blogCanonicalUrl(slug))}.md" />`,
        buildBlogBotJsonLdScripts(blog, slug),
        BLOG_SSR_STYLE,
      ].join("\n");
      return rewriteHtml(
        await fetch(request),
        (html) => {
          let next = injectMeta(stripPrerenderedHomepage(html), meta);
          next = injectHeadScripts(next, headScripts);
          next = injectArticleIntoRoot(next, buildBlogBotArticleHtml(blog, slug));
          return next.replace("</body>", `${buildBlogBootstrapScript(blog, slug)}\n</body>`);
        },
        { cacheControl: BLOG_POST_CACHE, vary: "Accept" },
      );
    }
  }

  if (hasFileExtension(pathname) || PRERENDERED.has(normalized) || isSpaPath(normalized)) {
    return passthrough();
  }

  return notFoundPage(url.origin);
}
