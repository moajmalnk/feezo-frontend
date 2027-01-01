import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ChevronDown,
  Copy,
  HelpCircle,
  Loader2,
  MoveDown,
  MoveUp,
  Plus,
  Redo2,
  RefreshCw,
  Trash2,
  Undo2,
  Inbox,
  Link2,
} from "lucide-react";
import { toast } from "sonner";

import { BlogEditorSkeleton } from "@/components/admin/blogs/BlogsViewSkeleton";
import { BlogOnPageSeoPanel } from "./BlogOnPageSeoPanel";
import { BlogExternalLinkSuggestions } from "./BlogExternalLinkSuggestions";
import { BlogLinkSuggestions } from "./BlogLinkSuggestions";
import { BlogPublishChecklist } from "./BlogPublishChecklist";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { BlogTableEditor } from "@/components/admin/blogs/BlogTableEditor";
import { gradeBlogSeo } from "./blogSeoGradeLogic";
import {
  BLOG_GATE,
  evaluatePublishGate,
  normalizePostType,
  type PublishGateFailure,
} from "./blogPublishGate";
import {
  BLOG_SERP_TITLE_MAX,
  blogMetaTitleBudget,
  formatBlogSerpTitle,
  normalizeBlogTitleWhitespace,
} from "@/lib/seo/blogSerpTitle";
import { blogCanonicalUrl, blogPath } from "@/lib/seo/canonical";
import { feezoXIntentShareUrl } from "@/lib/seo/blogXIntent";
import { RichTextEditor } from "@/components/admin/blogs/RichTextEditor";
import {
  useBlogDraftHistory,
  type BlogDraftSnapshot,
} from "@/components/admin/blogs/useBlogDraftHistory";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { resolveMediaUrl } from "@/lib/media";
import {
  createAdminBlog,
  createBlogCategory,
  evaluateAdminBlogPublishGate,
  fetchAdminBlogCategories,
  fetchAdminBlogDetail,
  fetchBlogAuthors,
  fetchBlogCtaSubmissions,
  fetchBlogLeadSubmissions,
  slugifyBlogTitle,
  updateAdminBlog,
  uploadBlogAsset,
  type BlogAdminPayload,
  type BlogAuthorProfile,
  type BlogCategory,
  type BlogPostType,
  type BlogFAQPayload,
  type BlogSubmissionRow,
  type ContentBlockCTAPayload,
  type ContentBlockPayload,
  type FormFieldPayload,
  type LeadPopupPayload,
  type TableData,
} from "@/lib/api/blogs";
import {
  fetchBlogSeoDashboard,
  rerunBlogSeoChecks,
  seoJobCopy,
  type BlogSeoDashboardRow,
} from "@/lib/api/blog-seo";
import { ApiError } from "@/lib/api/client";
import {
  BLOG_AI_APPLY_EVENT,
  publishBlogAiDraft,
  type BlogAiPatch,
} from "@/lib/blog-ai-bridge";
import { BlogAiAskButton } from "@/components/admin/blogs/BlogAiAssistant";
import { cn } from "@/lib/utils";

const BLOG_SITE_ORIGIN = "https://www.feezo.app";
const BLOG_SITEMAP_URL = `${BLOG_SITE_ORIGIN}/sitemap.xml`;
/** Mirrors BLOG_DEFAULT_ROBOTS in feezo-backend/lib/blogs.php. */
const DEFAULT_BLOG_ROBOTS =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
/** Mirrors BLOG_LEGACY_ROBOTS in feezo-backend/lib/blogs.php. */
const LEGACY_BLOG_ROBOTS = new Set([
  "index, follow",
  "index, follow, max-image-preview:large, max-snippet:-1",
]);

function normalizeBlogRobots(robots: string | null | undefined): string {
  const value = (robots ?? "").trim();
  const key = value.toLowerCase().replace(/\s*,\s*/g, ", ");
  return !value || LEGACY_BLOG_ROBOTS.has(key) ? DEFAULT_BLOG_ROBOTS : value;
}

async function copyText(label: string, value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  } catch {
    toast.error(`Could not copy ${label.toLowerCase()}`);
  }
}

function editorIndexLabel(
  published: boolean,
  seo: BlogSeoDashboardRow | null,
): { label: string; tone: string; detail?: string } {
  if (!published) {
    return { label: "Draft", tone: "text-black/45", detail: "Not in sitemap until published" };
  }
  if (!seo) {
    return { label: "No check yet", tone: "text-black/45" };
  }
  if (!seo.index) {
    return {
      label: "Scheduled",
      tone: "text-amber-700",
      detail: seoJobCopy(seo).detail || undefined,
    };
  }
  if (seo.index.indexed === true) {
    return {
      label: "Indexed",
      tone: "text-emerald-700",
      detail: `Day ${seo.index.dayOffset}${seo.index.coverageState ? ` · ${seo.index.coverageState}` : ""}`,
    };
  }
  if (seo.index.indexed === false) {
    return {
      label: "Not indexed",
      tone: "text-red-600",
      detail: seo.index.coverageState || `Day ${seo.index.dayOffset}`,
    };
  }
  return {
    label: seo.index.coverageState || "Pending",
    tone: "text-amber-700",
    detail: `Day ${seo.index.dayOffset}`,
  };
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function countWords(text: string): number {
  const t = text.trim();
  if (!t) return 0;
  return t.split(/\s+/).filter(Boolean).length;
}

function FieldCount({
  value,
  target,
  unit = "chars",
  warnOver,
  warnUnder,
}: {
  value: number;
  target?: number;
  unit?: "chars" | "words";
  warnOver?: boolean;
  warnUnder?: boolean;
}) {
  const warn = Boolean(warnOver || warnUnder);
  return (
    <span
      className={cn(
        "shrink-0 text-[11px] font-medium tabular-nums",
        warn ? "text-amber-700" : "text-black/40",
      )}
    >
      {target != null ? `${value}/${target}` : value} {unit}
    </span>
  );
}

function LabelWithCount({ children, count }: { children: ReactNode; count?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <Label className="mb-0">{children}</Label>
      {count}
    </div>
  );
}

function emptyBlock(order: number): ContentBlockPayload {
  return {
    order,
    title: "",
    content: "",
    highlightedText: "",
    images: [],
    videos: [],
    table: null,
    ctas: [],
  };
}

function emptyCta(order: number): ContentBlockCTAPayload {
  return {
    ctaType: "link",
    buttonText: "",
    order,
    url: "",
    successMessage: "Thank you! We will contact you soon.",
    fields: [],
  };
}

function emptyField(order: number): FormFieldPayload {
  return {
    label: "",
    fieldType: "text",
    placeholder: "",
    required: true,
    order,
    options: null,
  };
}

function emptyPopup(): LeadPopupPayload {
  return {
    enabled: false,
    poster: null,
    showOnLoad: true,
    delaySeconds: 0,
    form: {
      title: "",
      description: "",
      submitButtonText: "Submit",
      successMessage: "Thank you! We will contact you soon.",
      fields: [emptyField(0)],
    },
  };
}

/** Expert school-team lead presets (sales-qualified, not vanity email-only). */
const TEAM_LEAD_PRESETS: {
  id: string;
  label: string;
  title: string;
  description: string;
  submitButtonText: string;
  successMessage: string;
  delaySeconds: number;
  fields: Array<{
    label: string;
    fieldType: FormFieldPayload["fieldType"];
    placeholder: string;
    required: boolean;
  }>;
}[] = [
  {
    id: "demo",
    label: "Book a school demo",
    title: "Book a Feezo demo for your school team",
    description:
      "Share your school details. We’ll set up a 20-minute walkthrough for fee collection, WhatsApp reminders, and receipts.",
    submitButtonText: "Request demo",
    successMessage: "Thanks! Our team will WhatsApp you within one business day.",
    delaySeconds: 12,
    fields: [
      {
        label: "School name",
        fieldType: "text",
        placeholder: "e.g. Sunrise Public School",
        required: true,
      },
      {
        label: "Your name & role",
        fieldType: "text",
        placeholder: "e.g. Priya — Accounts Head",
        required: true,
      },
      {
        label: "WhatsApp / phone",
        fieldType: "phone",
        placeholder: "10-digit mobile",
        required: true,
      },
      {
        label: "Student strength",
        fieldType: "select",
        placeholder: "Select range",
        required: false,
      },
    ],
  },
  {
    id: "trial",
    label: "Start free trial",
    title: "Start your school’s 14-day Feezo trial",
    description:
      "Get fee reminders, digital receipts, and parent WhatsApp updates live for your team — no card required.",
    submitButtonText: "Start free trial",
    successMessage: "You’re in. We’ll send setup steps on WhatsApp shortly.",
    delaySeconds: 8,
    fields: [
      {
        label: "School name",
        fieldType: "text",
        placeholder: "Official school name",
        required: true,
      },
      {
        label: "Work email",
        fieldType: "email",
        placeholder: "accounts@yourschool.edu",
        required: true,
      },
      {
        label: "WhatsApp / phone",
        fieldType: "phone",
        placeholder: "Decision-maker mobile",
        required: true,
      },
    ],
  },
  {
    id: "checklist",
    label: "Fee ops checklist",
    title: "Get the school fee-ops checklist",
    description:
      "A practical checklist for accounts teams: reminders, receipts, dues follow-ups, and parent communication.",
    submitButtonText: "Send me the checklist",
    successMessage: "Checklist on the way — watch WhatsApp and email.",
    delaySeconds: 18,
    fields: [
      {
        label: "School / trust name",
        fieldType: "text",
        placeholder: "School or society name",
        required: true,
      },
      {
        label: "WhatsApp / phone",
        fieldType: "phone",
        placeholder: "Where should we send it?",
        required: true,
      },
      {
        label: "Work email",
        fieldType: "email",
        placeholder: "optional@school.edu",
        required: false,
      },
    ],
  },
];

function fieldLooksLikeContact(label: string, fieldType: string): boolean {
  const l = label.toLowerCase();
  return (
    fieldType === "phone" || fieldType === "email" || /phone|whatsapp|mobile|email|contact/.test(l)
  );
}

function fieldLooksLikeSchool(label: string): boolean {
  return /school|institution|college|trust|academy|campus/.test(label.toLowerCase());
}

function emptyTable(): TableData {
  return {
    caption: "",
    rows: [
      {
        cells: [
          { content: "", isHeader: true },
          { content: "", isHeader: true },
          { content: "", isHeader: true },
        ],
      },
      {
        cells: [
          { content: "", isHeader: false },
          { content: "", isHeader: false },
          { content: "", isHeader: false },
        ],
      },
      {
        cells: [
          { content: "", isHeader: false },
          { content: "", isHeader: false },
          { content: "", isHeader: false },
        ],
      },
    ],
  };
}

function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const next = index + dir;
  if (next < 0 || next >= list.length) return list;
  const copy = [...list];
  const tmp = copy[index]!;
  copy[index] = copy[next]!;
  copy[next] = tmp;
  return copy.map((item, i) =>
    typeof item === "object" && item && "order" in item ? ({ ...item, order: i } as T) : item,
  );
}

