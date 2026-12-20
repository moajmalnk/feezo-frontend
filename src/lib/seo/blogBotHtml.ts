import type { BlogAdminDetail, ContentBlockPayload, TableData } from "../api/blogs";
import {
  BLOG_SERP_TITLE_MAX,
  formatBlogSerpTitle,
  normalizeBlogTitleWhitespace,
} from "./blogSerpTitle";
import { rewriteRedirectedBlogLinks, withoutRedirectedBlogSlugs } from "./blogSlugRedirects";
import {
  blogCanonicalUrl,
  canonicalUrl,
  normalizeBlogSlug,
  normalizeCanonicalUrl,
} from "./canonical";
import {
  ENTITY_IDS,
  articleId,
  authorPageUrl,
  entityGraphScript,
  personId,
  personNode,
  type LdNode,
} from "./entityGraph";

/** Keep edge middleware free of browser-only API client imports. */
export const BLOG_SITE_ORIGIN = "https://www.feezo.app";
const BLOG_API_ORIGIN = "https://api.feezo.app";
const BLOG_DEFAULT_AUTHOR = "Jubairiya Seo Expert";

/** Intrinsic cover size (16:9, matches the aspect-[16/9] frame) so the LCP image never shifts. */
export const BLOG_COVER_WIDTH = 1200;
export const BLOG_COVER_HEIGHT = 675;

const DEFAULT_ROBOTS =
  "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1";

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&");
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function stripHtml(html: string) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeContentHtml(html: string): string {
  return rewriteRedirectedBlogLinks(html)
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*(['"])[\s\S]*?\1/gi, "");
}

/** API timestamps are MySQL DATETIME in IST ("YYYY-MM-DD HH:MM:SS"); schema.org wants ISO 8601. */
export function toIsoDateTime(value?: string | null): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)) return `${raw.replace(" ", "T")}+05:30`;
  return raw;
}

export function blogPublishedAt(blog: Pick<BlogAdminDetail, "publishedAt" | "createdAt">): string {
  return blog.publishedAt || blog.createdAt;
}

/** dateModified / lastmod: content edits only (meta, author or robots tweaks keep the old date). */
export function blogModifiedAt(blog: {
  updatedAt: string;
  contentUpdatedAt?: string | null;
}): string {
  return blog.contentUpdatedAt || blog.updatedAt;
}

/** Same output on the edge and in the browser (fixed locale + IST) so text matches. */
export function formatBlogDate(value: string): string {
  const iso = toIsoDateTime(value);
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return value.slice(0, 10);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

/** Serve API-hosted blog images from https://www.feezo.app/media/... */
function publicBlogMediaUrl(value: string): string | null {
  let path = value;
  let search = "";
  if (value.startsWith("http://") || value.startsWith("https://")) {
    try {
      const parsed = new URL(value);
      if (parsed.hostname !== "api.feezo.app" || parsed.pathname !== "/api/media.php") return null;
      path = parsed.pathname;
      search = parsed.search;
    } catch {
      return null;
    }
  } else if (value.startsWith("/api/media.php")) {
    const query = value.indexOf("?");
    path = query === -1 ? value : value.slice(0, query);
    search = query === -1 ? "" : value.slice(query);
  } else {
    return null;
  }
  if (path !== "/api/media.php") return null;
  const file = new URLSearchParams(search.replace(/^\?/, "")).get("f")?.replace(/^\/+/, "");
  if (!file || !/^(blogs|\d+)\/[A-Za-z0-9._-]+$/.test(file)) return null;
  return `${BLOG_SITE_ORIGIN}/media/${file}`;
}

export function resolveBlogMediaUrl(url?: string | null): string | null {
  const thumb = url?.trim();
  if (!thumb) return null;
  const normalized = thumb.replace(
    "/blog/fee-management-software-small-schools,jpg",
    "/og/feezo-share.jpg",
  );
  const media = publicBlogMediaUrl(normalized);
  if (media) return media;
  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    return normalized;
  }
  if (normalized.startsWith("/")) {
    return `${BLOG_SITE_ORIGIN}${normalized}`;
  }
  return normalized;
}

// ---------------------------------------------------------------------------
// Shared article renderer (edge HTML + BlogPostPage use the same ids / HTML)
// ---------------------------------------------------------------------------

export function slugifyHeading(text: string): string {
  const base = decodeEntities(stripHtml(text))
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return base || "section";
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  for (let i = 2; used.has(id); i += 1) id = `${base}-${i}`;
  used.add(id);
  return id;
}

/** Inline content images: lazy + async decode (the cover is the only eager image). */
export function enhanceInlineImages(html: string): string {
  return html.replace(/<img\b([^>]*?)\s*\/?>/gi, (_tag, attrs: string) => {
    let next = attrs;
    if (!/\sloading\s*=/i.test(next)) next += ' loading="lazy"';
    if (!/\sdecoding\s*=/i.test(next)) next += ' decoding="async"';
    return `<img${next}>`;
  });
}

