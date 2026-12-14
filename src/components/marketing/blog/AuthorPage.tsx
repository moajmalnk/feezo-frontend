import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";

import { MarketingSeoBreadcrumbs } from "@/components/marketing/MarketingPageChrome";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchPublicBlogAuthor, type BlogAuthorPublicProfile } from "@/lib/api/blogs";
import {
  AUTHOR_BOOTSTRAP_ID,
  authorPostsHeading,
  buildAuthorJsonLdScripts,
  buildAuthorMeta,
} from "@/lib/seo/authorSeo";
import { formatBlogDate, blogPublishedAt } from "@/lib/seo/blogBotHtml";
import { withoutRedirectedBlogSlugs } from "@/lib/seo/blogSlugRedirects";
import { applyDocumentSeo, applyNoindex } from "@/lib/seo/public-pages";

function readAuthorBootstrap(slug: string): BlogAuthorPublicProfile | null {
  if (typeof document === "undefined") return null;
  const el = document.getElementById(AUTHOR_BOOTSTRAP_ID);
  if (!el?.textContent) return null;
  try {
    const data = JSON.parse(el.textContent) as { slug?: string; profile?: BlogAuthorPublicProfile };
    return data.slug === slug && data.profile ? data.profile : null;
  } catch {
    return null;
  }
}

const JSONLD_HOLDER_ID = "feezo-author-jsonld";

/** E-E-A-T author profile: bio, credentials, and every post written or reviewed. */
export function AuthorPage({ slug }: { slug: string }) {
  const bootRef = useRef<BlogAuthorPublicProfile | null | undefined>(undefined);
  if (bootRef.current === undefined) bootRef.current = readAuthorBootstrap(slug);
  const [profile, setProfile] = useState<BlogAuthorPublicProfile | null>(
    bootRef.current
      ? { ...bootRef.current, posts: withoutRedirectedBlogSlugs(bootRef.current.posts ?? []) }
      : null,
  );
  const [status, setStatus] = useState<"loading" | "ready" | "missing">(
    bootRef.current ? "ready" : "loading",
  );

  useEffect(() => {
    let cancelled = false;
    const boot = bootRef.current?.author.slug === slug ? bootRef.current : null;
    bootRef.current = null;
    void (async () => {
      try {
        const raw = boot ?? (await fetchPublicBlogAuthor(slug));
        const data = { ...raw, posts: withoutRedirectedBlogSlugs(raw.posts ?? []) };
        if (cancelled) return;
        setProfile(data);
        setStatus("ready");
        const meta = buildAuthorMeta(data);
        applyDocumentSeo({
          path: `/author/${slug}`,
          canonical: meta.canonical,
          title: meta.title,
          description: meta.description,
          ogTitle: meta.ogTitle,
          ogDescription: meta.ogDescription,
          ogUrl: meta.ogUrl,
          ogImage: meta.ogImage,
          jsonLd: [],
        });
        document.getElementById(JSONLD_HOLDER_ID)?.remove();
        const holder = document.createElement("div");
        holder.id = JSONLD_HOLDER_ID;
        holder.innerHTML = buildAuthorJsonLdScripts(data);
        document.head.appendChild(holder);
      } catch {
        if (cancelled) return;
        setProfile(null);
        setStatus("missing");
        applyNoindex();
      }
    })();
    return () => {
      cancelled = true;
      document.getElementById(JSONLD_HOLDER_ID)?.remove();
    };
  }, [slug]);

  if (status === "loading") {
    return (
      <main
        id="main"
        className="mx-auto w-full max-w-3xl flex-1 px-4 pb-20 pt-28 sm:px-6"
        aria-busy="true"
      >
        <Skeleton className="h-24 w-24 rounded-full bg-black/[0.06]" />
        <Skeleton className="mt-5 h-9 w-64 bg-black/[0.08]" />
        <Skeleton className="mt-3 h-4 w-full bg-black/[0.05]" />
        <Skeleton className="mt-2 h-4 w-[80%] bg-black/[0.05]" />
      </main>
    );
  }

  if (status === "missing" || !profile) {
    return (
      <main className="mx-auto max-w-xl px-4 pb-20 pt-28 text-center">
        <h1 className="text-2xl font-bold text-[var(--mkt-ink)]">Author not found</h1>
        <Link to="/blog" className="mt-6 inline-block text-[var(--mkt-green-deep)] underline">
          Back to blog
        </Link>
      </main>
    );
  }

  const { author, posts } = profile;
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-28 sm:px-6">
      <MarketingSeoBreadcrumbs
        inline
        items={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
          { label: author.name },
        ]}
      />

      <header className="mt-5 flex flex-col gap-5 rounded-[1.75rem] border border-[var(--mkt-line)] bg-white px-5 py-7 shadow-[0_18px_50px_-36px_rgba(26,28,44,0.35)] sm:flex-row sm:items-start sm:px-8">
        {author.avatarUrl ? (
          <img
            src={author.avatarUrl}
            alt={author.name}
            width={96}
            height={96}
            className="h-24 w-24 shrink-0 rounded-full object-cover"
          />
        ) : null}
        <div className="min-w-0">
          <h1 className="text-[1.85rem] font-bold leading-tight tracking-tight text-[var(--mkt-ink)]">
            {author.name}
          </h1>
          {author.role ? (
            <p className="mt-1 text-[15px] font-medium text-black/60">{author.role}</p>
          ) : null}
          {author.credentials ? (
            <p className="mt-1 text-[13px] text-black/50">{author.credentials}</p>
          ) : null}
          {author.bio ? (
            <p className="mt-4 text-[15px] leading-relaxed text-[var(--mkt-ink)]/70">
              {author.bio}
            </p>
          ) : null}
          {author.linkedinUrl ? (
            <a
              href={author.linkedinUrl}
              rel="me noopener"
              target="_blank"
              className="mt-3 inline-block text-[14px] font-semibold text-[#0A66C2] hover:underline"
            >
              LinkedIn
            </a>
          ) : null}
        </div>
      </header>

      {posts.length > 0 ? (
        <section className="mt-6 rounded-[1.5rem] border border-[var(--mkt-line)] bg-white px-5 py-7 sm:px-7">
          <h2 className="text-xl font-bold tracking-tight text-[var(--mkt-ink)]">
            {authorPostsHeading(author.name, posts)}
          </h2>
          <ul className="mt-5 space-y-2.5">
            {posts.map((post) => (
              <li key={post.id}>
                <Link
                  to="/blog/$slug"
                  params={{ slug: post.slug }}
                  className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl px-3 py-2.5 text-[15px] font-medium text-[var(--mkt-green-deep)] hover:bg-[var(--mkt-soft)]"
                >
                  <span className="hover:underline">
                    {post.title}
                    {post.role === "reviewer" ? " (reviewed)" : ""}
                  </span>
                  <span className="text-[12px] font-normal text-black/40">
                    {formatBlogDate(blogPublishedAt(post))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-6 text-[14px]">
        <a href="/editorial-policy" className="text-[var(--mkt-green-deep)] hover:underline">
          How Feezo researches and reviews articles
        </a>
      </p>
    </main>
  );
}