type Props = { blogId?: string };

type BriefSeed = {
  briefKeywordId?: string;
  title?: string;
  slug?: string;
  focusKeyword?: string;
  metaTitle?: string;
  metaDescription?: string;
  excerpt?: string;
};

export function BlogEditorView({ blogId, initialBrief }: Props & { initialBrief?: BriefSeed }) {
  const navigate = useNavigate();
  const isNew = !blogId || blogId === "new";
  /** Opaque UUID (or legacy numeric id) from the route. */
  const routeBlogId = !isNew ? String(blogId) : null;

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [indexHelpOpen, setIndexHelpOpen] = useState(false);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [categorySelectOpen, setCategorySelectOpen] = useState(false);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [slugManual, setSlugManual] = useState(Boolean(initialBrief?.slug));

  const [title, setTitle] = useState(initialBrief?.title ?? "");
  const [slug, setSlug] = useState(initialBrief?.slug ?? "");
  const [categoryId, setCategoryId] = useState<string>("");
  const [excerpt, setExcerpt] = useState(initialBrief?.excerpt ?? "");
  const [thumbnail, setThumbnail] = useState("");
  const [thumbnailAlt, setThumbnailAlt] = useState("");
  const [published, setPublished] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [metaTitle, setMetaTitle] = useState(initialBrief?.metaTitle ?? "");
  const [metaDescription, setMetaDescription] = useState(initialBrief?.metaDescription ?? "");
  const [focusKeyword, setFocusKeyword] = useState(initialBrief?.focusKeyword ?? "");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [ogImageUrl, setOgImageUrl] = useState("");
  const [robots, setRobots] = useState(DEFAULT_BLOG_ROBOTS);
  const [blocks, setBlocks] = useState<ContentBlockPayload[]>([emptyBlock(0)]);
  const [faqs, setFaqs] = useState<BlogFAQPayload[]>([]);
  const [leadPopup, setLeadPopup] = useState<LeadPopupPayload>(emptyPopup());
  const [postType, setPostType] = useState<BlogPostType>("standard");
  const [showToc, setShowToc] = useState(true);
  /** "" = default SEO byline (no author entity). */
  const [authorId, setAuthorId] = useState("");
  const [reviewedById, setReviewedById] = useState("");
  const [authors, setAuthors] = useState<BlogAuthorProfile[]>([]);
  const [showLeads, setShowLeads] = useState(false);
  const [leadRows, setLeadRows] = useState<BlogSubmissionRow[]>([]);
  const [ctaRows, setCtaRows] = useState<BlogSubmissionRow[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const pendingLeaveRef = useRef<(() => void) | null>(null);
  const allowLeaveRef = useRef(false);
  const dirtyRef = useRef(false);
  const [numericBlogId, setNumericBlogId] = useState<number | null>(null);
  const [seoRow, setSeoRow] = useState<BlogSeoDashboardRow | null>(null);
  const [rerunningSeo, setRerunningSeo] = useState(false);

  const handleRerunSeo = useCallback(async () => {
    if (!numericBlogId || rerunningSeo) return;
    setRerunningSeo(true);
    try {
      const res = await rerunBlogSeoChecks(numericBlogId);
      const updated = res.data.find((row) => row.blogId === numericBlogId) ?? null;
      if (updated) {
        setSeoRow(updated);
      }
      const checkList = updated ? Object.values(updated.checks ?? {}) : [];
      const f = checkList.filter((c) => c.status === "fail").length;
      const w = checkList.filter((c) => c.status === "warn").length;
      const p = checkList.filter((c) => c.status === "pass").length;
      if (f > 0) {
        toast.warning(`SEO check re-run: ${p} pass · ${w} warn · ${f} fail`);
      } else if (w > 0) {
        toast.message(`SEO check re-run: ${p} pass · ${w} warn`);
      } else {
        toast.success(`SEO check re-run: all ${p} checks passed!`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to re-run SEO check");
    } finally {
      setRerunningSeo(false);
    }
  }, [numericBlogId, rerunningSeo]);

  useEffect(() => {
    void (async () => {
      try {
        const cats = await fetchAdminBlogCategories();
        setCategories(cats);
        const firstActive = cats.find((c) => c.active);
        if (firstActive && !categoryId) setCategoryId(String(firstActive.id));
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : "Failed to load categories");
      }
    })();
    void fetchBlogAuthors()
      .then((list) => {
        setAuthors(list);
        if (isNew) {
          const defaultReviewer = list.find(
            (a) => a.slug === "mohammed-ajmal" || a.name.toLowerCase().includes("ajmal"),
          );
          if (defaultReviewer) {
            setReviewedById((prev) => prev || String(defaultReviewer.id));
          }
        }
      })
      .catch(() => setAuthors([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isNew || !routeBlogId) {
      setSeoRow(null);
      setNumericBlogId(null);
      return;
    }
    void (async () => {
      setLoading(true);
      try {
        const blog = await fetchAdminBlogDetail(routeBlogId);
        setNumericBlogId(blog.id);
        setTitle(blog.title);
        setSlug(blog.slug);
        setSlugManual(true);
        setCategoryId(String(blog.category.id));
        setExcerpt(blog.excerpt || "");
        setThumbnail(blog.thumbnail || "");
        setThumbnailAlt(blog.thumbnailAlt || "");
        setPublished(blog.published);
        setFeatured(blog.featured);
        setMetaTitle(blog.metaTitle || "");
        setMetaDescription(blog.metaDescription || "");
        setFocusKeyword(blog.focusKeyword || "");
        setCanonicalUrl(blog.canonicalUrl || "");
        setOgImageUrl(blog.ogImageUrl || "");
        setRobots(normalizeBlogRobots(blog.robots));
        setBlocks(
          blog.contentBlocks?.length
            ? blog.contentBlocks.map((b, i) => ({ ...b, order: i }))
            : [emptyBlock(0)],
        );
        setFaqs(blog.faqs?.map((f, i) => ({ ...f, order: i })) || []);
        setLeadPopup(blog.leadPopup || emptyPopup());
        setPostType(blog.postType || "standard");
        setShowToc(blog.showToc !== false);
        setAuthorId(blog.authorId ? String(blog.authorId) : "");
        setReviewedById(blog.reviewedById ? String(blog.reviewedById) : "");
        setBaseline(
          JSON.stringify({
            title: blog.title,
            slug: blog.slug,
            categoryId: String(blog.category.id),
            excerpt: blog.excerpt || "",
            thumbnail: blog.thumbnail || "",
            thumbnailAlt: blog.thumbnailAlt || "",
            published: blog.published,
            featured: blog.featured,
            metaTitle: blog.metaTitle || "",
            metaDescription: blog.metaDescription || "",
            focusKeyword: blog.focusKeyword || "",
            canonicalUrl: blog.canonicalUrl || "",
            ogImageUrl: blog.ogImageUrl || "",
            robots: normalizeBlogRobots(blog.robots),
            blocks: blog.contentBlocks?.length
              ? blog.contentBlocks.map((b, i) => ({ ...b, order: i }))
              : [emptyBlock(0)],
            faqs: blog.faqs?.map((f, i) => ({ ...f, order: i })) || [],
            leadPopup: blog.leadPopup || emptyPopup(),
            postType: blog.postType || "standard",
            showToc: blog.showToc !== false,
            authorId: blog.authorId ? String(blog.authorId) : "",
            reviewedById: blog.reviewedById ? String(blog.reviewedById) : "",
          }),
        );
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : "Failed to load blog");
        navigate({ to: "/super-admin/blogs" });
      } finally {
        setLoading(false);
      }
    })();
  }, [isNew, routeBlogId, navigate]);

  useEffect(() => {
    if (!numericBlogId) {
      setSeoRow(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const seo = await fetchBlogSeoDashboard();
        if (cancelled) return;
        setSeoRow(seo.data.find((row) => row.blogId === numericBlogId) ?? null);
      } catch {
        if (!cancelled) setSeoRow(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [numericBlogId]);

  useEffect(() => {
    if (!isNew || loading || baseline !== null) return;
    if (!categoryId) return;
    setBaseline(
      JSON.stringify({
        title: "",
        slug: "",
        categoryId,
        excerpt: "",
        thumbnail: "",
        thumbnailAlt: "",
        published: false,
        featured: false,
        metaTitle: "",
        metaDescription: "",
        focusKeyword: "",
        canonicalUrl: "",
        ogImageUrl: "",
        robots: DEFAULT_BLOG_ROBOTS,
        blocks: [emptyBlock(0)],
        faqs: [],
        leadPopup: emptyPopup(),
        postType: "standard",
        showToc: true,
        authorId: "",
        reviewedById,
      }),
    );
  }, [isNew, loading, categoryId, reviewedById, baseline]);

  const onTitleChange = (value: string) => {
    setTitle(value);
    if (!slugManual) setSlug(slugifyBlogTitle(value));
  };

  const updateBlock = (index: number, patch: Partial<ContentBlockPayload>) => {
    setBlocks((prev) => prev.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  };

  const uploadThumb = async (file: File | null) => {
    if (!file) return;
    try {
      const url = await uploadBlogAsset(file, "thumbnail");
      setThumbnail(url);
      toast.success("Thumbnail uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const uploadBlockImage = async (blockIndex: number, file: File | null) => {
    if (!file) return;
    try {
      const url = await uploadBlogAsset(file, "image");
      setBlocks((prev) =>
        prev.map((b, i) =>
          i === blockIndex ? { ...b, images: [...(b.images || []), { url, alt: "" }] } : b,
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const uploadBlockVideo = async (blockIndex: number, file: File | null) => {
    if (!file) return;
    try {
      const url = await uploadBlogAsset(file, "video");
      setBlocks((prev) =>
        prev.map((b, i) => (i === blockIndex ? { ...b, videos: [...(b.videos || []), url] } : b)),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const uploadPoster = async (file: File | null) => {
    if (!file) return;
    try {
      const url = await uploadBlogAsset(file, "poster");
      setLeadPopup((p) => ({ ...p, poster: url }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const buildPayload = (): BlogAdminPayload => ({
    title: title.trim(),
    slug: slug.trim() || slugifyBlogTitle(title),
    excerpt: excerpt.trim() || null,
    thumbnail: thumbnail || null,
    thumbnailAlt: thumbnailAlt.trim() || null,
    category: Number(categoryId),
    published,
    featured,
    metaTitle: metaTitle.trim() || null,
    metaDescription: metaDescription.trim() || null,
    focusKeyword: focusKeyword.trim() || null,
    canonicalUrl: canonicalUrl.trim() || null,
    ogImageUrl: ogImageUrl.trim() || null,
    robots,
    contentBlocks: blocks.map((b, i) => ({ ...b, order: i })),
    faqs: faqs.map((f, i) => ({ ...f, order: i })),
    leadPopup,
    postType,
    showToc,
    authorId: authorId ? Number(authorId) : null,
    reviewedById: reviewedById ? Number(reviewedById) : null,
  });

  const draftSnapshot = useMemo(
    () =>
      JSON.stringify({
        title,
        slug,
        categoryId,
        excerpt,
        thumbnail,
        thumbnailAlt,
        published,
        featured,
        metaTitle,
        metaDescription,
        focusKeyword,
        canonicalUrl,
        ogImageUrl,
        robots,
        blocks,
        faqs,
        leadPopup,
        postType,
        showToc,
        authorId,
        reviewedById,
      }),
    [
      title,
      slug,
      categoryId,
      excerpt,
      thumbnail,
      thumbnailAlt,
      published,
      featured,
      metaTitle,
      metaDescription,
      focusKeyword,
      canonicalUrl,
      ogImageUrl,
      robots,
      blocks,
      faqs,
      leadPopup,
      postType,
      showToc,
      authorId,
      reviewedById,
    ],
  );

  const dirty = baseline !== null && draftSnapshot !== baseline;
  dirtyRef.current = dirty;
  const wasDirtyRef = useRef(false);
  useEffect(() => {
    if (dirty && !wasDirtyRef.current) {
      allowLeaveRef.current = false;
    }
    wasDirtyRef.current = dirty;
  }, [dirty]);

  const applyDraft = useCallback((draft: BlogDraftSnapshot) => {
    setTitle(draft.title);
    setSlug(draft.slug);
    setSlugManual(true);
    setCategoryId(draft.categoryId);
    setExcerpt(draft.excerpt);
    setThumbnail(draft.thumbnail);
    setThumbnailAlt(draft.thumbnailAlt);
    setPublished(draft.published);
    setFeatured(draft.featured);
    setMetaTitle(draft.metaTitle);
    setMetaDescription(draft.metaDescription);
    setFocusKeyword(draft.focusKeyword);
    setCanonicalUrl(draft.canonicalUrl);
    setOgImageUrl(draft.ogImageUrl);
    setRobots(draft.robots);
    setBlocks(draft.blocks);
    setFaqs(draft.faqs);
    setLeadPopup(draft.leadPopup);
    setPostType(normalizePostType(draft.postType));
    setShowToc(draft.showToc !== false);
    setAuthorId(draft.authorId ?? "");
    setReviewedById(draft.reviewedById ?? "");
  }, []);

  const { canUndo, canRedo, undo, redo } = useBlogDraftHistory(
    draftSnapshot,
    applyDraft,
    !loading && baseline !== null,
  );

  const markClean = useCallback(
    (overrides?: { published?: boolean }) => {
      if (overrides && Object.keys(overrides).length > 0) {
        try {
          const parsed = JSON.parse(draftSnapshot) as Record<string, unknown>;
          setBaseline(JSON.stringify({ ...parsed, ...overrides }));
          return;
        } catch {
          // fall through
        }
      }
      setBaseline(draftSnapshot);
    },
    [draftSnapshot],
  );

  const blocker = useBlocker({
    shouldBlockFn: () => {
      if (allowLeaveRef.current) return false;
      return dirtyRef.current;
    },
    withResolver: true,
    enableBeforeUnload: () => dirtyRef.current && !allowLeaveRef.current,
    disabled: loading || baseline === null,
  });

  useEffect(() => {
    if (blocker.status !== "blocked") return;
    pendingLeaveRef.current = () => blocker.proceed?.();
    setLeaveOpen(true);
  }, [blocker.status, blocker.proceed]);

  const closeLeaveDialog = useCallback(() => {
    setLeaveOpen(false);
    pendingLeaveRef.current = null;
    if (blocker.status === "blocked") {
      blocker.reset?.();
    }
  }, [blocker]);

  const confirmLeave = useCallback(() => {
    pendingLeaveRef.current = null;
    setLeaveOpen(false);
    allowLeaveRef.current = true;
    if (blocker.status === "blocked") {
      blocker.proceed?.();
      return;
    }
  }, [blocker]);

  // Grade as if publishing so fail count is stable (toggle can't hide fails).
  const seoGrade = useMemo(
    () =>
      gradeBlogSeo({
        title,
        slug,
        categoryId,
        excerpt,
        thumbnail,
        thumbnailAlt,
        published: true,
        metaTitle,
        metaDescription,
        focusKeyword,
        canonicalUrl,
        ogImageUrl,
        robots,
        blocks,
        faqs,
        leadCapture: {
          enabled: leadPopup.enabled,
          formTitle: leadPopup.form.title || "",
          formDescription: leadPopup.form.description || "",
          fieldCount: leadPopup.form.fields.length,
          hasContactField: leadPopup.form.fields.some((f) =>
            fieldLooksLikeContact(f.label || "", f.fieldType),
          ),
          hasSchoolField: leadPopup.form.fields.some((f) => fieldLooksLikeSchool(f.label || "")),
        },
      }),
    [
      title,
      slug,
      categoryId,
      excerpt,
      thumbnail,
      thumbnailAlt,
      metaTitle,
      metaDescription,
      focusKeyword,
      canonicalUrl,
      ogImageUrl,
      robots,
      leadPopup,
      blocks,
      faqs,
    ],
  );

  /**
   * DB-only failures from the last 422, keyed on the input that failed so they clear
   * as soon as the editor changes that input.
   */
  const [serverGate, setServerGate] = useState<{
    slugTakenFor: string | null;
    keywordConflict: { keyword: string; title: string; slug: string } | null;
    brokenLinks: string[];
  }>({ slugTakenFor: null, keywordConflict: null, brokenLinks: [] });

  const aeoSummary = useMemo(() => {
    let questionH2s = 0;
    let capsuleReady = 0;
    for (const block of blocks) {
      if (!(block.title || "").trim().endsWith("?")) continue;
      questionH2s++;
      const firstParaMatch = (block.content || "").match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
      const firstParaText = stripHtmlToText(
        firstParaMatch ? firstParaMatch[1] : block.content || "",
      );
      const words = countWords(firstParaText);
      if (words >= 35 && words <= 70) capsuleReady++;
    }
    return { questionH2s, capsuleReady };
  }, [blocks]);

  const publishGate = useMemo(() => {
    const kw = focusKeyword.toLowerCase().replace(/\s+/g, " ").trim();
    return evaluatePublishGate({
      title,
      slug,
      metaTitle,
      metaDescription,
      focusKeyword,
      thumbnail,
      thumbnailAlt,
      blocks,
      leadPopup,
      postType,
      showToc,
      slugTaken: serverGate.slugTakenFor !== null && serverGate.slugTakenFor === slug.trim(),
      keywordConflict:
        serverGate.keywordConflict && serverGate.keywordConflict.keyword === kw
          ? serverGate.keywordConflict
          : null,
      brokenLinks: serverGate.brokenLinks,
    });
  }, [
    title,
    slug,
    metaTitle,
    metaDescription,
    focusKeyword,
    thumbnail,
    thumbnailAlt,
    blocks,
    leadPopup,
    postType,
    showToc,
    serverGate,
  ]);
  const gateFailCount = publishGate.filter((c) => !c.passed).length;
  const canPublish = gateFailCount === 0;
  const serverGateRequest = useRef(0);

  useEffect(() => {
    if (loading) return;
    const requestId = ++serverGateRequest.current;
    const timer = window.setTimeout(() => {
      void evaluateAdminBlogPublishGate(numericBlogId, buildPayload())
        .then((failures) => {
          if (requestId !== serverGateRequest.current) return;
          const byId = new Map(failures.map((failure) => [failure.id, failure]));
          const conflict = byId.get("keyword_cannibalization")?.context as
            | { keyword?: string; title?: string; slug?: string }
            | undefined;
          const broken = byId.get("broken_internal_links")?.context as
            | { paths?: string[] }
            | undefined;
          const kw = focusKeyword.toLowerCase().replace(/\s+/g, " ").trim();
          setServerGate({
            slugTakenFor: byId.has("slug_unique") ? slug.trim() : null,
            keywordConflict:
              conflict?.title && conflict.slug
                ? {
                    keyword: conflict.keyword || kw,
                    title: conflict.title,
                    slug: conflict.slug,
                  }
                : null,
            brokenLinks: broken?.paths ?? [],
          });
        })
        .catch(() => {
          // Older API deploys do not have this check yet. Publish still re-validates.
        });
    }, 450);
    return () => window.clearTimeout(timer);
    // buildPayload reads the latest editor fields listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loading,
    numericBlogId,
    title,
    slug,
    metaTitle,
    metaDescription,
    focusKeyword,
    thumbnail,
    thumbnailAlt,
    blocks,
    leadPopup,
    postType,
    showToc,
  ]);

  useEffect(() => {
    publishBlogAiDraft({
      blogId: numericBlogId,
      publicId: routeBlogId || null,
      title,
      slug,
      excerpt,
      thumbnail,
      thumbnailAlt,
      metaTitle,
      metaDescription,
      focusKeyword,
      canonicalUrl,
      robots,
      postType,
      showToc,
      published,
      faqs,
      leadPopup,
      contentBlocks: blocks,
      gateFailures: publishGate
        .filter((c) => !c.passed)
        .map((c) => ({ id: c.id, label: c.label, message: c.message })),
      seoScore: seoGrade.score,
    });
    return () => publishBlogAiDraft(null);
  }, [
    numericBlogId,
    routeBlogId,
    title,
    slug,
    excerpt,
    thumbnail,
    thumbnailAlt,
    metaTitle,
    metaDescription,
    focusKeyword,
    canonicalUrl,
    robots,
    postType,
    showToc,
    published,
    faqs,
    leadPopup,
    blocks,
    publishGate,
    seoGrade.score,
  ]);

  useEffect(() => {
    const onApply = (event: Event) => {
      const patch = (event as CustomEvent<{ patch: BlogAiPatch }>).detail?.patch;
      if (!patch) return;
      if (typeof patch.title === "string") setTitle(patch.title);
      if (typeof patch.slug === "string") {
        setSlug(patch.slug);
        setSlugManual(true);
      }
      if (typeof patch.excerpt === "string") setExcerpt(patch.excerpt);
      if (typeof patch.metaTitle === "string") setMetaTitle(patch.metaTitle);
      if (typeof patch.metaDescription === "string") setMetaDescription(patch.metaDescription);
      if (typeof patch.focusKeyword === "string") setFocusKeyword(patch.focusKeyword);
      if (typeof patch.thumbnailAlt === "string") setThumbnailAlt(patch.thumbnailAlt);
      if (typeof patch.canonicalUrl === "string") setCanonicalUrl(patch.canonicalUrl);
      if (typeof patch.robots === "string") setRobots(normalizeBlogRobots(patch.robots));
      if (patch.postType === "standard" || patch.postType === "glossary" || patch.postType === "pillar") {
        setPostType(patch.postType);
      }
      if (typeof patch.showToc === "boolean") setShowToc(patch.showToc);
      if (Array.isArray(patch.faqs)) setFaqs(patch.faqs as BlogFAQPayload[]);
      if (patch.leadPopup && typeof patch.leadPopup === "object") {
        setLeadPopup(patch.leadPopup as LeadPopupPayload);
      }
      if (Array.isArray(patch.contentBlocks)) {
        setBlocks(patch.contentBlocks as ContentBlockPayload[]);
      }
    };
    window.addEventListener(BLOG_AI_APPLY_EVENT, onApply);
    return () => window.removeEventListener(BLOG_AI_APPLY_EVENT, onApply);
  }, []);

  /**
   * "draft" always saves (and unpublishes a live post). "publish" requires every gate
   * check to pass; the server re-validates and answers 422 `publish_gate_failed`.
   */
  const save = async (
    mode: "draft" | "publish" = published ? "publish" : "draft",
  ): Promise<boolean> => {
    if (!title.trim()) {
      toast.error("Title is required");
      return false;
    }
    if (!categoryId) {
      toast.error("Select a category");
      return false;
    }
    const willPublish = mode === "publish";
    if (willPublish && !canPublish) {
      toast.error(
        `Fix ${gateFailCount} SEO readiness check${gateFailCount === 1 ? "" : "s"} before publishing — Save draft still works`,
      );
      return false;
    }
    if (willPublish && seoGrade.score < 75) {
      toast.warning(
        `SEO score ${seoGrade.score}/100 — publishing, but rankings/CTR stay weak until warnings improve`,
      );
    }

    setSaving(true);
    try {
      const payload = { ...buildPayload(), published: willPublish };
      if (isNew) {
        const created = await createAdminBlog(payload);
        if (willPublish && !created.published) {
          toast.error("Publish did not stay live. Check the slug and SEO readiness checks.");
          allowLeaveRef.current = true;
          navigate({
            to: "/super-admin/blogs/$blogId",
            params: { blogId: created.publicId || String(created.id) },
            replace: true,
          });
          return false;
        }
        toast.success(
          willPublish ? "Blog published — SEO automation queued" : "Blog draft created",
          {
            action: willPublish
              ? {
                  label: "Share on X (free)",
                  onClick: () => {
                    window.open(
                      feezoXIntentShareUrl(
                        title,
                        blogCanonicalUrl(slug),
                        excerpt || metaDescription,
                      ),
                      "_blank",
                      "noopener,noreferrer",
                    );
                  },
                }
              : undefined,
          },
          );
        setPublished(willPublish);
        markClean({ published: willPublish });
        allowLeaveRef.current = true;
        navigate({
          to: "/super-admin/blogs/$blogId",
          params: { blogId: created.publicId || String(created.id) },
          replace: true,
        });
      } else if (routeBlogId) {
        const saved = await updateAdminBlog(routeBlogId, payload);
        const firstPublish = willPublish && !published;
        if (saved.slug && saved.slug !== slug.trim()) setSlug(saved.slug);
        if (willPublish && !saved.published) {
          toast.error("Publish did not stay live. Check the slug and SEO readiness checks.");
          setPublished(false);
          markClean({ published: false });
          return false;
        }
        toast.success(
          willPublish
            ? published
              ? "Live post updated — SEO checks will run automatically"
              : "Blog published — SEO automation queued"
            : published
              ? "Moved to draft — post is no longer live"
              : "Draft saved",
          firstPublish
            ? {
                action: {
                  label: "Share on X (free)",
                  onClick: () => {
                    window.open(
                      feezoXIntentShareUrl(
                        title,
                        blogCanonicalUrl(slug),
                        excerpt || metaDescription,
                      ),
                      "_blank",
                      "noopener,noreferrer",
                    );
                  },
                },
              }
            : undefined,
        );
        setPublished(saved.published);
        markClean({ published: saved.published });
      }
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === "publish_gate_failed") {
        handlePublishGateRejection(err);
        return false;
      }
      toast.error(err instanceof ApiError ? err.message : "Could not save blog");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePublishGateRejection = (err: ApiError) => {
    const failures = (err.details?.failures as PublishGateFailure[] | undefined) ?? [];
    const savedBlog = err.details?.blog as { id: number; publicId?: string } | undefined;
    const byId = new Map(failures.map((f) => [f.id, f]));
    const conflictCtx = byId.get("keyword_cannibalization")?.context as
      | { keyword: string; title: string; slug: string }
      | undefined;
    const brokenCtx = byId.get("broken_internal_links")?.context as
      | { paths?: string[] }
      | undefined;
    setServerGate({
      slugTakenFor: byId.has("slug_unique") ? slug.trim() : null,
      keywordConflict: conflictCtx ?? null,
      brokenLinks: brokenCtx?.paths ?? [],
    });
    const summary = failures.map((f) => f.label).join(" · ");
    if (savedBlog) {
      // Server saved the edits as a draft.
      toast.warning(err.message, { description: summary });
      setPublished(false);
      markClean({ published: false });
      if (isNew) {
        allowLeaveRef.current = true;
        navigate({
          to: "/super-admin/blogs/$blogId",
          params: { blogId: savedBlog.publicId || String(savedBlog.id) },
          replace: true,
        });
      }
    } else {
      // Live post: nothing saved, live version unchanged.
      toast.error(err.message, { description: summary });
    }
  };

  const saveNewCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) {
      toast.error("Category name is required");
      return;
    }
    setCategoryBusy(true);
    try {
      const cat = await createBlogCategory({
        name,
        description: newCategoryDesc.trim() || undefined,
      });
      setCategories((prev) =>
        [...prev.filter((c) => c.id !== cat.id), cat].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setCategoryId(String(cat.id));
      setAddCategoryOpen(false);
      setNewCategoryName("");
      setNewCategoryDesc("");
      toast.success("Category created");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not create category");
    } finally {
      setCategoryBusy(false);
    }
  };

  const loadSubmissions = async () => {
    if (!routeBlogId) return;
    setLeadsLoading(true);
    try {
      const [leads, ctas] = await Promise.all([
        fetchBlogLeadSubmissions(routeBlogId),
        fetchBlogCtaSubmissions(routeBlogId),
      ]);
      setLeadRows(leads.results || []);
      setCtaRows(ctas.results || []);
      setShowLeads(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not load submissions");
    } finally {
      setLeadsLoading(false);
    }
  };

  const metaTitleField = normalizeBlogTitleWhitespace(metaTitle || title);
  const metaTitleLen = metaTitleField.length;
  const metaTitleBudget = blogMetaTitleBudget(BLOG_SERP_TITLE_MAX);
  const serpTitleLen = formatBlogSerpTitle(
    metaTitleField || "Untitled",
    BLOG_SERP_TITLE_MAX,
  ).length;
  const metaDescLen = (metaDescription || excerpt).length;
  const previewTitle = seoGrade.previewTitle;
  const titleLen = title.length;
  const slugLen = slug.length;
  const excerptLen = excerpt.length;
  const thumbAltLen = thumbnailAlt.length;
  const keywordWords = countWords(focusKeyword);
  const keywordIdx = focusKeyword.trim()
    ? title.toLowerCase().indexOf(focusKeyword.trim().toLowerCase())
    : -1;
  const completeFaqCount = faqs.filter((f) => f.question.trim() && f.answer.trim()).length;
  const indexInfo = editorIndexLabel(published, seoRow);
  const livePostUrl = slug.trim()
    ? `${blogCanonicalUrl(slug)}${published ? "" : "?preview=1"}`
    : "";

  if (loading) {
    return <BlogEditorSkeleton />;
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col pb-28 xl:h-[calc(100dvh-7.25rem)] xl:min-h-0 xl:pb-0">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => navigate({ to: "/super-admin/blogs" })}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Blogs
          </Button>
          <h1 className="text-xl font-semibold text-black sm:text-2xl">
            {isNew ? "Create Blog" : "Edit Blog"}
            {dirty ? (
              <span className="ml-2 text-[12px] font-medium text-amber-700">· Unsaved changes</span>
            ) : null}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {slug.trim() ? (
            <>
              <Button type="button" variant="outline" className="rounded-full" asChild>
                <a href={`${blogPath(slug)}?preview=1`} target="_blank" rel="noreferrer">
                  Preview
                </a>
              </Button>
              {published ? (
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full text-emerald-800"
                  asChild
                >
                  <a href={blogPath(slug)} target="_blank" rel="noreferrer">
                    Live
                  </a>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  disabled
                  title="Publish to open the live URL"
                >
                  Live
                </Button>
              )}
              {published ? (
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  title="Free: opens X compose with title + link (no API credits)"
                  onClick={() => {
                    const shareUrl = feezoXIntentShareUrl(
                      title,
                      blogCanonicalUrl(slug),
                      excerpt || metaDescription,
                    );
                    window.open(shareUrl, "_blank", "noopener,noreferrer");
                  }}
                >
                  Share on X (free)
                </Button>
              ) : null}
            </>
          ) : null}
          {!isNew && (
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => void loadSubmissions()}
              disabled={leadsLoading}
            >
              {leadsLoading ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Inbox className="mr-1.5 h-4 w-4" />
              )}
              Submissions
            </Button>
          )}
        </div>
      </div>

      {!isNew ? (
        <TooltipProvider delayDuration={150}>
          <div className="mt-3 rounded-2xl border border-[#E8E8E8] bg-white/80 px-3.5 py-2.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-black/40">
                  <span>Google indexing</span>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setIndexHelpOpen((v) => !v)}
                        aria-label="Explain Google indexing status"
                        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-black/40 transition hover:bg-black/5 hover:text-black/75"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      className="max-w-[280px] rounded-lg bg-zinc-900 px-3 py-2 text-[11px] leading-relaxed text-white shadow-lg"
                    >
                      <p className="font-semibold text-white">Why is it Not indexed?</p>
                      <p className="mt-1 text-white/85">
                        Google has not crawled or added this URL to its search index yet. This is
                        normal for newly published posts until Google discovers it via sitemap,
                        internal links, or manual URL Inspection.
                      </p>
                      <p className="mt-1.5 text-[10px] text-emerald-300">
                        Click for step-by-step fix
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div className={cn("text-sm font-semibold", indexInfo.tone)}>
                  {indexInfo.label}
                  {indexInfo.detail ? (
                    <span className="ml-1.5 text-[12px] font-medium text-black/45">
                      · {indexInfo.detail}
                    </span>
                  ) : null}
                </div>
                {seoRow?.checks?.sitemap ? (
                  <div className="mt-0.5 text-[11px] text-black/40">
                    Sitemap check: {String(seoRow.checks.sitemap.status)}
                    {seoRow.checks.sitemap.message ? ` — ${seoRow.checks.sitemap.message}` : ""}
                  </div>
                ) : null}
                {indexInfo.label.toLowerCase().includes("not indexed") ? (
                  <button
                    type="button"
                    onClick={() => setIndexHelpOpen((v) => !v)}
                    className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#0F766E] hover:underline"
                  >
                    {indexHelpOpen ? "Hide indexing steps" : "Why not indexed & how to fix"}
                    <ChevronDown
                      className={cn("h-3 w-3 transition-transform", indexHelpOpen && "rotate-180")}
                    />
                  </button>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => void copyText("Sitemap URL", BLOG_SITEMAP_URL)}
                  title={BLOG_SITEMAP_URL}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  Copy sitemap URL
                </Button>
                {livePostUrl ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    onClick={() => void copyText("Post URL", livePostUrl)}
                    title={livePostUrl}
                  >
                    <Link2 className="mr-1.5 h-3.5 w-3.5" />
                    Copy post URL
                  </Button>
                ) : null}
              </div>
            </div>
            {indexHelpOpen ? (
              <div className="mt-2.5 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2.5 text-[11.5px] leading-relaxed text-black/75">
                <p className="font-semibold text-black/85">
                  Why &ldquo;Not indexed · URL is unknown to Google&rdquo; appears:
                </p>
                <p className="mt-0.5 text-black/65">
                  Google has not crawled this URL yet (common for newly published posts, drafts, or
                  pages with no internal links pointing to them).
                </p>
                <p className="mt-2 font-semibold text-black/85">How to get it indexed fast:</p>
                <ol className="mt-1 list-decimal space-y-1 pl-4 text-black/70">
                  <li>
                    Ensure the post is <strong>Published</strong> (Live) and Robots is set to{" "}
                    <code className="rounded bg-black/[0.05] px-1 text-[10.5px]">index, follow</code>.
                  </li>
                  <li>
                    Click <strong>Copy post URL</strong> above → open{" "}
                    <strong>Google Search Console → URL Inspection</strong> → paste the URL → click{" "}
                    <strong>Request Indexing</strong>.
                  </li>
                  <li>
                    Link to this post from 2+ already-indexed Feezo blogs or pillar pages so Google
                    discovers it naturally.
                  </li>
                  <li>
                    Wait 24–72 hours, then click <strong>Sync all</strong> in{" "}
                    <strong>SEO Growth</strong> to refresh the status.
                  </li>
                </ol>
                <div className="mt-2">
                  <BlogAiAskButton
                    prompt="What is the live Google index status of this post, and what should I do next?"
                    label="Ask Blog AI about indexing"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </TooltipProvider>
      ) : null}

      <div className="mt-6 grid min-h-0 flex-1 items-stretch gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:overflow-hidden">
        <div className="min-w-0 space-y-6 overflow-x-clip pb-4 xl:min-h-0 xl:overflow-y-auto xl:overscroll-contain xl:pb-28 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <div className="rounded-[1.5rem] border border-[#E8E8E8] bg-white/70 px-4 py-3.5 text-[13px] text-black/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-black/35">
              Before you publish
            </p>
            <ul className="mt-2 space-y-1.5 leading-relaxed">
              <li className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#0F766E]" />
                Drafts always save. Publish unlocks only when every SEO readiness check passes (one
                H1, meta lengths, keyword placement, 600+ words, alt text, links, lead form).
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#0F766E]" />
                One focus keyword; related queries belong in H2s and FAQs.
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#0F766E]" />
                After publish, automation verifies HTTP, sitemap, IndexNow, and GSC.
              </li>
            </ul>
          </div>

          <section
            id="blog-details"
            className="scroll-mt-4 space-y-4 rounded-[1.75rem] border border-[#E8E8E8] bg-white p-5 shadow-[0_18px_40px_-32px_rgba(15,23,42,0.35)] transition-shadow"
          >
            <h2 className="text-[17px] font-semibold tracking-tight text-black">Blog Details</h2>
            <div className="space-y-1.5">
              <LabelWithCount
                count={
                  <FieldCount
                    value={titleLen}
                    target={60}
                    warnOver={titleLen > 70}
                    warnUnder={Boolean(focusKeyword.trim()) && (keywordIdx < 0 || keywordIdx > 40)}
                  />
                }
              >
                Title
              </LabelWithCount>
              <Input value={title} onChange={(e) => onTitleChange(e.target.value)} />
              {focusKeyword.trim() ? (
                <p className="text-[11px] text-black/45">
                  Keyword position:{" "}
                  {keywordIdx < 0
                    ? "not in title"
                    : keywordIdx <= 40
                      ? `char ${keywordIdx + 1} (near front ✓)`
                      : `char ${keywordIdx + 1} (move earlier · aim ≤40)`}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <LabelWithCount
                count={<FieldCount value={slugLen} target={75} warnOver={slugLen > 75} />}
              >
                Slug
              </LabelWithCount>
              <Input
                value={slug}
                onChange={(e) => {
                  setSlugManual(true);
                  setSlug(slugifyBlogTitle(e.target.value));
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={categoryId}
                open={categorySelectOpen}
                onOpenChange={setCategorySelectOpen}
                onValueChange={setCategoryId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories
                    .filter((c) => c.active || String(c.id) === categoryId)
                    .map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                        {!c.active ? " (deactivated)" : ""}
                      </SelectItem>
                    ))}
                  <div className="sticky bottom-0 mt-1 border-t border-[#E5E5E5] bg-popover p-1">
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-medium text-[#0F766E] hover:bg-[#0F766E]/8"
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setCategorySelectOpen(false);
                        setNewCategoryName("");
                        setNewCategoryDesc("");
                        setAddCategoryOpen(true);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Category
                    </button>
                  </div>
                </SelectContent>
              </Select>
              {categories.some((c) => String(c.id) === categoryId && !c.active) ? (
                <p className="text-xs text-amber-700">
                  This category is deactivated. Existing posts keep it; pick an active category to
                  change it.
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-6">
                <div className="flex items-center gap-2 text-sm">
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold",
                      published
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-black/[0.05] text-black/60",
                    )}
                  >
                    {published ? "Live" : "Draft"}
                  </span>
                  <span className="text-[12px] text-black/50">
                    {published
                      ? "Visible to readers · use Update or Move to draft below"
                      : canPublish
                        ? "All checks pass · Publish is unlocked"
                        : `Publish locked · ${gateFailCount} check${gateFailCount === 1 ? "" : "s"} failing`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Switch checked={featured} onCheckedChange={setFeatured} id="featured" />
                  <Label htmlFor="featured" className="font-normal">
                    Featured — highlight in featured sections
                  </Label>
                </div>
                <div className="flex items-center gap-3">
                  <Switch checked={showToc} onCheckedChange={setShowToc} id="show-toc" />
                  <Label htmlFor="show-toc" className="font-normal">
                    Table of contents — required for {BLOG_GATE.tocMinWords}+ words or{" "}
                    {BLOG_GATE.tocMinH2}+ H2s
                  </Label>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Post type</Label>
                  <Select value={postType} onValueChange={(v) => setPostType(normalizePostType(v))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="standard">
                        Standard · {BLOG_GATE.minWordsByType.standard}+ words
                      </SelectItem>
                      <SelectItem value="glossary">
                        Glossary · {BLOG_GATE.minWordsByType.glossary}+ words
                      </SelectItem>
                      <SelectItem value="pillar">
                        Pillar guide · {BLOG_GATE.minWordsByType.pillar}+ words
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Author</Label>
                  <Select
                    value={authorId || "none"}
                    onValueChange={(v) => setAuthorId(v === "none" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Default SEO byline</SelectItem>
                      {authors.map((a) => (
                        <SelectItem key={a.id} value={String(a.id)}>
                          {a.name}
                          {a.role ? ` · ${a.role}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Reviewed by</Label>
                  <Select
                    value={reviewedById || "none"}
                    onValueChange={(v) => setReviewedById(v === "none" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No reviewer</SelectItem>
                      {authors
                        .filter((a) => String(a.id) !== authorId)
                        .map((a) => (
                          <SelectItem key={a.id} value={String(a.id)}>
                            {a.name}
                            {a.credentials ? ` · ${a.credentials}` : ""}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {authors.length === 0 ? (
                <p className="text-[11px] text-black/45">
                  Add author profiles under Blogs → Authors to show a linked byline and reviewer.
                </p>
              ) : null}
              <BlogPublishChecklist
                checks={publishGate}
                aeoSummary={aeoSummary}
                className="xl:hidden"
              />
            </div>
            <div className="space-y-1.5">
              <LabelWithCount
                count={
                  <FieldCount
                    value={excerptLen}
                    target={160}
                    warnUnder={excerptLen > 0 && excerptLen < 120}
                    warnOver={excerptLen > 180}
                  />
                }
              >
                Excerpt
              </LabelWithCount>
              <Textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                rows={3}
                placeholder="Short summary for cards and meta description fallback"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Thumbnail</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => void uploadThumb(e.target.files?.[0] || null)}
              />
              {thumbnail ? (
                <img
                  src={resolveMediaUrl(thumbnail)}
                  alt={thumbnailAlt || title}
                  className="mt-2 max-h-40 rounded-xl border border-[#E5E5E5] object-cover"
                />
              ) : null}
              <LabelWithCount count={<FieldCount value={thumbAltLen} />}>
                Thumbnail alt text
              </LabelWithCount>
              <Input
                className="mt-1"
                value={thumbnailAlt}
                onChange={(e) => setThumbnailAlt(e.target.value)}
                placeholder="Describe the image (include focus keyword once)"
              />
            </div>
          </section>

          <section
            id="blog-seo"
            className="scroll-mt-4 space-y-4 rounded-3xl border border-[#E5E5E5] bg-white p-5 transition-shadow"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-black">SEO</h2>
                <p className="text-sm text-black/50">
                  Expert on-page grader + snippet controls. Anyone can follow the checklist;
                  automation handles post-publish monitoring.
                </p>
              </div>
              <div
                className={cn(
                  "rounded-full px-3 py-1 text-[12px] font-semibold xl:hidden",
                  seoGrade.tone === "excellent" && "bg-emerald-50 text-emerald-800",
                  seoGrade.tone === "good" && "bg-teal-50 text-teal-800",
                  seoGrade.tone === "needs_work" && "bg-amber-50 text-amber-900",
                  seoGrade.tone === "critical" && "bg-red-50 text-red-800",
                )}
              >
                Score {seoGrade.score}/100
              </div>
            </div>

            <div className="xl:hidden">
              <BlogOnPageSeoPanel grade={seoGrade} published={published} variant="sidebar" />
            </div>

            <div className="rounded-xl border border-[#E5E5E5] bg-[#F8FAFC] p-3 text-sm">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-black/40">
                Search preview
              </p>
              <div className="text-[#1a0dab]">{previewTitle}</div>
              <div className="break-all text-[#006621]">
                https://www.feezo.app/blog/{slug || "your-slug"}
              </div>
              <div className="text-black/60">
                {(metaDescription || excerpt || "Meta description preview…").slice(0, 160)}
              </div>
            </div>

            <div className="space-y-1.5">
              <LabelWithCount
                count={
                  <FieldCount
                    value={keywordWords}
                    unit="words"
                    warnUnder={keywordWords === 0}
                    warnOver={keywordWords > 6}
                  />
                }
              >
                Focus keyword
              </LabelWithCount>
              <Input
                value={focusKeyword}
                onChange={(e) => setFocusKeyword(e.target.value)}
                placeholder="e.g. fee reminder sms to parents"
              />
              <p className="text-[12px] text-black/45">
                One primary phrase from GSC (impressions, low clicks). Related phrases belong in H2s
                and FAQs.
              </p>
            </div>
            <div className="space-y-1.5">
              <LabelWithCount
                count={
                  <span className="inline-flex items-baseline gap-1">
                    <FieldCount
                      value={metaTitleLen}
                      target={metaTitleBudget}
                      warnOver={
                        metaTitleLen > metaTitleBudget || serpTitleLen > BLOG_SERP_TITLE_MAX
                      }
                      warnUnder={metaTitleLen > 0 && metaTitleLen < 30}
                    />
                    {serpTitleLen > BLOG_SERP_TITLE_MAX || metaTitleLen > metaTitleBudget ? (
                      <span className="text-[11px] text-amber-700">
                        · SERP {serpTitleLen}/{BLOG_SERP_TITLE_MAX}
                      </span>
                    ) : (
                      <span className="text-[11px] text-black/40">
                        · SERP {serpTitleLen}/{BLOG_SERP_TITLE_MAX}
                      </span>
                    )}
                  </span>
                }
              >
                Meta title
              </LabelWithCount>
              <Input
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                placeholder="Parents expect from a school fee system"
                maxLength={70}
              />
              <p className="text-[12px] text-black/45">
                Aim ≤{metaTitleBudget} chars. Live title adds “| Feezo” only when it still fits{" "}
                {BLOG_SERP_TITLE_MAX}.
              </p>
            </div>
            <div className="space-y-1.5">
              <LabelWithCount
                count={
                  <span className="inline-flex items-baseline gap-1">
                    <FieldCount
                      value={metaDescLen}
                      target={160}
                      warnOver={metaDescLen > 160}
                      warnUnder={metaDescLen > 0 && metaDescLen < 120}
                    />
                    {metaDescLen > 0 && metaDescLen < 120 ? (
                      <span className="text-[11px] text-amber-700">· aim 140–160</span>
                    ) : null}
                    {metaDescLen > 160 ? (
                      <span className="text-[11px] text-amber-700">· truncates</span>
                    ) : null}
                  </span>
                }
              >
                Meta description
              </LabelWithCount>
              <Textarea
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
                rows={3}
                maxLength={180}
                placeholder="Send clear fee reminder messages to parents by SMS/WhatsApp. Copy templates and track dues in one place with Feezo."
              />
            </div>
            <div className="space-y-1.5">
              <Label>Canonical URL (optional)</Label>
              <Input
                value={canonicalUrl}
                onChange={(e) => setCanonicalUrl(e.target.value)}
                placeholder="Leave blank unless reprinted elsewhere"
              />
            </div>
            <div className="space-y-1.5">
              <Label>OG image URL (optional)</Label>
              <Input
                value={ogImageUrl}
                onChange={(e) => setOgImageUrl(e.target.value)}
                placeholder="Defaults to thumbnail (ideal 1200×630)"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Robots</Label>
              <Select value={robots} onValueChange={setRobots}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={DEFAULT_BLOG_ROBOTS}>
                    index, follow (large image previews)
                  </SelectItem>
                  <SelectItem value="noindex, follow">noindex, follow</SelectItem>
                  <SelectItem value="noindex, nofollow">noindex, nofollow</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </section>

          <section id="blog-content" className="scroll-mt-4 space-y-4 transition-shadow">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-black">Content Blocks</h2>
                <p className="mt-0.5 text-[12px] tabular-nums text-black/45">
                  {blocks.length} block{blocks.length === 1 ? "" : "s"} ·{" "}
                  <span
                    className={cn(seoGrade.wordCount < 600 ? "text-amber-700" : "text-[#0F766E]")}
                  >
                    {seoGrade.wordCount}/600 words
                  </span>
                  {" · "}
                  {seoGrade.h2Count} H2s · {seoGrade.internalLinkCount} internal link
                  {seoGrade.internalLinkCount === 1 ? "" : "s"}
                  {" · "}
                  <span
                    className={cn(seoGrade.fleschScore < 60 ? "text-amber-700" : "text-[#0F766E]")}
                  >
                    Flesch {seoGrade.fleschScore}
                  </span>
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => setBlocks((prev) => [...prev, emptyBlock(prev.length)])}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add Block
              </Button>
            </div>
            {blocks.map((block, bi) => (
              <div
                key={bi}
                className="min-w-0 space-y-3 overflow-hidden rounded-3xl border border-[#E5E5E5] bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-black/55">Block {bi + 1}</div>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={bi === 0}
                      onClick={() => setBlocks((prev) => moveItem(prev, bi, -1))}
                    >
                      <MoveUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={bi === blocks.length - 1}
                      onClick={() => setBlocks((prev) => moveItem(prev, bi, 1))}
                    >
                      <MoveDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-500"
                      disabled={blocks.length <= 1}
                      onClick={() =>
                        setBlocks((prev) =>
                          prev.filter((_, i) => i !== bi).map((b, i) => ({ ...b, order: i })),
                        )
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <LabelWithCount count={<FieldCount value={(block.title || "").length} />}>
                    Title
                  </LabelWithCount>
                  <Input
                    value={block.title || ""}
                    onChange={(e) => updateBlock(bi, { title: e.target.value })}
                    placeholder="Optional block heading"
                  />
                  {(block.title || "").trim().endsWith("?") ? (
                    <p className="rounded-lg border border-sky-200/80 bg-sky-50/70 px-2.5 py-1.5 text-[11.5px] leading-snug text-sky-950">
                      <strong>AEO Answer Capsule tip:</strong> Open the first paragraph below with a
                      self-contained 40–60 word direct answer so Google AI Overviews, ChatGPT and
                      Perplexity can cite it verbatim.
                    </p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <LabelWithCount
                    count={
                      <FieldCount
                        value={countWords(stripHtmlToText(block.content || ""))}
                        unit="words"
                      />
                    }
                  >
                    Content
                  </LabelWithCount>
                  <RichTextEditor
                    value={block.content || ""}
                    onChange={(html) => updateBlock(bi, { content: html })}
                  />
                </div>
                <div className="space-y-1.5">
                  <LabelWithCount
                    count={<FieldCount value={(block.highlightedText || "").length} />}
                  >
                    Highlighted text (optional)
                  </LabelWithCount>
                  <Input
                    value={block.highlightedText || ""}
                    onChange={(e) => updateBlock(bi, { highlightedText: e.target.value })}
                  />
                </div>

                <div className="min-w-0 max-w-full space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Table</Label>
                    {!block.table ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        onClick={() => updateBlock(bi, { table: emptyTable() })}
                      >
                        + Add table
                      </Button>
                    ) : null}
                  </div>
                  {block.table ? (
                    <BlogTableEditor
                      value={block.table}
                      onChange={(table) => updateBlock(bi, { table })}
                      onRemove={() => updateBlock(bi, { table: null })}
                    />
                  ) : (
                    <p className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] px-3 py-4 text-sm text-black/40">
                      No table yet. Add one for fee plans, comparisons, or feature grids.
                    </p>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <LabelWithCount
                      count={
                        <span className="text-[11px] font-medium tabular-nums text-black/40">
                          {(block.images || []).length} image
                          {(block.images || []).length === 1 ? "" : "s"}
                        </span>
                      }
                    >
                      Images
                    </LabelWithCount>
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void uploadBlockImage(bi, e.target.files?.[0] || null)}
                    />
                    <div className="space-y-2">
                      {(block.images || []).map((img, ii) => (
                        <div key={ii} className="rounded-lg border border-[#E5E5E5] p-2">
                          <img
                            src={resolveMediaUrl(img.url)}
                            alt={img.alt || ""}
                            className="mb-2 max-h-28 rounded object-cover"
                          />
                          <Input
                            value={img.alt || ""}
                            onChange={(e) => {
                              const images = (block.images || []).map((im, idx) =>
                                idx === ii ? { ...im, alt: e.target.value } : im,
                              );
                              updateBlock(bi, { images });
                            }}
                            placeholder="Alt text"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="mt-1 text-red-500"
                            onClick={() =>
                              updateBlock(bi, {
                                images: (block.images || []).filter((_, idx) => idx !== ii),
                              })
                            }
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <LabelWithCount
                      count={
                        <span className="text-[11px] font-medium tabular-nums text-black/40">
                          {(block.videos || []).length} video
                          {(block.videos || []).length === 1 ? "" : "s"}
                        </span>
                      }
                    >
                      Videos
                    </LabelWithCount>
                    <Input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      onChange={(e) => void uploadBlockVideo(bi, e.target.files?.[0] || null)}
                    />
                    {(block.videos || []).map((url, vi) => (
                      <div key={vi} className="flex items-center gap-2 text-xs text-black/55">
                        <span className="truncate">{url}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-red-500"
                          onClick={() =>
                            updateBlock(bi, {
                              videos: (block.videos || []).filter((_, idx) => idx !== vi),
                            })
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#F0F0F0] pt-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-black">Call-to-action buttons</div>
                      <p className="text-xs text-black/45">
                        Add link buttons or inline forms to this block.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const ctas = [...(block.ctas || []), emptyCta((block.ctas || []).length)];
                        updateBlock(bi, { ctas });
                      }}
                    >
                      + Add CTA
                    </Button>
                  </div>
                  {(block.ctas || []).map((cta, ci) => (
                    <div key={ci} className="space-y-2 rounded-xl border border-[#E5E5E5] p-3">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-semibold text-black/45">CTA {ci + 1}</div>
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={ci === 0}
                            onClick={() =>
                              updateBlock(bi, {
                                ctas: moveItem(block.ctas || [], ci, -1),
                              })
                            }
                          >
                            <MoveUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={ci === (block.ctas || []).length - 1}
                            onClick={() =>
                              updateBlock(bi, {
                                ctas: moveItem(block.ctas || [], ci, 1),
                              })
                            }
                          >
                            <MoveDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-red-500"
                            onClick={() =>
                              updateBlock(bi, {
                                ctas: (block.ctas || [])
                                  .filter((_, idx) => idx !== ci)
                                  .map((c, i) => ({ ...c, order: i })),
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label>Type</Label>
                          <Select
                            value={cta.ctaType}
                            onValueChange={(v) => {
                              const ctas = (block.ctas || []).map((c, idx) =>
                                idx === ci
                                  ? {
                                      ...c,
                                      ctaType: v as "link" | "form",
                                      fields:
                                        v === "form"
                                          ? c.fields?.length
                                            ? c.fields
                                            : [emptyField(0)]
                                          : [],
                                    }
                                  : c,
                              );
                              updateBlock(bi, { ctas });
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="link">Internal link</SelectItem>
                              <SelectItem value="form">Inline form</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label>Button text</Label>
                          <Input
                            value={cta.buttonText}
                            onChange={(e) => {
                              const ctas = (block.ctas || []).map((c, idx) =>
                                idx === ci ? { ...c, buttonText: e.target.value } : c,
                              );
                              updateBlock(bi, { ctas });
                            }}
                          />
                        </div>
                      </div>
                      {cta.ctaType === "link" ? (
                        <div className="space-y-1">
                          <Label>URL</Label>
                          <Input
                            value={cta.url || ""}
                            onChange={(e) => {
                              const ctas = (block.ctas || []).map((c, idx) =>
                                idx === ci ? { ...c, url: e.target.value } : c,
                              );
                              updateBlock(bi, { ctas });
                            }}
                          />
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {(cta.fields || []).map((field, fi) => (
                            <div
                              key={fi}
                              className="grid gap-2 rounded-lg bg-[#F8FAFC] p-2 sm:grid-cols-3"
                            >
                              <Input
                                value={field.label}
                                onChange={(e) => {
                                  const ctas = (block.ctas || []).map((c, idx) => {
                                    if (idx !== ci) return c;
                                    const fields = (c.fields || []).map((f, fIdx) =>
                                      fIdx === fi ? { ...f, label: e.target.value } : f,
                                    );
                                    return { ...c, fields };
                                  });
                                  updateBlock(bi, { ctas });
                                }}
                                placeholder="Label"
                              />
                              <Select
                                value={field.fieldType}
                                onValueChange={(v) => {
                                  const ctas = (block.ctas || []).map((c, idx) => {
                                    if (idx !== ci) return c;
                                    const fields = (c.fields || []).map((f, fIdx) =>
                                      fIdx === fi
                                        ? { ...f, fieldType: v as FormFieldPayload["fieldType"] }
                                        : f,
                                    );
                                    return { ...c, fields };
                                  });
                                  updateBlock(bi, { ctas });
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {["text", "email", "phone", "number", "textarea"].map((t) => (
                                    <SelectItem key={t} value={t}>
                                      {t}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <label className="flex items-center gap-2 text-xs">
                                <Switch
                                  checked={field.required}
                                  onCheckedChange={(checked) => {
                                    const ctas = (block.ctas || []).map((c, idx) => {
                                      if (idx !== ci) return c;
                                      const fields = (c.fields || []).map((f, fIdx) =>
                                        fIdx === fi ? { ...f, required: checked } : f,
                                      );
                                      return { ...c, fields };
                                    });
                                    updateBlock(bi, { ctas });
                                  }}
                                />
                                Required
                              </label>
                            </div>
                          ))}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const ctas = (block.ctas || []).map((c, idx) =>
                                idx === ci
                                  ? {
                                      ...c,
                                      fields: [
                                        ...(c.fields || []),
                                        emptyField((c.fields || []).length),
                                      ],
                                    }
                                  : c,
                              );
                              updateBlock(bi, { ctas });
                            }}
                          >
                            + Add field
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section
            id="blog-lead-capture"
            className="scroll-mt-4 space-y-4 rounded-3xl border border-[#E5E5E5] bg-white p-5 transition-shadow"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-black">Team lead capture</h2>
                <p className="mt-0.5 max-w-xl text-sm text-black/50">
                  Turn ranking traffic into sales-qualified school leads — school name + WhatsApp
                  beats email-only vanity forms.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={leadPopup.enabled}
                  onCheckedChange={(checked) => setLeadPopup((p) => ({ ...p, enabled: checked }))}
                  id="popup-enabled"
                />
                <Label htmlFor="popup-enabled" className="font-normal">
                  Show lead popup on this post
                </Label>
              </div>
            </div>
            {leadPopup.enabled ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#E8EEF2] bg-[#F7FAFB] p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
                    Expert presets
                  </p>
                  <p className="mt-1 text-[12px] text-black/55">
                    Apply a proven offer, then tweak copy. Delay 8–18s so readers engage before the
                    ask.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {TEAM_LEAD_PRESETS.map((preset) => (
                      <Button
                        key={preset.id}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full border-[#D5DEE4] bg-white text-[12px]"
                        onClick={() => {
                          setLeadPopup((p) => ({
                            ...p,
                            enabled: true,
                            showOnLoad: true,
                            delaySeconds: preset.delaySeconds,
                            form: {
                              ...p.form,
                              title: preset.title,
                              description: preset.description,
                              submitButtonText: preset.submitButtonText,
                              successMessage: preset.successMessage,
                              fields: preset.fields.map((field, order) => ({
                                label: field.label,
                                fieldType: field.fieldType,
                                placeholder: field.placeholder,
                                required: field.required,
                                order,
                                options:
                                  field.fieldType === "select"
                                    ? ["Under 300", "300–800", "800–1500", "1500+"]
                                    : null,
                              })),
                            },
                          }));
                          toast.success(`Applied “${preset.label}” lead form`);
                        }}
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Poster image (optional)</Label>
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void uploadPoster(e.target.files?.[0] || null)}
                  />
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={leadPopup.showOnLoad}
                    onCheckedChange={(checked) =>
                      setLeadPopup((p) => ({ ...p, showOnLoad: checked }))
                    }
                    id="show-on-load"
                  />
                  <Label htmlFor="show-on-load" className="font-normal">
                    Show automatically when reader opens the blog
                  </Label>
                </div>
                <div className="space-y-1.5">
                  <Label>Delay (seconds)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={120}
                    value={leadPopup.delaySeconds}
                    onChange={(e) =>
                      setLeadPopup((p) => ({
                        ...p,
                        delaySeconds: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                  />
                  <p className="text-[11px] text-black/40">
                    0 feels pushy on long guides — 10–15s usually converts better.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Offer title</Label>
                  <Input
                    value={leadPopup.form.title}
                    onChange={(e) =>
                      setLeadPopup((p) => ({
                        ...p,
                        form: { ...p.form, title: e.target.value },
                      }))
                    }
                    placeholder="e.g. Book a Feezo demo for your school team"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Offer description</Label>
                  <Textarea
                    value={leadPopup.form.description || ""}
                    onChange={(e) =>
                      setLeadPopup((p) => ({
                        ...p,
                        form: { ...p.form, description: e.target.value },
                      }))
                    }
                    rows={2}
                    placeholder="What the school team gets, and how fast you’ll follow up."
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Submit button text</Label>
                    <Input
                      value={leadPopup.form.submitButtonText}
                      onChange={(e) =>
                        setLeadPopup((p) => ({
                          ...p,
                          form: { ...p.form, submitButtonText: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Success message</Label>
                    <Input
                      value={leadPopup.form.successMessage}
                      onChange={(e) =>
                        setLeadPopup((p) => ({
                          ...p,
                          form: { ...p.form, successMessage: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Form fields</Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setLeadPopup((p) => ({
                          ...p,
                          form: {
                            ...p.form,
                            fields: [...p.form.fields, emptyField(p.form.fields.length)],
                          },
                        }))
                      }
                    >
                      + Add field
                    </Button>
                  </div>
                  {leadPopup.form.fields.map((field, fi) => (
                    <div key={fi} className="space-y-2 rounded-xl border border-[#E5E5E5] p-3">
                      <div className="flex justify-between">
                        <div className="text-xs font-semibold text-black/45">Field {fi + 1}</div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-500"
                          disabled={leadPopup.form.fields.length <= 1}
                          onClick={() =>
                            setLeadPopup((p) => ({
                              ...p,
                              form: {
                                ...p.form,
                                fields: p.form.fields
                                  .filter((_, i) => i !== fi)
                                  .map((f, i) => ({ ...f, order: i })),
                              },
                            }))
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <Input
                        value={field.label}
                        onChange={(e) =>
                          setLeadPopup((p) => ({
                            ...p,
                            form: {
                              ...p.form,
                              fields: p.form.fields.map((f, i) =>
                                i === fi ? { ...f, label: e.target.value } : f,
                              ),
                            },
                          }))
                        }
                        placeholder="Label"
                      />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Select
                          value={field.fieldType}
                          onValueChange={(v) =>
                            setLeadPopup((p) => ({
                              ...p,
                              form: {
                                ...p.form,
                                fields: p.form.fields.map((f, i) =>
                                  i === fi
                                    ? { ...f, fieldType: v as FormFieldPayload["fieldType"] }
                                    : f,
                                ),
                              },
                            }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {["text", "email", "phone", "number", "textarea"].map((t) => (
                              <SelectItem key={t} value={t}>
                                {t}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          value={field.placeholder || ""}
                          onChange={(e) =>
                            setLeadPopup((p) => ({
                              ...p,
                              form: {
                                ...p.form,
                                fields: p.form.fields.map((f, i) =>
                                  i === fi ? { ...f, placeholder: e.target.value } : f,
                                ),
                              },
                            }))
                          }
                          placeholder="Placeholder"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <Switch
                          checked={field.required}
                          onCheckedChange={(checked) =>
                            setLeadPopup((p) => ({
                              ...p,
                              form: {
                                ...p.form,
                                fields: p.form.fields.map((f, i) =>
                                  i === fi ? { ...f, required: checked } : f,
                                ),
                              },
                            }))
                          }
                        />
                        Required — user must fill this field
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section
            id="blog-faqs"
            className="scroll-mt-4 space-y-4 rounded-3xl border border-[#E5E5E5] bg-white p-5 transition-shadow"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-black">FAQ Section</h2>
                <p className="mt-0.5 text-[12px] tabular-nums text-black/45">
                  {completeFaqCount}/{Math.max(faqs.length, completeFaqCount)} complete
                  {completeFaqCount < 2 ? " · aim for 2–3" : ""}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setFaqs((prev) => [...prev, { question: "", answer: "", order: prev.length }])
                }
              >
                + Add FAQ
              </Button>
            </div>
            {faqs.length === 0 ? (
              <p className="text-sm text-black/45">
                Add FAQs to unlock FAQPage structured data for search engines.
              </p>
            ) : null}
            {faqs.map((faq, fi) => (
              <div key={fi} className="space-y-2 rounded-xl border border-[#E5E5E5] p-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-black/45">FAQ #{fi + 1}</div>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      disabled={fi === 0}
                      onClick={() => setFaqs((prev) => moveItem(prev, fi, -1))}
                    >
                      <MoveUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      disabled={fi === faqs.length - 1}
                      onClick={() => setFaqs((prev) => moveItem(prev, fi, 1))}
                    >
                      <MoveDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-red-500"
                      onClick={() =>
                        setFaqs((prev) =>
                          prev.filter((_, i) => i !== fi).map((f, i) => ({ ...f, order: i })),
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-1">
                  <LabelWithCount count={<FieldCount value={faq.question.length} />}>
                    Question
                  </LabelWithCount>
                  <Input
                    value={faq.question}
                    onChange={(e) =>
                      setFaqs((prev) =>
                        prev.map((f, i) => (i === fi ? { ...f, question: e.target.value } : f)),
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <LabelWithCount
                    count={
                      <FieldCount
                        value={countWords(faq.answer)}
                        unit="words"
                        warnUnder={faq.answer.trim().length > 0 && countWords(faq.answer) < 20}
                      />
                    }
                  >
                    Answer
                  </LabelWithCount>
                  <Textarea
                    value={faq.answer}
                    onChange={(e) =>
                      setFaqs((prev) =>
                        prev.map((f, i) => (i === fi ? { ...f, answer: e.target.value } : f)),
                      )
                    }
                    rows={3}
                  />
                </div>
              </div>
            ))}
          </section>

          {showLeads ? (
            <section className="space-y-4 rounded-3xl border border-[#E5E5E5] bg-white p-5">
              <h2 className="text-lg font-semibold text-black">Submissions</h2>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-black/70">Popup leads</h3>
                {leadRows.length === 0 ? (
                  <p className="text-sm text-black/45">No popup submissions yet.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {leadRows.map((row) => (
                      <li key={row.id} className="rounded-lg border border-[#E5E5E5] p-3">
                        <div className="font-medium">
                          {row.name || "—"} · {row.email || "—"} · {row.phone || "—"}
                        </div>
                        <div className="text-xs text-black/45">{row.submittedAt}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-black/70">CTA form leads</h3>
                {ctaRows.length === 0 ? (
                  <p className="text-sm text-black/45">No CTA submissions yet.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {ctaRows.map((row) => (
                      <li key={row.id} className="rounded-lg border border-[#E5E5E5] p-3">
                        <div className="font-medium">
                          {row.buttonText || row.ctaId} — {row.name || "—"} · {row.email || "—"}
                        </div>
                        <div className="text-xs text-black/45">{row.submittedAt}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="hidden min-h-0 min-w-0 xl:block xl:overflow-hidden">
          <div className="h-full max-h-full space-y-4 overflow-y-auto overscroll-contain pb-8 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <BlogPublishChecklist checks={publishGate} aeoSummary={aeoSummary} />
            <BlogLinkSuggestions
              seedQuery={focusKeyword.trim() || title.trim()}
              excludeId={numericBlogId}
            />
            <BlogExternalLinkSuggestions
              seedQuery={focusKeyword.trim() || title.trim()}
            />
            <BlogOnPageSeoPanel grade={seoGrade} published={published} variant="sidebar" />
          </div>
        </aside>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1.1rem,env(safe-area-inset-bottom))] pt-4">
        <div
          className={cn(
            "pointer-events-auto flex items-center gap-1 rounded-[1.65rem] border border-white/70 bg-[#0B1220]/92 px-1.5 py-1.5 text-white shadow-[0_22px_60px_-24px_rgba(11,18,32,0.72)] backdrop-blur-xl",
            "ring-1 ring-black/5",
          )}
        >
          <div className="flex items-center gap-0.5 pl-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full text-white/70 hover:bg-white/10 hover:text-white disabled:text-white/25"
              disabled={!canUndo}
              onClick={() => undo()}
              aria-label="Undo"
              title="Undo (Ctrl/⌘ Z)"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full text-white/70 hover:bg-white/10 hover:text-white disabled:text-white/25"
              disabled={!canRedo}
              onClick={() => redo()}
              aria-label="Redo"
              title="Redo (Ctrl/⌘ Shift Z)"
            >
              <Redo2 className="h-4 w-4" />
            </Button>
          </div>

          <span className="mx-1 hidden h-5 w-px bg-white/15 sm:block" aria-hidden />

          <div
            className="hidden items-center gap-2 rounded-full bg-white/8 px-2.5 py-1.5 sm:flex"
            title={seoGrade.label}
          >
            <span
              className={cn(
                "relative flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                seoGrade.tone === "excellent" && "bg-emerald-400/20 text-emerald-200",
                seoGrade.tone === "good" && "bg-teal-400/20 text-teal-100",
                seoGrade.tone === "needs_work" && "bg-amber-400/20 text-amber-100",
                seoGrade.tone === "critical" && "bg-red-400/20 text-red-100",
              )}
            >
              {seoGrade.score}
            </span>
            <div className="min-w-0 pr-1">
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/40">
                SEO
              </p>
              <p className="truncate text-[11px] font-medium text-white/75">
                {canPublish
                  ? seoGrade.warnCount > 0
                    ? `Ready · ${seoGrade.warnCount} warn`
                    : "Ready"
                  : `${gateFailCount} blocking`}
              </p>
            </div>
          </div>

          {published && numericBlogId ? (
            <Button
              type="button"
              variant="ghost"
              className="h-9 rounded-full border border-white/15 px-3.5 text-[13px] font-medium text-white/85 hover:bg-white/10 hover:text-white"
              disabled={rerunningSeo || saving}
              title="Bypass cache and re-run live SEO & sitemap checks for this post"
              onClick={() => void handleRerunSeo()}
            >
              <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", rerunningSeo && "animate-spin")} />
              {rerunningSeo ? "Checking…" : "Re-run SEO"}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            className="h-9 rounded-full px-3.5 text-[13px] font-medium text-white/70 hover:bg-white/10 hover:text-white"
            onClick={() => navigate({ to: "/super-admin/blogs" })}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-9 rounded-full border border-white/15 px-4 text-[13px] font-semibold text-white/85 hover:bg-white/10 hover:text-white"
            disabled={saving}
            onClick={() => void save("draft")}
          >
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {published ? "Move to draft" : "Save draft"}
          </Button>
          <Button
            type="button"
            className={cn(
              "h-9 rounded-full px-5 text-[13px] font-semibold shadow-none transition-colors",
              canPublish
                ? "bg-[#8fca4a] text-[#0B1220] hover:bg-[#9fd65c]"
                : "bg-white/12 text-white/50 hover:bg-white/12",
            )}
            disabled={saving || !canPublish || (published && !dirty)}
            title={
              canPublish
                ? undefined
                : `${gateFailCount} SEO readiness check${gateFailCount === 1 ? "" : "s"} failing`
            }
            onClick={() => void save("publish")}
          >
            {published ? (dirty ? "Update" : "Live") : "Publish"}
          </Button>
        </div>
      </div>

      <Dialog
        open={addCategoryOpen}
        onOpenChange={(open) => {
          if (categoryBusy) return;
          setAddCategoryOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Category</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="editor-cat-name">Name</Label>
              <Input
                id="editor-cat-name"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="e.g. Fee Collection"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void saveNewCategory();
                  }
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="editor-cat-desc">Description (optional)</Label>
              <Textarea
                id="editor-cat-desc"
                value={newCategoryDesc}
                onChange={(e) => setNewCategoryDesc(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={categoryBusy}
              onClick={() => setAddCategoryOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-[#0F766E] hover:bg-[#0d6560]"
              disabled={categoryBusy}
              onClick={() => void saveNewCategory()}
            >
              {categoryBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={leaveOpen}
        onOpenChange={(open) => {
          if (!open && !saving) closeLeaveDialog();
        }}
      >
        <AlertDialogContent className="rounded-2xl border border-[#E5E5E5] bg-white p-6 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[20px] font-semibold text-black">
              Unsaved changes
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-1 text-[13px] leading-relaxed text-black/60">
              You have edits that are not saved yet. Save them before leaving, or discard to lose
              this draft work.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-5 flex-col gap-2 sm:flex-row sm:justify-end sm:space-x-0">
            <AlertDialogCancel
              disabled={saving}
              className="mt-0 w-full rounded-full sm:w-auto"
              onClick={closeLeaveDialog}
            >
              Keep editing
            </AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              className="w-full rounded-full sm:w-auto"
              onClick={confirmLeave}
            >
              Discard changes
            </Button>
            <Button
              type="button"
              disabled={saving}
              className="w-full rounded-full bg-[#0F766E] text-white hover:bg-[#0d6560] sm:w-auto"
              onClick={() => {
                void (async () => {
                  const ok = await save();
                  if (!ok) return;
                  confirmLeave();
                })();
              }}
            >
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save & continue"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
