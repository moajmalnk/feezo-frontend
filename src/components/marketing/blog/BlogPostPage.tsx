import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "@tanstack/react-router";
import { Loader2, X } from "lucide-react";

import { MarketingSeoBreadcrumbs } from "@/components/marketing/MarketingPageChrome";
import { BlogCoverImage } from "@/components/marketing/blog/BlogCoverImage";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchPublicBlogDetail,
  fetchRelatedBlogs,
  submitBlogCta,
  submitBlogLead,
  type BlogAdmin,
  type BlogAdminDetail,
  type ContentBlockCTAPayload,
  type FormFieldPayload,
} from "@/lib/api/blogs";
import { BLOG_COVER_IMAGE_SIZES } from "@/lib/blogImages";
import { resolveMediaUrl } from "@/lib/media";
import {
  BLOG_BOOTSTRAP_ID,
  BLOG_COVER_HEIGHT,
  BLOG_COVER_WIDTH,
  blogByline,
  blogPublishedAt,
  buildBlogBotJsonLdScripts,
  buildBlogPostMeta,
  blogModifiedAt,
  formatBlogDate,
  prepareBlogRender,
  toIsoDateTime,
  type BlogBylinePerson,
} from "@/lib/seo/blogBotHtml";
import { resolveBlogSlugRedirect } from "@/lib/seo/blogSlugRedirects";
import {
  pushMarketingEvent,
  type MarketingEventName,
} from "@/lib/seo/analytics";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { applyDocumentSeo, applyNoindex, WHATSAPP_PREFILL, whatsappChatUrl } from "@/lib/seo/public-pages";
import { cn } from "@/lib/utils";

/** Pillar / conversion links that flow equity from blog posts back into the silo. */
function blogExploreLinks(blog: BlogAdminDetail): { to: string; label: string }[] {
  const hay = `${blog.slug} ${blog.focusKeyword ?? ""} ${blog.title} ${blog.category?.name ?? ""}`.toLowerCase();
  const links: { to: string; label: string }[] = [];
  const push = (to: string, label: string) => {
    if (!links.some((l) => l.to === to)) links.push({ to, label });
  };

  if (/kerala|malappuram|malayalam/.test(hay)) {
    push("/solutions/kerala-schools", "Kerala schools solution");
    push("/school-fee-management-software-kerala", "Kerala fee software");
  }
  if (/account|ledger|trial balance|profit|expense|tally/.test(hay)) {
    push("/features/school-accounting", "School accounting");
  }
  if (/transport|bus/.test(hay)) {
    push("/features/school-fee-management", "Fee management");
  }
  if (/tuition|coaching|batch|academy|neet|jee/.test(hay)) {
    push("/solutions/tuition-and-coaching-centres", "Tuition & coaching");
  }
  if (/excel|vs-|compare|replace/.test(hay)) {
    push("/compare/feezo-vs-excel", "Feezo vs Excel");
  }
  if (/whatsapp|reminder|follow-up|follow up/.test(hay)) {
    push("/tools/fee-reminder-generator", "Fee reminder generator");
  }
  if (/uae|dubai|abu dhabi|gcc|gulf|saudi|qatar|kuwait|oman|bahrain/.test(hay)) {
    push("/where-we-serve", "Where we serve");
  }

  push("/features/school-fee-management", "School fee management");
  push("/pricing", "Pricing");
  push("/signup/school", "Start free trial");
  return links.slice(0, 5);
}

/** Map blog link CTAs to GA4 marketing events. */
function blogLinkCtaEvent(url: string): MarketingEventName | null {
  const href = url.trim().toLowerCase();
  if (href.includes("wa.me") || href.includes("whatsapp.com") || href.includes("api.whatsapp.com")) {
    return "whatsapp_click";
  }
  try {
    const path = href.startsWith("http")
      ? new URL(href).pathname
      : href.split("?")[0] || href;
    if (path === "/contact" || path.startsWith("/contact/")) return "demo_request";
    if (path === "/signup" || path.startsWith("/signup/")) return "trial_start";
  } catch {
    if (href.includes("/contact")) return "demo_request";
    if (href.includes("/signup")) return "trial_start";
  }
  return null;
}