export type BlogTocItem = { id: string; text: string };

function addHeadingIds(html: string, used: Set<string>, toc: BlogTocItem[]): string {
  return html.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi, (match, attrs: string, inner: string) => {
    const text = decodeEntities(stripHtml(inner));
    if (!text) return match;
    const existing = attrs.match(/\sid\s*=\s*["']([^"']+)["']/i)?.[1];
    if (existing) {
      used.add(existing);
      toc.push({ id: existing, text });
      return match;
    }
    const id = uniqueId(slugifyHeading(text), used);
    toc.push({ id, text });
    return `<h2${attrs} id="${id}">${inner}</h2>`;
  });
}

export type PreparedBlogSection = {
  block: ContentBlockPayload;
  titleId: string | null;
  /** Sanitized TipTap HTML with H2 ids and lazy inline images. */
  contentHtml: string;
};

export type PreparedBlog = {
  sections: PreparedBlogSection[];
  faqs: NonNullable<BlogAdminDetail["faqs"]>;
  faqId: string | null;
  toc: BlogTocItem[];
  showToc: boolean;
};

export function prepareBlogRender(
  blog: Pick<BlogAdminDetail, "contentBlocks" | "faqs" | "showToc">,
): PreparedBlog {
  const used = new Set<string>();
  const toc: BlogTocItem[] = [];
  const blocks = [...(blog.contentBlocks ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const sections = blocks.map((block) => {
    const title = block.title?.trim();
    let titleId: string | null = null;
    if (title) {
      titleId = uniqueId(slugifyHeading(title), used);
      toc.push({ id: titleId, text: title });
    }
    const contentHtml = block.content?.trim()
      ? enhanceInlineImages(addHeadingIds(sanitizeContentHtml(block.content), used, toc))
      : "";
    const ctas = block.ctas?.map((cta) =>
      cta.url ? { ...cta, url: rewriteRedirectedBlogLinks(cta.url) } : cta,
    );
    return { block: ctas ? { ...block, ctas } : block, titleId, contentHtml };
  });
  const faqs = [...(blog.faqs ?? [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((faq) => ({ ...faq, answer: rewriteRedirectedBlogLinks(faq.answer ?? "") }));
  const faqId = faqs.length ? uniqueId("frequently-asked-questions", used) : null;
  if (faqId) toc.push({ id: faqId, text: "Frequently Asked Questions" });
  return { sections, faqs, faqId, toc, showToc: blog.showToc !== false && toc.length >= 3 };
}

export type BlogBylinePerson = { name: string; href: string | null; credentials?: string | null };

export function blogByline(blog: Pick<BlogAdminDetail, "author" | "reviewedBy">): {
  author: BlogBylinePerson;
  reviewer: BlogBylinePerson | null;
} {
  const a = blog.author;
  const author: BlogBylinePerson = {
    name: a?.fullName || a?.username || BLOG_DEFAULT_AUTHOR,
    href: a?.slug ? `/author/${a.slug}` : null,
  };
  const r = blog.reviewedBy;
  const reviewer = r
    ? {
        name: r.name || r.fullName,
        href: r.slug ? `/author/${r.slug}` : null,
        credentials: r.credentials,
      }
    : null;
  return { author, reviewer };
}

function renderTableHtml(table: TableData | null | undefined): string {
  if (!table?.rows?.length) return "";
  const caption = table.caption ? `<caption>${escapeHtml(table.caption)}</caption>` : "";
  const rows = table.rows
    .map((row) => {
      const cells = row.cells
        .map((cell) => {
          const tag = cell.isHeader ? "th" : "td";
          return `<${tag}>${escapeHtml(cell.content || "")}</${tag}>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
  return `<table>${caption}<tbody>${rows}</tbody></table>`;
}

function resolveCtaHref(url?: string | null): string | null {
  const href = url?.trim() ? rewriteRedirectedBlogLinks(url.trim()) : "";
  if (!href) return null;
  if (href.startsWith("/")) return `${BLOG_SITE_ORIGIN}${href}`;
  if (/^https?:\/\//i.test(href)) return href;
  return null;
}

function blockCtaLinks(block: ContentBlockPayload): { text: string; href: string }[] {
  return (block.ctas || [])
    .map((cta) => ({
      text: cta.buttonText,
      href: cta.ctaType === "link" ? resolveCtaHref(cta.url) : `${BLOG_SITE_ORIGIN}/contact`,
    }))
    .filter((link): link is { text: string; href: string } => Boolean(link.href));
}

function renderBlockCtasHtml(block: ContentBlockPayload): string {
  const links = blockCtaLinks(block).map(
    (link) => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a>`,
  );
  return links.length ? `<p>${links.join(" · ")}</p>` : "";
}

function renderSectionHtml(section: PreparedBlogSection, postTitle: string): string {
  const { block } = section;
  const parts: string[] = [];
  if (section.titleId && block.title?.trim()) {
    parts.push(`<h2 id="${section.titleId}">${escapeHtml(block.title.trim())}</h2>`);
  }
  if (block.highlightedText?.trim()) {
    parts.push(`<p><strong>${escapeHtml(block.highlightedText.trim())}</strong></p>`);
  }
  if (section.contentHtml) parts.push(section.contentHtml);
  const tableHtml = renderTableHtml(block.table);
  if (tableHtml) parts.push(tableHtml);
  for (const img of block.images || []) {
    const src = resolveBlogMediaUrl(img.url);
    if (src) {
      parts.push(
        `<img src="${escapeHtml(src)}" alt="${escapeHtml(img.alt || block.title || postTitle)}" loading="lazy" decoding="async" />`,
      );
    }
  }
  const ctaHtml = renderBlockCtasHtml(block);
  if (ctaHtml) parts.push(ctaHtml);
  return parts.length ? `<section>\n${parts.join("\n")}\n</section>` : "";
}

export function buildBlogDescription(blog: BlogAdminDetail): string {
  const meta = blog.metaDescription?.trim();
  if (meta) return meta.length > 160 ? `${meta.slice(0, 157)}...` : meta;
  const excerpt = blog.excerpt?.trim();
  if (excerpt) return excerpt.length > 160 ? `${excerpt.slice(0, 157)}...` : excerpt;
  const blocksText = (blog.contentBlocks ?? [])
    .map((block) => `${block.title ?? ""} ${stripHtml(block.content ?? "")}`)
    .join(" ")
    .trim();
  if (blocksText) {
    return blocksText.length > 160 ? `${blocksText.slice(0, 157)}...` : blocksText;
  }
  return `Read ${blog.title} on the Feezo blog.`;
}

export type BlogRouteMeta = {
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
};

export function buildBlogPostMeta(blog: BlogAdminDetail, slug: string): BlogRouteMeta {
  const titleBase = normalizeBlogTitleWhitespace(blog.metaTitle?.trim() || blog.title || "");
  // Only append "| Feezo" when it still fits the SERP budget (matches editor + SEO Checks).
  const title = formatBlogSerpTitle(titleBase || "Feezo Blog", BLOG_SERP_TITLE_MAX);
  const description = buildBlogDescription(blog);
  const custom = blog.canonicalUrl?.trim();
  const canonical = custom ? normalizeCanonicalUrl(custom) : blogCanonicalUrl(slug);
  const ogImage =
    resolveBlogMediaUrl(blog.ogImageUrl) ||
    resolveBlogMediaUrl(blog.thumbnail) ||
    `${BLOG_SITE_ORIGIN}/og/feezo-share.jpg`;
  const publishedIso = toIsoDateTime(blogPublishedAt(blog));
  const modifiedIso = toIsoDateTime(blogModifiedAt(blog));
  const authorName = blog.author?.fullName?.trim() || undefined;
  return {
    title,
    description,
    canonical,
    robots: blog.robots?.trim() || DEFAULT_ROBOTS,
    ogTitle: title,
    ogDescription: description,
    ogImage,
    ogUrl: canonical,
    articlePublishedTime: publishedIso,
    articleModifiedTime: modifiedIso,
    articleAuthor: authorName,
  };
}

/** Cover image URL to preload (LCP element); null when the post has no cover. */
export function blogCoverUrl(blog: Pick<BlogAdminDetail, "thumbnail">): string | null {
  return resolveBlogMediaUrl(blog.thumbnail);
}

function bylineHtml(blog: BlogAdminDetail): string {
  const { author, reviewer } = blogByline(blog);
  const person = (p: BlogBylinePerson) =>
    p.href
      ? `<a href="${escapeHtml(p.href)}" rel="author">${escapeHtml(p.name)}</a>`
      : escapeHtml(p.name);
  const published = blogPublishedAt(blog);
  const publishedIso = toIsoDateTime(published) || published;
  const modified = blogModifiedAt(blog);
  const updatedIso = toIsoDateTime(modified) || modified;
  const parts = [`By ${person(author)}`];
  if (reviewer) {
    parts.push(
      `Reviewed by ${person(reviewer)}${reviewer.credentials ? `, ${escapeHtml(reviewer.credentials)}` : ""}`,
    );
  }
  parts.push(
    `Published <time datetime="${escapeHtml(publishedIso)}">${escapeHtml(formatBlogDate(published))}</time>`,
    `Updated <time datetime="${escapeHtml(updatedIso)}">${escapeHtml(formatBlogDate(modified))}</time>`,
  );
  return `<p>${parts.join(" · ")}</p>`;
}

function tocHtml(prepared: PreparedBlog): string {
  if (!prepared.showToc) return "";
  const items = prepared.toc
    .map((item) => `<li><a href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`)
    .join("");
  return `<nav aria-label="Table of contents"><p><strong>In this article</strong></p><ol>${items}</ol></nav>`;
}

/**
 * Server-rendered article placed inside #root for every visitor (bots and browsers),
 * replaced by BlogPostPage on mount. Uses prepareBlogRender so ids/text match the SPA.
 */
export function buildBlogBotArticleHtml(blog: BlogAdminDetail, slug: string): string {
  const categoryName = blog.category?.name ?? "General";
  const excerpt = blog.excerpt?.trim();
  const thumbnail = blogCoverUrl(blog);
  const prepared = prepareBlogRender(blog);

  const blockHtml = prepared.sections
    .map((section) => renderSectionHtml(section, blog.title))
    .filter(Boolean)
    .join("\n");
  const faqHtml = prepared.faqId
    ? `<section aria-label="FAQ"><h2 id="${prepared.faqId}">Frequently Asked Questions</h2>${prepared.faqs
        .map(
          (faq) =>
            `<div><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></div>`,
        )
        .join("\n")}</section>`
    : "";

  return `<main class="feezo-ssr-article">
<nav aria-label="Breadcrumb">
<ol>
<li><a href="${BLOG_SITE_ORIGIN}/">Feezo</a></li>
<li><a href="${BLOG_SITE_ORIGIN}/blog">Blog</a></li>
<li aria-current="page">${escapeHtml(blog.title)}</li>
</ol>
</nav>
<article>
<header>
<p><a href="${BLOG_SITE_ORIGIN}/blog?category=${encodeURIComponent(categoryName)}">${escapeHtml(categoryName)}</a></p>
<h1>${escapeHtml(blog.title)}</h1>
${excerpt ? `<p>${escapeHtml(excerpt)}</p>` : ""}
${bylineHtml(blog)}
${
  thumbnail
    ? `<img src="${escapeHtml(thumbnail)}" alt="${escapeHtml(blog.thumbnailAlt || blog.title)}" width="${BLOG_COVER_WIDTH}" height="${BLOG_COVER_HEIGHT}" loading="eager" fetchpriority="high" decoding="async" />`
    : ""
}
</header>
${tocHtml(prepared)}
${blockHtml}
${faqHtml}
<footer><p><a href="${BLOG_SITE_ORIGIN}/signup/school">Start a free 14-day Feezo trial</a> · <a href="${BLOG_SITE_ORIGIN}/contact">Book a demo</a> · <a href="${escapeHtml(blogCanonicalUrl(slug))}.md">Markdown version</a></p></footer>
</article>
</main>`;
}

/** Minimal styling for the server article until React mounts (no CLS-heavy reflow). */
export const BLOG_SSR_STYLE = `<style id="feezo-ssr-style">.feezo-ssr-article{max-width:48rem;margin:0 auto;padding:7rem 1rem 4rem;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#1a1c2c;line-height:1.65}.feezo-ssr-article h1{font-size:clamp(1.85rem,4vw,2.35rem);line-height:1.15;margin:.75rem 0}.feezo-ssr-article h2{font-size:1.4rem;margin:2rem 0 .75rem}.feezo-ssr-article img{display:block;max-width:100%;height:auto;border-radius:1rem}.feezo-ssr-article nav ol{padding-left:1.25rem}.feezo-ssr-article a{color:#0f766e}.feezo-ssr-article table{border-collapse:collapse;width:100%}.feezo-ssr-article td,.feezo-ssr-article th{border:1px solid #e5e7eb;padding:.4rem .6rem}</style>`;

export const BLOG_BOOTSTRAP_ID = "feezo-blog-bootstrap";

/** Post payload for BlogPostPage's first render (skips the loading skeleton). */
export function buildBlogBootstrapScript(blog: BlogAdminDetail, slug: string): string {
  return `<script type="application/json" id="${BLOG_BOOTSTRAP_ID}">${safeJsonLd({ slug, blog })}</script>`;
}

function personRef(
  p: { slug?: string; name?: string; fullName?: string } | null | undefined,
  fallbackName: string,
): { ref: LdNode; node: LdNode | null } {
  if (p?.slug) {
    return {
      ref: { "@id": personId(p.slug) },
      node: personNode({
        ...(p as Parameters<typeof personNode>[0]),
        name: p.name || p.fullName || fallbackName,
      }),
    };
  }
  return {
    ref: {
      "@type": "Person",
      name: p?.fullName || p?.name || fallbackName,
      url: `${BLOG_SITE_ORIGIN}/blog`,
    },
    node: null,
  };
}

/** One connected @graph: site entities + Blog, WebPage, BlogPosting, people, breadcrumbs, FAQ. */
export function buildBlogPostGraphNodes(blog: BlogAdminDetail, slug: string): LdNode[] {
  const meta = buildBlogPostMeta(blog, slug);
  const image = resolveBlogMediaUrl(blog.ogImageUrl) || resolveBlogMediaUrl(blog.thumbnail);
  const author = personRef(blog.author, BLOG_DEFAULT_AUTHOR);
  const reviewer = blog.reviewedBy ? personRef(blog.reviewedBy, blog.reviewedBy.name) : null;
  const pageId = `${meta.canonical}#webpage`;
  const breadcrumbId = `${meta.canonical}#breadcrumb`;

  const nodes: LdNode[] = [
    {
      "@type": "Blog",
      "@id": ENTITY_IDS.blog,
      name: "Feezo Blog",
      url: `${BLOG_SITE_ORIGIN}/blog`,
      inLanguage: "en-IN",
      publisher: { "@id": ENTITY_IDS.organization },
      isPartOf: { "@id": ENTITY_IDS.website },
    },
    {
      "@type": "WebPage",
      "@id": pageId,
      url: meta.canonical,
      name: meta.title,
      description: meta.description,
      inLanguage: "en-IN",
      isPartOf: { "@id": ENTITY_IDS.website },
      breadcrumb: { "@id": breadcrumbId },
      ...(image ? { primaryImageOfPage: { "@type": "ImageObject", url: image } } : {}),
      // schema.org defines reviewedBy on WebPage (not Article).
      ...(reviewer ? { reviewedBy: reviewer.ref } : {}),
      lastReviewed: toIsoDateTime(blogModifiedAt(blog)),
    },
    {
      "@type": "BlogPosting",
      "@id": articleId(meta.canonical),
      headline: blog.title.slice(0, 110),
      description: meta.description,
      image: image ? [image] : [],
      datePublished: toIsoDateTime(blogPublishedAt(blog)),
      dateModified: toIsoDateTime(blogModifiedAt(blog)),
      author: [author.ref],
      ...(reviewer ? { contributor: [reviewer.ref] } : {}),
      publisher: { "@id": ENTITY_IDS.organization },
      mainEntityOfPage: { "@id": pageId },
      isPartOf: { "@id": ENTITY_IDS.blog },
      about: { "@id": ENTITY_IDS.software },
      url: meta.canonical,
      articleSection: blog.category?.name || undefined,
      keywords: blog.focusKeyword || undefined,
      inLanguage: "en-IN",
    },
    {
      "@type": "BreadcrumbList",
      "@id": breadcrumbId,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Feezo", item: `${BLOG_SITE_ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${BLOG_SITE_ORIGIN}/blog` },
        { "@type": "ListItem", position: 3, name: blog.title, item: meta.canonical },
      ],
    },
  ];
  if (author.node) nodes.push(author.node);
  if (reviewer?.node) nodes.push(reviewer.node);

  const faqs = [...(blog.faqs ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (faqs.length > 0) {
    nodes.push({
      "@type": "FAQPage",
      "@id": `${meta.canonical}#faq`,
      isPartOf: { "@id": pageId },
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    });
  }

  // HowTo only when body sections look like real instructional steps — never from FAQs
  // (FAQ → HowTo is invalid structured data and can hurt rich results eligibility).
  const blocks = [...(blog.contentBlocks ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const howToCandidate = blocks
    .map((block) => ({
      name: (block.title || "").trim(),
      text: stripHtml(block.content || "").trim(),
    }))
    .filter((step) => step.name.length > 0 && step.text.length > 40);
  const looksLikeHowTo =
    howToCandidate.length >= 3 &&
    howToCandidate.filter((step) => /^(step\s*\d+|how to\b|\d+[).\s])/i.test(step.name)).length >=
      2;
  if (looksLikeHowTo) {
    nodes.push({
      "@type": "HowTo",
      "@id": `${meta.canonical}#howto`,
      name: blog.title,
      description: meta.description,
      step: howToCandidate.slice(0, 8).map((step, index) => ({
        "@type": "HowToStep",
        position: index + 1,
        name: step.name,
        text: step.text.slice(0, 500),
      })),
    });
  }
  return nodes;
}

export function buildBlogBotJsonLdScripts(blog: BlogAdminDetail, slug: string): string {
  return entityGraphScript(buildBlogPostGraphNodes(blog, slug));
}

export type BlogLookup =
  | { status: "found"; blog: BlogAdminDetail }
  | { status: "missing" }
  | { status: "error" };

/** Distinguishes a real 404 (unknown / unpublished slug) from an API outage. */
export async function lookupBlogPublicDetail(
  slug: string,
  apiOrigin = BLOG_API_ORIGIN,
): Promise<BlogLookup> {
  try {
    const response = await fetch(
      `${apiOrigin}/api/public/blogs.php?action=detail&slug=${encodeURIComponent(slug)}`,
      { headers: { Accept: "application/json" } },
    );
    if (response.status === 404) return { status: "missing" };
    if (!response.ok) return { status: "error" };
    const payload = (await response.json()) as {
      success?: boolean;
      data?: { blog?: BlogAdminDetail };
    };
    return payload.data?.blog
      ? { status: "found", blog: payload.data.blog }
      : { status: "missing" };
  } catch {
    return { status: "error" };
  }
}

export async function fetchBlogPublicDetailForBot(
  slug: string,
  apiOrigin = BLOG_API_ORIGIN,
): Promise<BlogAdminDetail | null> {
  const result = await lookupBlogPublicDetail(slug, apiOrigin);
  return result.status === "found" ? result.blog : null;
}

export type BlogSitemapEntry = {
  slug: string;
  updatedAt: string;
  contentUpdatedAt?: string | null;
  publishedAt?: string | null;
};
export type AuthorSitemapEntry = { slug: string; lastPostAt?: string; updatedAt: string };

export async function fetchSitemapDataForBot(
  apiOrigin = BLOG_API_ORIGIN,
): Promise<{ blogs: BlogSitemapEntry[]; authors: AuthorSitemapEntry[] }> {
  try {
    const response = await fetch(`${apiOrigin}/api/public/blogs.php?action=sitemap`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return { blogs: [], authors: [] };
    const payload = (await response.json()) as {
      success?: boolean;
      data?: { blogs?: BlogSitemapEntry[]; authors?: AuthorSitemapEntry[] };
    };
    return {
      blogs: withoutRedirectedBlogSlugs(payload.data?.blogs ?? []),
      authors: payload.data?.authors ?? [],
    };
  } catch {
    return { blogs: [], authors: [] };
  }
}

export async function fetchBlogSitemapForBot(
  apiOrigin = BLOG_API_ORIGIN,
): Promise<BlogSitemapEntry[]> {
  return (await fetchSitemapDataForBot(apiOrigin)).blogs;
}

export type BlogLlmsEntry = {
  title: string;
  slug: string;
  excerpt?: string | null;
  metaDescription?: string | null;
  focusKeyword?: string | null;
  category?: string;
  publishedAt?: string | null;
  updatedAt: string;
  contentUpdatedAt?: string | null;
  faqs: { question: string; answer: string }[];
};

/** Returns null when the API is unreachable so callers can fall back to static files. */
export async function fetchBlogLlmsEntries(
  apiOrigin = BLOG_API_ORIGIN,
): Promise<BlogLlmsEntry[] | null> {
  try {
    const response = await fetch(`${apiOrigin}/api/public/blogs.php?action=llms`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      success?: boolean;
      data?: { blogs?: BlogLlmsEntry[] };
    };
    const blogs = payload.data?.blogs;
    return blogs ? withoutRedirectedBlogSlugs(blogs) : null;
  } catch {
    return null;
  }
}

function blogUrl(slug: string): string {
  const clean = normalizeBlogSlug(slug);
  return clean
    ? `${BLOG_SITE_ORIGIN}/blog/${encodeURIComponent(clean)}`
    : `${BLOG_SITE_ORIGIN}/blog`;
}

/** Crawlable list of posts for the prerendered /blog page. */
export function buildBlogIndexListHtml(blogs: BlogLlmsEntry[]): string {
  if (!blogs.length) return "";
  const items = blogs
    .map((blog) => {
      const summary = blog.metaDescription?.trim() || blog.excerpt?.trim() || "";
      const published = blog.publishedAt || blog.updatedAt;
      return `<li><article><h3><a href="${escapeHtml(blogUrl(blog.slug))}">${escapeHtml(blog.title)}</a></h3>${
        summary ? `<p>${escapeHtml(summary)}</p>` : ""
      }<p><time datetime="${escapeHtml(toIsoDateTime(published) || published)}">${escapeHtml(formatBlogDate(published))}</time></p></article></li>`;
    })
    .join("\n");
  return `<section aria-label="Latest articles"><h2>Latest articles</h2><ul>\n${items}\n</ul></section>`;
}

export function buildBlogIndexGraphNodes(blogs: BlogLlmsEntry[]): LdNode[] {
  return [
    {
      "@type": "Blog",
      "@id": ENTITY_IDS.blog,
      name: "Feezo Blog",
      url: `${BLOG_SITE_ORIGIN}/blog`,
      inLanguage: "en-IN",
      publisher: { "@id": ENTITY_IDS.organization },
      isPartOf: { "@id": ENTITY_IDS.website },
      blogPost: blogs.slice(0, 20).map((blog) => ({
        "@type": "BlogPosting",
        "@id": articleId(blogUrl(blog.slug)),
        headline: blog.title.slice(0, 110),
        url: blogUrl(blog.slug),
        datePublished: toIsoDateTime(blog.publishedAt || blog.updatedAt),
        dateModified: toIsoDateTime(blogModifiedAt(blog)),
      })),
    },
    {
      "@type": "ItemList",
      "@id": `${BLOG_SITE_ORIGIN}/blog#itemlist`,
      itemListElement: blogs.map((blog, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: blogUrl(blog.slug),
        name: blog.title,
      })),
    },
  ];
}

export function buildBlogIndexJsonLdScripts(blogs: BlogLlmsEntry[]): string {
  return entityGraphScript(buildBlogIndexGraphNodes(blogs));
}

export const LLMS_BLOG_LIST_START = "<!-- feezo:blog-list:start -->";
export const LLMS_BLOG_LIST_END = "<!-- feezo:blog-list:end -->";

/** Replace the hand-maintained blog list in llms.txt with live published posts. */
export function replaceLlmsBlogList(staticLlms: string, blogs: BlogLlmsEntry[]): string {
  const start = staticLlms.indexOf(LLMS_BLOG_LIST_START);
  const end = staticLlms.indexOf(LLMS_BLOG_LIST_END);
  if (start < 0 || end < start || !blogs.length) return staticLlms;
  const list = blogs
    .map(
      (blog) => `- [${blog.title}](${blogUrl(blog.slug)}) ([markdown](${blogUrl(blog.slug)}.md))`,
    )
    .join("\n");
  return `${staticLlms.slice(0, start + LLMS_BLOG_LIST_START.length)}\n${list}\n${staticLlms.slice(end)}`;
}

/** Long-form companion to llms.txt: every published post with summary + FAQ answers. */
export function buildLlmsFullTxt(staticLlms: string, blogs: BlogLlmsEntry[]): string {
  const head = replaceLlmsBlogList(staticLlms, blogs).trimEnd();
  const posts = blogs.map((blog) => {
    const lines = [
      `### ${blog.title}`,
      "",
      `URL: ${blogUrl(blog.slug)}`,
      `Markdown: ${blogUrl(blog.slug)}.md`,
    ];
    if (blog.category) lines.push(`Category: ${blog.category}`);
    if (blog.focusKeyword) lines.push(`Topic: ${blog.focusKeyword}`);
    lines.push(`Published: ${(blog.publishedAt || blog.updatedAt).slice(0, 10)}`);
    lines.push(`Updated: ${blogModifiedAt(blog).slice(0, 10)}`);
    const summary = blog.excerpt?.trim() || blog.metaDescription?.trim();
    if (summary) lines.push("", summary);
    if (blog.faqs.length) {
      lines.push("", "FAQ:");
      for (const faq of blog.faqs) {
        lines.push("", `Q: ${faq.question}  `, `A: ${faq.answer}`);
      }
    }
    return lines.join("\n");
  });
  return `${head}\n\n## Blog articles (full summaries)\n\nGenerated from published posts on ${new Date()
    .toISOString()
    .slice(0, 10)}.\n\n${posts.join("\n\n")}\n`;
}

// ---------------------------------------------------------------------------
// Markdown for AI agents (/blog/{slug}.md or Accept: text/markdown)
// ---------------------------------------------------------------------------

function absoluteSiteHref(href: string): string {
  const value = decodeEntities(href.trim());
  if (value.startsWith("/") && !value.startsWith("//")) return `${BLOG_SITE_ORIGIN}${value}`;
  return value;
}

function mdEscapeText(text: string): string {
  return text.replace(/([\\`*_[\]])/g, "\\$1");
}

function tableRowsToMarkdown(rows: string[][]): string {
  if (!rows.length) return "";
  const width = Math.max(...rows.map((r) => r.length));
  const pad = (r: string[]) => [...r, ...Array(width - r.length).fill("")];
  const line = (r: string[]) =>
    `| ${pad(r)
      .map((c) => c.replace(/\|/g, "\\|"))
      .join(" | ")} |`;
  return [
    line(rows[0]!),
    `| ${Array(width).fill("---").join(" | ")} |`,
    ...rows.slice(1).map(line),
  ].join("\n");
}

/** Small, dependency-free HTML → Markdown for TipTap output (p, h2–h4, lists, links, img, tables). */
export function htmlToMarkdown(html: string): string {
  let md = sanitizeContentHtml(html).replace(/<style[\s\S]*?<\/style>/gi, "");

  md = md.replace(/<table\b[\s\S]*?<\/table>/gi, (table) => {
    const rows = Array.from(table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), (row) =>
      Array.from(row[1]!.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi), (cell) =>
        decodeEntities(stripHtml(cell[1]!)),
      ),
    );
    return `\n\n${tableRowsToMarkdown(rows)}\n\n`;
  });
  md = md.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = tag.match(/\ssrc\s*=\s*["']([^"']+)["']/i)?.[1];
    const alt = tag.match(/\salt\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
    return src
      ? `![${mdEscapeText(decodeEntities(alt))}](${absoluteSiteHref(resolveBlogMediaUrl(src) || src)})`
      : "";
  });
  md = md.replace(
    /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_m, href, inner) => {
      const text = decodeEntities(stripHtml(inner));
      return text ? `[${mdEscapeText(text)}](${absoluteSiteHref(href)})` : "";
    },
  );
  for (const level of [2, 3, 4] as const) {
    md = md.replace(
      new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)<\\/h${level}>`, "gi"),
      (_m, inner) => `\n\n${"#".repeat(level)} ${decodeEntities(stripHtml(inner))}\n\n`,
    );
  }
  md = md.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**");
  md = md.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, "_$2_");
  md = md.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, "`$1`");
  md = md.replace(/<ol\b[^>]*>([\s\S]*?)<\/ol>/gi, (_m, inner: string) => {
    let n = 0;
    return `\n\n${inner.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_li, body) => `${(n += 1)}. ${stripHtml(body)}\n`)}\n`;
  });
  md = md.replace(
    /<ul\b[^>]*>([\s\S]*?)<\/ul>/gi,
    (_m, inner: string) =>
      `\n\n${inner.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_li, body) => `- ${stripHtml(body)}\n`)}\n`,
  );
  md = md.replace(
    /<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi,
    (_m, inner) => `\n\n> ${stripHtml(inner)}\n\n`,
  );
  md = md.replace(/<br\s*\/?>/gi, "  \n");
  md = md.replace(/<\/(p|div|section|figure)>/gi, "\n\n");
  md = md.replace(/<[^>]+>/g, "");
  md = decodeEntities(md);
  return md
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, (ws) => (ws === "  " ? ws : "")))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function yamlString(value: string): string {
  return JSON.stringify(value);
}

export function buildBlogMarkdown(blog: BlogAdminDetail, slug: string): string {
  const meta = buildBlogPostMeta(blog, slug);
  const prepared = prepareBlogRender(blog);
  const { author, reviewer } = blogByline(blog);
  const published = toIsoDateTime(blogPublishedAt(blog)) || blogPublishedAt(blog);
  const updated = toIsoDateTime(blogModifiedAt(blog)) || blogModifiedAt(blog);

  const front = [
    "---",
    `title: ${yamlString(blog.title)}`,
    `description: ${yamlString(meta.description)}`,
    `canonical: ${yamlString(meta.canonical)}`,
    `publishedAt: ${yamlString(published)}`,
    `updatedAt: ${yamlString(updated)}`,
    `author: ${yamlString(author.name)}`,
  ];
  if (author.href) front.push(`authorUrl: ${yamlString(`${BLOG_SITE_ORIGIN}${author.href}`)}`);
  if (reviewer)
    front.push(
      `reviewedBy: ${yamlString(reviewer.name + (reviewer.credentials ? `, ${reviewer.credentials}` : ""))}`,
    );
  if (blog.category?.name) front.push(`category: ${yamlString(blog.category.name)}`);
  if (blog.focusKeyword) front.push(`keywords: ${yamlString(blog.focusKeyword)}`);
  front.push("---");

  const out: string[] = [front.join("\n"), "", `# ${blog.title}`];
  if (blog.excerpt?.trim()) out.push("", blog.excerpt.trim());
  const cover = blogCoverUrl(blog);
  if (cover) out.push("", `![${mdEscapeText(blog.thumbnailAlt || blog.title)}](${cover})`);
  if (prepared.showToc) {
    out.push(
      "",
      "**In this article**",
      "",
      ...prepared.toc.map((item) => `- [${mdEscapeText(item.text)}](${meta.canonical}#${item.id})`),
    );
  }
  for (const section of prepared.sections) {
    const { block } = section;
    if (block.title?.trim()) out.push("", `## ${block.title.trim()}`);
    if (block.highlightedText?.trim()) out.push("", `> **${block.highlightedText.trim()}**`);
    if (section.contentHtml) out.push("", htmlToMarkdown(section.contentHtml));
    if (block.table?.rows?.length) {
      out.push(
        "",
        tableRowsToMarkdown(block.table.rows.map((row) => row.cells.map((c) => c.content || ""))),
      );
    }
    for (const img of block.images || []) {
      const src = resolveBlogMediaUrl(img.url);
      if (src) out.push("", `![${mdEscapeText(img.alt || block.title || blog.title)}](${src})`);
    }
    const ctas = blockCtaLinks(block);
    if (ctas.length)
      out.push("", ctas.map((cta) => `[${mdEscapeText(cta.text)}](${cta.href})`).join(" · "));
  }
  if (prepared.faqs.length) {
    out.push("", "## Frequently Asked Questions");
    for (const faq of prepared.faqs) out.push("", `### ${faq.question}`, "", faq.answer);
  }
  out.push(
    "",
    "---",
    "",
    `Source: [${mdEscapeText(blog.title)}](${meta.canonical}) · [Start a free 14-day Feezo trial](${BLOG_SITE_ORIGIN}/signup/school) · [Book a demo](${BLOG_SITE_ORIGIN}/contact)`,
    "",
  );
  return out.join("\n");
}

export { authorPageUrl };
