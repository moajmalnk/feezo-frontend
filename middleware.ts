/**
 * Serve a real HTTP 404 for unknown paths while keeping SPA routes on index.html.
 * Prerendered marketing pages are left to the filesystem.
 * Blog posts: inject page-specific meta + JSON-LD for every request (so view-source /
 * link previews match the post URL); bots also get crawlable article HTML in #root.
 * Dynamic sitemap merges published posts.
 */

import {
  buildBlogBotArticleHtml,
  buildBlogBotJsonLdScripts,
  buildBlogPostMeta,
  escapeHtml,
  fetchBlogPublicDetailForBot,
  fetchBlogSitemapForBot,
  BLOG_SITE_ORIGIN,
} from "./src/lib/seo/blogBotHtml.js";
import { resolveBlogSlugRedirect } from "./src/lib/seo/blogSlugRedirects.js";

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

const STATIC_SITEMAP: { loc: string; changefreq: string; priority: string }[] = [
  { loc: "/", changefreq: "weekly", priority: "1.0" },
  { loc: "/why-feezo", changefreq: "monthly", priority: "0.9" },
  { loc: "/who-is-feezo-for", changefreq: "monthly", priority: "0.9" },
  { loc: "/product", changefreq: "monthly", priority: "0.9" },
  { loc: "/features", changefreq: "monthly", priority: "0.9" },
  { loc: "/setup", changefreq: "monthly", priority: "0.8" },
  { loc: "/pricing", changefreq: "weekly", priority: "0.9" },
  { loc: "/where-we-serve", changefreq: "monthly", priority: "0.85" },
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
  { loc: "/signup", changefreq: "monthly", priority: "0.6" },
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
  },
): string {
  html = replaceOrInsert(html, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);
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
    next = next.replace(
      /<div\s+id=["']app-boot-shell["'][\s\S]*?(?=<div\s+id=["']root["'])/i,
      "",
    );
  }
  if (!/\bclass=["'][^"']*\bno-boot\b/i.test(next)) {
    next = next.replace(/<html([^>]*)>/i, '<html$1 class="no-boot">');
  }
  return next;
}

function injectArticleIntoRoot(html: string, articleHtml: string): string {
  if (!articleHtml) return html;
  let next = stripBootShells(html);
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
  const today = new Date().toISOString().slice(0, 10);
  const entries = STATIC_SITEMAP.map((route) => ({
    loc: `${BLOG_SITE_ORIGIN}${route.loc === "/" ? "/" : route.loc}`,
    lastmod: today,
    changefreq: route.changefreq,
    priority: route.priority,
  }));
  const blogs = await fetchBlogSitemapForBot();
  for (const blog of blogs) {
    const lastmod = (blog.updatedAt || today).slice(0, 10);
    entries.push({
      loc: `${BLOG_SITE_ORIGIN}/blog/${encodeURIComponent(blog.slug).replace(/%2F/g, "/")}`,
      lastmod,
      changefreq: "weekly",
      priority: "0.7",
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
    `# Also see: ${BLOG_SITE_ORIGIN}/sitemap.xml and ${BLOG_SITE_ORIGIN}/llms.txt`,
    "",
  ];
  for (const entry of entries) {
    lines.push(entry.loc);
  }
  lines.push("");
  return lines.join("\n");
}

/**
 * Keep middleware OFF the marketing homepage and other static prerenders.
 * A catch-all matcher cold-starts Edge on every `/` hit and can add multi-second
 * TTFB in Lighthouse (document latency), which tanks LCP / Speed Index.
 * Soft 404s for unknown paths fall through to the Vite SPA rewrite.
 */
export const config = {
  matcher: ["/blog/:path*", "/sitemap.xml", "/sitemap.txt"],
};

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;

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

  if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
    const destination = new URL(request.url);
    destination.pathname = normalizePathname(url.pathname);
    return Response.redirect(destination.toString(), 301);
  }

  const normalized = normalizePathname(pathname);

  // Permanent redirects for renamed blog slugs (preserve Google equity).
  if (normalized.startsWith("/blog/")) {
    const parts = normalized.split("/").filter(Boolean);
    if (parts.length === 2) {
      const targetSlug = resolveBlogSlugRedirect(parts[1]!);
      if (targetSlug) {
        const destination = new URL(request.url);
        destination.pathname = `/blog/${targetSlug}`;
        destination.search = url.search;
        return Response.redirect(destination.toString(), 301);
      }
    }
  }

  // Page-specific SEO for blog posts (all UAs — fixes view-source / non-bot crawlers).
  // Draft preview stays on the authenticated client path.
  if (normalized.startsWith("/blog/") && !isBlogPreviewRequest(url)) {
    const parts = normalized.split("/").filter(Boolean);
    if (parts.length === 2) {
      const slug = parts[1]!;
      const bot = isBot(request.headers.get("user-agent"));
      const blog = await fetchBlogPublicDetailForBot(slug);
      if (!blog) {
        // Bots get a real soft 404; browsers keep SPA client not-found UX.
        if (!bot) return passthrough();
        const notFoundUrl = new URL("/not-found.html", url.origin);
        const page = await fetch(notFoundUrl);
        return new Response(page.body, {
          status: 404,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "max-age=0, must-revalidate",
          },
        });
      }
      const meta = buildBlogPostMeta(blog, slug);
      const jsonLdScripts = buildBlogBotJsonLdScripts(blog, slug);
      const response = await fetch(request);
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("text/html")) return response;
      let html = injectMeta(await response.text(), meta);
      html = injectHeadScripts(html, jsonLdScripts);
      // Article body only for bots — avoids crawlable-content flash before React paints.
      if (bot) {
        html = injectArticleIntoRoot(html, buildBlogBotArticleHtml(blog, slug));
      }
      const headers = new Headers(response.headers);
      headers.delete("content-encoding");
      headers.delete("content-length");
      headers.set(
        "cache-control",
        "public, max-age=0, s-maxage=60, stale-while-revalidate=86400",
      );
      return new Response(html, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }
  }

  if (hasFileExtension(pathname) || PRERENDERED.has(normalized) || isSpaPath(normalized)) {
    return passthrough();
  }

  const notFoundUrl = new URL("/not-found.html", url.origin);
  const page = await fetch(notFoundUrl);
  return new Response(page.body, {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "max-age=0, must-revalidate",
    },
  });
}
