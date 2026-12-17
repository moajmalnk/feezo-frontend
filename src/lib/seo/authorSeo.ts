/** Edge-safe author profile SEO (middleware HTML + AuthorPage head). */
import type { BlogAuthorPublicProfile } from "../api/blogs";
import { blogCanonicalUrl, blogPath, canonicalUrl } from "./canonical";
import { ENTITY_IDS, articleId, authorPageUrl, entityGraphScript, personId, personNode, type LdNode } from "./entityGraph";

const API_ORIGIN = "https://api.feezo.app";
const SITE = "https://www.feezo.app";

export type AuthorLookup =
  | { status: "found"; profile: BlogAuthorPublicProfile }
  | { status: "missing" }
  | { status: "error" };

export async function lookupBlogAuthorProfile(slug: string, apiOrigin = API_ORIGIN): Promise<AuthorLookup> {
  try {
    const response = await fetch(
      `${apiOrigin}/api/public/blogs.php?action=author&slug=${encodeURIComponent(slug)}`,
      { headers: { Accept: "application/json" } },
    );
    if (response.status === 404) return { status: "missing" };
    if (!response.ok) return { status: "error" };
    const payload = (await response.json()) as { data?: BlogAuthorPublicProfile };
    return payload.data?.author ? { status: "found", profile: payload.data } : { status: "missing" };
  } catch {
    return { status: "error" };
  }
}

function esc(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function buildAuthorMeta(profile: BlogAuthorPublicProfile) {
  const { author } = profile;
  const canonical = canonicalUrl(`/author/${author.slug}`);
  const title = `${author.name}${author.role ? `, ${author.role}` : ""} | Feezo`.slice(0, 70);
  const description = (
    author.bio?.trim() ||
    `Articles on school fee management written or reviewed by ${author.name} for the Feezo blog.`
  ).slice(0, 160);
  return {
    title,
    description,
    canonical,
    robots: "index, follow, max-image-preview:large",
    ogTitle: title,
    ogDescription: description,
    ogImage: author.avatarUrl || `${SITE}/og/feezo-share.jpg`,
    ogUrl: canonical,
  };
}

export function buildAuthorGraphNodes(profile: BlogAuthorPublicProfile): LdNode[] {
  const { author, posts } = profile;
  const url = authorPageUrl(author.slug);
  return [
    {
      "@type": "ProfilePage",
      "@id": `${url}#profilepage`,
      url,
      name: author.name,
      isPartOf: { "@id": ENTITY_IDS.website },
      mainEntity: { "@id": personId(author.slug) },
      dateModified: author.updatedAt?.replace(" ", "T"),
    },
    personNode({ ...author, name: author.name }),
    ...posts
      .filter((post) => post.role === "author")
      .slice(0, 20)
      .map((post) => ({
        "@type": "BlogPosting",
        "@id": articleId(blogCanonicalUrl(post.slug)),
        headline: post.title.slice(0, 110),
        url: blogCanonicalUrl(post.slug),
        author: { "@id": personId(author.slug) },
      })),
  ];
}

export const AUTHOR_BOOTSTRAP_ID = "feezo-author-bootstrap";

export function buildAuthorBootstrapScript(profile: BlogAuthorPublicProfile): string {
  const json = JSON.stringify({ slug: profile.author.slug, profile }).replace(/</g, "\\u003c");
  return `<script type="application/json" id="${AUTHOR_BOOTSTRAP_ID}">${json}</script>`;
}

export function buildAuthorJsonLdScripts(profile: BlogAuthorPublicProfile): string {
  return entityGraphScript(buildAuthorGraphNodes(profile));
}

export function authorPostsHeading(authorName: string, posts: { role?: string }[]): string {
  if (posts.length > 0 && posts.every((p) => p.role === "reviewer")) {
    return `Articles Reviewed by ${authorName}`;
  }
  if (posts.some((p) => p.role === "reviewer")) {
    return `Articles Written & Reviewed by ${authorName}`;
  }
  return `Articles by ${authorName}`;
}

/** Crawlable profile placed in #root (same text React renders). */
export function buildAuthorPageHtml(profile: BlogAuthorPublicProfile): string {
  const { author, posts } = profile;
  const heading = authorPostsHeading(author.name, posts);
  const list = posts
    .map(
      (post) =>
        `<li><a href="${esc(blogPath(post.slug))}">${esc(post.title)}</a>${post.role === "reviewer" ? " (reviewed)" : ""}</li>`,
    )
    .join("");
  return `<main class="feezo-ssr-article">
<nav aria-label="Breadcrumb"><ol><li><a href="${SITE}/">Feezo</a></li><li><a href="${SITE}/blog">Blog</a></li><li aria-current="page">${esc(author.name)}</li></ol></nav>
<header>
${author.avatarUrl ? `<img src="${esc(author.avatarUrl)}" alt="${esc(author.name)}" width="96" height="96" />` : ""}
<h1>${esc(author.name)}</h1>
${author.role ? `<p>${esc(author.role)}</p>` : ""}
${author.credentials ? `<p>${esc(author.credentials)}</p>` : ""}
${author.bio ? `<p>${esc(author.bio)}</p>` : ""}
${author.linkedinUrl ? `<p><a href="${esc(author.linkedinUrl)}" rel="me noopener">LinkedIn</a></p>` : ""}
</header>
${posts.length ? `<section><h2>${esc(heading)}</h2><ul>${list}</ul></section>` : ""}
<p><a href="${SITE}/editorial-policy">How Feezo researches and reviews articles</a></p>
</main>`;
}