/** Edge middleware embeds the published post so the first render skips the skeleton. */
function readBlogBootstrap(slug: string, preview: boolean): BlogAdminDetail | null {
  if (preview || typeof document === "undefined") return null;
  const el = document.getElementById(BLOG_BOOTSTRAP_ID);
  if (!el?.textContent) return null;
  try {
    const data = JSON.parse(el.textContent) as { slug?: string; blog?: BlogAdminDetail };
    return data.slug === slug && data.blog ? data.blog : null;
  } catch {
    return null;
  }
}

function BylinePerson({ person }: { person: BlogBylinePerson }) {
  if (!person.href) return <>{person.name}</>;
  const slug = person.href.replace(/^\/author\//, "");
  return (
    <Link
      to="/author/$slug"
      params={{ slug }}
      rel="author"
      className="font-medium text-[var(--mkt-ink)]/75 underline-offset-2 hover:underline"
    >
      {person.name}
    </Link>
  );
}

function BlogPostSkeleton() {
  return (
    <main
      id="main"
      className="mx-auto w-full max-w-3xl flex-1 px-4 pb-20 pt-28 sm:px-6"
      aria-busy="true"
      aria-label="Loading article"
    >
      <div className="flex items-center gap-2">
        <Skeleton className="h-3.5 w-10 bg-black/[0.05]" />
        <Skeleton className="h-3.5 w-2 bg-black/[0.04]" />
        <Skeleton className="h-3.5 w-10 bg-black/[0.05]" />
        <Skeleton className="h-3.5 w-2 bg-black/[0.04]" />
        <Skeleton className="h-3.5 w-40 bg-black/[0.05]" />
      </div>
      <Skeleton className="mt-4 h-3 w-28 rounded-full bg-black/[0.06]" />
      <Skeleton className="mt-3 h-9 w-[95%] bg-black/[0.08] sm:h-10" />
      <Skeleton className="mt-2 h-9 w-[70%] bg-black/[0.07] sm:h-10" />
      <Skeleton className="mt-4 h-4 w-full bg-black/[0.05]" />
      <Skeleton className="mt-2 h-4 w-[88%] bg-black/[0.05]" />
      <Skeleton className="mt-4 h-3.5 w-56 bg-black/[0.04]" />
      <Skeleton className="mt-8 aspect-[16/9] w-full rounded-2xl bg-black/[0.06]" />
      <div className="mt-10 space-y-3">
        <Skeleton className="h-6 w-48 bg-black/[0.07]" />
        <Skeleton className="h-3.5 w-full bg-black/[0.05]" />
        <Skeleton className="h-3.5 w-full bg-black/[0.05]" />
        <Skeleton className="h-3.5 w-[92%] bg-black/[0.05]" />
        <Skeleton className="h-3.5 w-[80%] bg-black/[0.05]" />
        <Skeleton className="mt-6 h-6 w-56 bg-black/[0.07]" />
        <Skeleton className="h-3.5 w-full bg-black/[0.05]" />
        <Skeleton className="h-3.5 w-[90%] bg-black/[0.05]" />
        <Skeleton className="h-3.5 w-[70%] bg-black/[0.05]" />
      </div>
    </main>
  );
}

function LeadFormFields({
  fields,
  values,
  onChange,
}: {
  fields: FormFieldPayload[];
  values: Record<string, string>;
  onChange: (id: string, value: string) => void;
}) {
  return (
    <div className="space-y-3">
      {fields.map((field, i) => {
        const id = field.id || `f-${i}`;
        const common = {
          id,
          required: field.required,
          placeholder: field.placeholder || undefined,
          value: values[id] || "",
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            onChange(id, e.target.value),
          className:
            "w-full rounded-xl border border-black/10 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--mkt-green)]",
        };
        return (
          <div key={id} className="space-y-1">
            <label
              htmlFor={id}
              className="text-xs font-semibold uppercase tracking-wide text-black/50"
            >
              {field.label}
              {field.required ? " *" : ""}
            </label>
            {field.fieldType === "textarea" ? (
              <textarea {...common} rows={3} />
            ) : (
              <input
                {...common}
                type={
                  field.fieldType === "email"
                    ? "email"
                    : field.fieldType === "phone"
                      ? "tel"
                      : field.fieldType === "number"
                        ? "number"
                        : field.fieldType === "date"
                          ? "date"
                          : "text"
                }
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function blogPublicShareUrl(slug: string, canonical?: string | null): string {
  const raw = canonical?.trim();
  if (raw && /^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      u.searchParams.delete("preview");
      return u.toString();
    } catch {
      /* fall through */
    }
  }
  if (typeof window !== "undefined") {
    const u = new URL(`/blog/${encodeURIComponent(slug)}`, window.location.origin);
    u.searchParams.delete("preview");
    return u.toString();
  }
  return `https://www.feezo.app/blog/${encodeURIComponent(slug)}`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* insecure context / permission — try legacy fallback */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function BlogPostPage({ slug, preview = false }: { slug: string; preview?: boolean }) {
  const redirectedSlug = resolveBlogSlugRedirect(slug);
  const bootRef = useRef<{ slug: string; blog: BlogAdminDetail } | null | undefined>(undefined);
  if (bootRef.current === undefined) {
    const boot = readBlogBootstrap(slug, preview);
    bootRef.current = boot ? { slug, blog: boot } : null;
  }
  const [blog, setBlog] = useState<BlogAdminDetail | null>(bootRef.current?.blog ?? null);
  const [related, setRelated] = useState<BlogAdmin[]>([]);
  const [loading, setLoading] = useState(!bootRef.current);
  const [notFound, setNotFound] = useState(false);
  const [isDraftPreview, setIsDraftPreview] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupValues, setPopupValues] = useState<Record<string, string>>({});
  const [popupDone, setPopupDone] = useState<string | null>(null);
  const [ctaOpen, setCtaOpen] = useState<ContentBlockCTAPayload | null>(null);
  const [ctaValues, setCtaValues] = useState<Record<string, string>>({});
  const [ctaDone, setCtaDone] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    if (redirectedSlug) return;
    let cancelled = false;
    setLinkCopied(false);
    const boot = bootRef.current?.slug === slug && !preview ? bootRef.current.blog : null;
    bootRef.current = null;
    void (async () => {
      if (!boot) setLoading(true);
      setNotFound(false);
      setIsDraftPreview(false);
      try {
        const { blog: detail, preview: draftPreview } = boot
          ? { blog: boot, preview: false }
          : await fetchPublicBlogDetail(slug, { preview });
        if (cancelled) return;
        setBlog(detail);
        setIsDraftPreview(draftPreview || (preview && !detail.published));
        const meta = buildBlogPostMeta(detail, slug);
        applyDocumentSeo({
          path: `/blog/${slug}`,
          canonical: meta.canonical,
          title: draftPreview ? `[Draft] ${meta.title}` : meta.title,
          description: meta.description,
          ogTitle: meta.ogTitle,
          ogDescription: meta.ogDescription,
          ogUrl: meta.ogUrl,
          ogImage: meta.ogImage,
          noindex: draftPreview || preview || meta.robots.toLowerCase().includes("noindex"),
          jsonLd: [],
        });
        // applyDocumentSeo defaults og:type to website — restore article + Open Graph times.
        const setProp = (property: string, content: string) => {
          let el = document.head.querySelector(`meta[property="${property}"]`) as HTMLMetaElement | null;
          if (!el) {
            el = document.createElement("meta");
            el.setAttribute("property", property);
            document.head.appendChild(el);
          }
          el.setAttribute("content", content);
        };
        setProp("og:type", "article");
        if (meta.articlePublishedTime) setProp("article:published_time", meta.articlePublishedTime);
        if (meta.articleModifiedTime) setProp("article:modified_time", meta.articleModifiedTime);
        if (meta.articleAuthor) setProp("article:author", meta.articleAuthor);
        // Inject JSON-LD for clients (skip structured data on draft previews)
        const existing = document.getElementById("feezo-blog-jsonld");
        if (existing) existing.remove();
        if (!draftPreview && detail.published) {
          const holder = document.createElement("div");
          holder.id = "feezo-blog-jsonld";
          holder.innerHTML = buildBlogBotJsonLdScripts(detail, slug);
          document.head.appendChild(holder);
        }

        if (detail.published) {
          const rel = await fetchRelatedBlogs(slug);
          if (!cancelled) setRelated(rel);
        } else if (!cancelled) {
          setRelated([]);
        }
      } catch {
        if (!cancelled) {
          setNotFound(true);
          setBlog(null);
          applyNoindex();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      document.getElementById("feezo-blog-jsonld")?.remove();
    };
  }, [slug, preview, redirectedSlug]);

  useEffect(() => {
    if (redirectedSlug) return;
    if (!blog?.leadPopup?.enabled || !blog.leadPopup.showOnLoad) return;
    const key = `feezo-blog-popup:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {
      /* ignore */
    }
    const delay = Math.max(0, (blog.leadPopup.delaySeconds || 0) * 1000);
    const t = window.setTimeout(() => {
      setPopupOpen(true);
      try {
        sessionStorage.setItem(key, "1");
      } catch {
        /* ignore */
      }
    }, delay);
    return () => window.clearTimeout(t);
  }, [blog, slug, redirectedSlug]);

  // Same ids / ToC / sanitized HTML as the edge-rendered article (blogBotHtml).
  const prepared = useMemo(() => (blog ? prepareBlogRender(blog) : null), [blog]);
  const faqs = prepared?.faqs ?? [];

  if (redirectedSlug) {
    return (
      <Navigate
        to="/blog/$slug"
        params={{ slug: redirectedSlug }}
        search={preview ? { preview: true } : {}}
        replace
      />
    );
  }

  const submitPopup = async () => {
    if (!blog?.leadPopup) return;
    setSubmitting(true);
    try {
      const values = (blog.leadPopup.form.fields || []).map((f, i) => {
        const id = f.id || `f-${i}`;
        return {
          fieldId: id,
          fieldLabel: f.label,
          fieldType: f.fieldType,
          value: popupValues[id] || "",
        };
      });
      const res = await submitBlogLead(blog.id, values);
      pushMarketingEvent("lead_form_submit", { cta_location: "blog", form: "lead_popup" });
      setPopupDone(res.successMessage || "Thank you!");
    } catch (err) {
      setPopupDone(err instanceof Error ? err.message : "Could not submit");
    } finally {
      setSubmitting(false);
    }
  };

  const submitCta = async () => {
    if (!blog || !ctaOpen?.id) return;
    setSubmitting(true);
    try {
      const values = (ctaOpen.fields || []).map((f, i) => {
        const id = f.id || `f-${i}`;
        return {
          fieldId: id,
          fieldLabel: f.label,
          fieldType: f.fieldType,
          value: ctaValues[id] || "",
        };
      });
      const res = await submitBlogCta(blog.id, ctaOpen.id, values);
      pushMarketingEvent("lead_form_submit", { cta_location: "blog", form: "block_cta" });
      setCtaDone(res.successMessage || "Thank you!");
    } catch (err) {
      setCtaDone(err instanceof Error ? err.message : "Could not submit");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <BlogPostSkeleton />;
  }

  if (notFound || !blog || !prepared) {
    return (
      <main className="mx-auto max-w-xl px-4 pb-20 pt-28 text-center">
        <h1 className="text-2xl font-bold text-[var(--mkt-ink)]">Article not found</h1>
        <p className="mt-2 text-black/55">
          {preview
            ? "Draft preview needs a signed-in super-admin session, or this slug doesn’t exist."
            : "This blog post is unavailable or unpublished."}
        </p>
        <Link to="/blog" className="mt-6 inline-block text-[var(--mkt-green-deep)] underline">
          Back to blog
        </Link>
      </main>
    );
  }

  return (
    <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-28 sm:px-6">
      {isDraftPreview ? (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="font-semibold">Draft preview</p>
          <p className="mt-0.5 text-amber-900/75">
            Only staff can see this. Visitors won’t find it until you publish.
          </p>
        </div>
      ) : null}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_18.5rem]">
        <div className="min-w-0">
          <MarketingSeoBreadcrumbs
            inline
            items={[
              { label: "Home", href: "/" },
              { label: "Blog", href: "/blog" },
              { label: blog.title },
            ]}
          />

          <article>
            <header className="mt-5 rounded-[1.75rem] border border-[var(--mkt-line)] bg-white px-5 py-7 shadow-[0_18px_50px_-36px_rgba(26,28,44,0.35)] sm:px-8 sm:py-9">
              {blog.category?.name ? (
                <p className="inline-flex rounded-full bg-[var(--mkt-green)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
                  <Link to="/blog">{blog.category.name}</Link>
                </p>
              ) : null}
              <h1 className="mt-4 max-w-3xl text-[1.85rem] font-bold leading-[1.15] tracking-tight text-[var(--mkt-ink)] sm:text-[2.35rem]">
                {blog.title}
              </h1>
              {blog.excerpt ? (
                <p className="mt-4 max-w-2xl text-[1.05rem] leading-relaxed text-[var(--mkt-ink)]/65 sm:text-[1.125rem]">
                  {blog.excerpt}
                </p>
              ) : null}
              {(() => {
                const { author, reviewer } = blogByline(blog);
                return (
                  <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-black/[0.06] pt-4 text-[13px] text-black/45">
                    <span>
                      By <BylinePerson person={author} />
                    </span>
                    {reviewer ? (
                      <span>
                        · Reviewed by <BylinePerson person={reviewer} />
                        {reviewer.credentials ? `, ${reviewer.credentials}` : ""}
                      </span>
                    ) : null}
                    {blog.readTime ? <span>· {blog.readTime}</span> : null}
                    <span>
                      · Published{" "}
                      <time dateTime={toIsoDateTime(blogPublishedAt(blog))}>
                        {formatBlogDate(blogPublishedAt(blog))}
                      </time>
                    </span>
                    <span>
                      · Updated{" "}
                      <time dateTime={toIsoDateTime(blogModifiedAt(blog))}>
                        {formatBlogDate(blogModifiedAt(blog))}
                      </time>
                    </span>
                  </div>
                );
              })()}
            </header>

            {blog.thumbnail ? (
              <BlogCoverImage
                src={blog.thumbnail}
                alt={blog.thumbnailAlt || blog.title}
                width={BLOG_COVER_WIDTH}
                height={BLOG_COVER_HEIGHT}
                sizes={BLOG_COVER_IMAGE_SIZES}
                priority
                eager
                className="mt-6 aspect-[16/9] w-full rounded-[1.5rem] shadow-[0_18px_50px_-36px_rgba(26,28,44,0.4)]"
              />
            ) : null}

            {prepared.showToc ? (
              <nav
                aria-label="Table of contents"
                className="mt-6 rounded-[1.5rem] border border-[var(--mkt-line)] bg-white px-5 py-5 shadow-[0_14px_40px_-34px_rgba(26,28,44,0.35)] sm:px-7"
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-black/40">
                  In this article
                </p>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[14px] text-[var(--mkt-green-deep)]">
                  {prepared.toc.map((item) => (
                    <li key={item.id}>
                      <a href={`#${item.id}`} className="hover:underline">
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}

            <div className="mt-6 space-y-5">
              {prepared.sections.map(({ block, titleId, contentHtml }, i) => (
                <section
                  key={i}
                  className="min-w-0 overflow-hidden rounded-[1.5rem] border border-[var(--mkt-line)] bg-white px-5 py-6 shadow-[0_14px_40px_-34px_rgba(26,28,44,0.35)] sm:px-7 sm:py-8"
                >
                  {block.title ? (
                    <h2
                      id={titleId ?? undefined}
                      className="flex scroll-mt-28 items-start gap-3 text-[1.35rem] font-bold leading-snug tracking-tight text-[var(--mkt-ink)] sm:text-[1.5rem]"
                    >
                      <span
                        className="mt-1.5 inline-block h-2.5 w-7 shrink-0 rounded-full bg-[var(--mkt-green)]"
                        aria-hidden
                      />
                      <span>{block.title}</span>
                    </h2>
                  ) : null}
                  {block.highlightedText ? (
                    <p
                      className={cn(
                        "rounded-2xl border border-[var(--mkt-green)]/25 bg-[var(--mkt-green)]/[0.07] px-4 py-3.5 text-[15px] font-medium leading-relaxed text-[var(--mkt-ink)]",
                        block.title && "mt-5",
                      )}
                    >
                      {block.highlightedText}
                    </p>
                  ) : null}
                  {contentHtml ? (
                    <div
                      className={cn(
                        "feezo-blog-prose",
                        (block.title || block.highlightedText) && "mt-5",
                      )}
                      dangerouslySetInnerHTML={{ __html: contentHtml }}
                    />
                  ) : null}
                  {block.table?.rows?.length ? (
                    <figure className="feezo-blog-table mt-7">
                      {block.table.caption?.trim() ? (
                        <figcaption className="feezo-blog-table__caption">
                          {block.table.caption}
                        </figcaption>
                      ) : null}
                      <div className="feezo-blog-table__scroll">
                        <table>
                          {(() => {
                            const rows = block.table!.rows;
                            const headerRowOn = rows[0]?.cells.every((c) => c.isHeader) ?? false;
                            const bodyRows = headerRowOn ? rows.slice(1) : rows;

                            return (
                              <>
                                {headerRowOn ? (
                                  <thead>
                                    <tr>
                                      {rows[0].cells.map((cell, ci) => (
                                        <th key={ci} scope="col">
                                          {cell.content}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                ) : null}
                                <tbody>
                                  {bodyRows.map((row, ri) => (
                                    <tr key={ri}>
                                      {row.cells.map((cell, ci) => {
                                        const Tag = cell.isHeader ? "th" : "td";
                                        return (
                                          <Tag key={ci} scope={cell.isHeader ? "row" : undefined}>
                                            {cell.content}
                                          </Tag>
                                        );
                                      })}
                                    </tr>
                                  ))}
                                </tbody>
                              </>
                            );
                          })()}
                        </table>
                      </div>
                    </figure>
                  ) : null}
                  {(block.images || []).map((img, ii) => (
                    <BlogCoverImage
                      key={ii}
                      src={img.url}
                      alt={img.alt || block.title || blog.title}
                      className="mt-6 min-h-40 w-full rounded-2xl"
                      imgClassName="h-auto"
                      sizes={BLOG_COVER_IMAGE_SIZES}
                    />
                  ))}
                  {(block.videos || []).map((url, vi) => (
                    <video
                      key={vi}
                      src={resolveMediaUrl(url)}
                      controls
                      className="mt-6 w-full rounded-2xl"
                    />
                  ))}
                  {(block.ctas || []).length > 0 ? (
                    <div className="mt-6 flex flex-wrap gap-2 border-t border-black/[0.06] pt-5">
                      {(block.ctas || []).map((cta, ci) =>
                        cta.ctaType === "link" && cta.url ? (
                          <a
                            key={ci}
                            href={cta.url}
                            className="inline-flex rounded-full bg-[var(--mkt-green)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--mkt-green-deep)]"
                            onClick={() => {
                              const event = blogLinkCtaEvent(cta.url || "");
                              if (event) {
                                pushMarketingEvent(event, { cta_location: "blog" });
                              }
                            }}
                          >
                            {cta.buttonText}
                          </a>
                        ) : (
                          <button
                            key={ci}
                            type="button"
                            className="inline-flex rounded-full bg-[var(--mkt-green)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--mkt-green-deep)]"
                            onClick={() => {
                              setCtaOpen(cta);
                              setCtaValues({});
                              setCtaDone(null);
                            }}
                          >
                            {cta.buttonText}
                          </button>
                        ),
                      )}
                    </div>
                  ) : null}
                </section>
              ))}
            </div>

            {faqs.length > 0 ? (
              <section
                className="mt-6 rounded-[1.5rem] border border-[var(--mkt-line)] bg-white px-5 py-7 shadow-[0_14px_40px_-34px_rgba(26,28,44,0.35)] sm:px-7"
                aria-label="FAQ"
              >
                <h2
                  id={prepared.faqId ?? undefined}
                  className="flex scroll-mt-28 items-start gap-3 text-[1.35rem] font-bold tracking-tight text-[var(--mkt-ink)] sm:text-[1.5rem]"
                >
                  <span
                    className="mt-1.5 inline-block h-2.5 w-7 shrink-0 rounded-full bg-[var(--mkt-green)]"
                    aria-hidden
                  />
                  Frequently Asked Questions
                </h2>
                <div className="mt-6 space-y-3">
                  {faqs.map((faq, i) => (
                    <div
                      key={i}
                      className="rounded-2xl border border-black/[0.06] bg-[var(--mkt-soft)]/60 px-4 py-4"
                    >
                      <h3 className="text-[15px] font-semibold text-[var(--mkt-ink)]">
                        {faq.question}
                      </h3>
                      <p className="mt-2 text-[14px] leading-relaxed text-black/65">{faq.answer}</p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </article>

          {related.length > 0 || blog ? (
            <section
              aria-label="Related articles"
              className="mt-6 rounded-[1.5rem] border border-[var(--mkt-line)] bg-white px-5 py-7 shadow-[0_14px_40px_-34px_rgba(26,28,44,0.35)] sm:px-7"
            >
              {related.length > 0 ? (
                <>
                  <h2 className="flex items-start gap-3 text-xl font-bold tracking-tight text-[var(--mkt-ink)]">
                    <span
                      className="mt-1.5 inline-block h-2.5 w-7 shrink-0 rounded-full bg-[var(--mkt-green)]"
                      aria-hidden
                    />
                    Related articles
                  </h2>
                  <ul className="mt-5 space-y-2.5">
                    {related.map((r) => (
                      <li key={r.id}>
                        <Link
                          to="/blog/$slug"
                          params={{ slug: r.slug }}
                          className="group flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2.5 text-[15px] font-medium text-[var(--mkt-green-deep)] transition hover:border-[var(--mkt-line)] hover:bg-[var(--mkt-soft)]"
                        >
                          <span className="group-hover:underline">{r.title}</span>
                          <span aria-hidden className="text-black/25">
                            →
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              {blog ? (
                <nav
                  aria-label="Explore more"
                  className={cn(related.length > 0 ? "mt-7 border-t border-[var(--mkt-line)] pt-6" : "")}
                >
                  <h2 className="text-[15px] font-bold tracking-tight text-[var(--mkt-ink)]">
                    Explore more
                  </h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {blogExploreLinks(blog).map((link) => (
                      <li key={link.to}>
                        <Link
                          to={link.to as never}
                          className="inline-flex items-center rounded-full border border-[var(--mkt-line)] bg-[var(--mkt-soft)] px-3.5 py-2 text-[13px] font-semibold text-[var(--mkt-ink)] transition hover:border-[var(--mkt-green)]/40 hover:text-[var(--mkt-green-deep)]"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-28">
          <div className="rounded-[1.35rem] border border-[var(--mkt-line)] bg-white p-4 shadow-[0_14px_40px_-34px_rgba(26,28,44,0.35)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-black/40">
              Share this article
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                className={cn(
                  "inline-flex items-center justify-center rounded-xl border px-3 py-2.5 text-[13px] font-semibold transition",
                  linkCopied
                    ? "border-[var(--mkt-green)]/50 bg-[var(--mkt-green)]/10 text-[var(--mkt-green-deep)]"
                    : "border-black/10 bg-[var(--mkt-soft)] text-[var(--mkt-ink)] hover:border-[var(--mkt-green)]/40",
                )}
                onClick={() => {
                  const url = blogPublicShareUrl(slug, blog.canonicalUrl);
                  void copyTextToClipboard(url).then((ok) => {
                    if (!ok) {
                      window.prompt("Copy this link:", url);
                      return;
                    }
                    setLinkCopied(true);
                    window.setTimeout(() => setLinkCopied(false), 2000);
                  });
                }}
              >
                {linkCopied ? "Copied!" : "Copy link"}
              </button>
              <a
                href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(`https://www.feezo.app/blog/${slug}`)}&text=${encodeURIComponent(blog.title)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-xl bg-[var(--mkt-ink)] px-3 py-2.5 text-[13px] font-semibold text-white"
              >
                Share on X
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`https://www.feezo.app/blog/${slug}`)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-xl bg-[#0A66C2] px-3 py-2.5 text-[13px] font-semibold text-white"
              >
                Share on LinkedIn
              </a>
            </div>
          </div>
          <div className="rounded-[1.35rem] bg-[var(--mkt-ink)] p-5 text-white shadow-[0_18px_50px_-30px_rgba(26,28,44,0.65)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">
              Ready to simplify fees?
            </p>
            <p className="mt-2 text-[15px] leading-relaxed text-white/80">
              Collect fees, send reminders, and see cash clearly — without spreadsheet chaos.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                to="/signup/$step"
                params={{ step: "school" }}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[var(--mkt-green)] px-4 text-[13px] font-semibold text-white transition hover:bg-[var(--mkt-green-deep)]"
                onClick={() => pushMarketingEvent("trial_start", { cta_location: "blog" })}
              >
                Start free trial →
              </Link>
              <Link
                to="/contact"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-white/25 bg-white/5 px-4 text-[13px] font-semibold text-white transition hover:bg-white/10"
                onClick={() => pushMarketingEvent("demo_request", { cta_location: "blog" })}
              >
                Book a demo
              </Link>
              <a
                href={whatsappChatUrl(WHATSAPP_PREFILL)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 text-[13px] font-semibold text-white transition hover:brightness-105"
                onClick={() => pushMarketingEvent("whatsapp_click", { cta_location: "blog" })}
              >
                <WhatsAppIcon className="h-4 w-4" aria-hidden />
                WhatsApp
              </a>
            </div>
          </div>
        </aside>
      </div>

      {popupOpen && blog.leadPopup?.enabled ? (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <button
              type="button"
              className="absolute right-3 top-3 rounded-full p-1 text-black/40 hover:bg-black/5"
              onClick={() => setPopupOpen(false)}
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            {blog.leadPopup.poster ? (
              <BlogCoverImage
                src={blog.leadPopup.poster}
                alt=""
                className="mb-3 max-h-36 w-full rounded-xl"
                sizes="28rem"
                eager
              />
            ) : null}
            <h2 className="pr-8 text-lg font-semibold">{blog.leadPopup.form.title}</h2>
            {blog.leadPopup.form.description ? (
              <p className="mt-1 text-sm text-black/60">{blog.leadPopup.form.description}</p>
            ) : null}
            {popupDone ? (
              <p className="mt-4 text-sm font-medium text-emerald-700">{popupDone}</p>
            ) : (
              <div className="mt-4 space-y-4">
                <LeadFormFields
                  fields={blog.leadPopup.form.fields}
                  values={popupValues}
                  onChange={(id, value) => setPopupValues((prev) => ({ ...prev, [id]: value }))}
                />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitPopup()}
                  className="w-full rounded-full bg-[var(--mkt-green)] py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {submitting ? "Submitting…" : blog.leadPopup.form.submitButtonText}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {ctaOpen ? (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <button
              type="button"
              className="absolute right-3 top-3 rounded-full p-1 text-black/40 hover:bg-black/5"
              onClick={() => setCtaOpen(null)}
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="pr-8 text-lg font-semibold">{ctaOpen.buttonText}</h2>
            {ctaDone ? (
              <p className="mt-4 text-sm font-medium text-emerald-700">{ctaDone}</p>
            ) : (
              <div className="mt-4 space-y-4">
                <LeadFormFields
                  fields={ctaOpen.fields || []}
                  values={ctaValues}
                  onChange={(id, value) => setCtaValues((prev) => ({ ...prev, [id]: value }))}
                />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitCta()}
                  className="w-full rounded-full bg-[var(--mkt-green)] py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {submitting ? "Submitting…" : "Submit"}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}
