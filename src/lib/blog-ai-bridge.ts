export const BLOG_AI_ASK_EVENT = "feezo:blog-ai-ask";
export const BLOG_AI_APPLY_EVENT = "feezo:blog-ai-apply";
export const BLOG_AI_OPEN_PARAM = "blogAi";

export type BlogAiAskDetail = { prompt: string };

export type BlogAiDraftSnapshot = {
  blogId?: number | null;
  publicId?: string | null;
  title: string;
  slug: string;
  excerpt: string;
  thumbnail: string;
  thumbnailAlt: string;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  canonicalUrl: string;
  robots: string;
  postType: string;
  showToc: boolean;
  published: boolean;
  faqs: unknown[];
  leadPopup: unknown;
  contentBlocks: unknown[];
  gateFailures: Array<{ id: string; label: string; message: string }>;
  seoScore: number | null;
};

export type BlogAiPatch = {
  title?: string;
  slug?: string;
  excerpt?: string;
  metaTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  thumbnailAlt?: string;
  canonicalUrl?: string;
  robots?: string;
  postType?: string;
  showToc?: boolean;
  faqs?: unknown[];
  leadPopup?: unknown;
  contentBlocks?: unknown[];
};

const ALLOWED_PATCH_KEYS = new Set([
  "title",
  "slug",
  "excerpt",
  "metaTitle",
  "metaDescription",
  "focusKeyword",
  "thumbnailAlt",
  "canonicalUrl",
  "robots",
  "postType",
  "showToc",
  "faqs",
  "leadPopup",
  "contentBlocks",
]);

let currentDraft: BlogAiDraftSnapshot | null = null;

export function publishBlogAiDraft(snapshot: BlogAiDraftSnapshot | null) {
  currentDraft = snapshot;
}

export function readBlogAiDraft(): BlogAiDraftSnapshot | null {
  return currentDraft;
}

export function askBlogAi(prompt: string) {
  const text = prompt.trim().slice(0, 500);
  if (!text || typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<BlogAiAskDetail>(BLOG_AI_ASK_EVENT, { detail: { prompt: text } }),
  );
}

export function sanitizeBlogAiPatch(raw: unknown): BlogAiPatch | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const patch: BlogAiPatch = {};
  for (const key of Object.keys(src)) {
    if (!ALLOWED_PATCH_KEYS.has(key)) return null;
  }
  if (typeof src.title === "string") patch.title = src.title;
  if (typeof src.slug === "string") patch.slug = src.slug;
  if (typeof src.excerpt === "string") patch.excerpt = src.excerpt;
  if (typeof src.metaTitle === "string") patch.metaTitle = src.metaTitle;
  if (typeof src.metaDescription === "string") patch.metaDescription = src.metaDescription;
  if (typeof src.focusKeyword === "string") patch.focusKeyword = src.focusKeyword;
  if (typeof src.thumbnailAlt === "string") patch.thumbnailAlt = src.thumbnailAlt;
  if (typeof src.canonicalUrl === "string") patch.canonicalUrl = src.canonicalUrl;
  if (typeof src.robots === "string") patch.robots = src.robots;
  if (typeof src.postType === "string") patch.postType = src.postType;
  if (typeof src.showToc === "boolean") patch.showToc = src.showToc;
  if (Array.isArray(src.faqs)) patch.faqs = src.faqs;
  if (src.leadPopup && typeof src.leadPopup === "object") patch.leadPopup = src.leadPopup;
  if (Array.isArray(src.contentBlocks)) patch.contentBlocks = src.contentBlocks;
  return Object.keys(patch).length > 0 ? patch : null;
}

export function applyBlogAiPatch(patch: BlogAiPatch): boolean {
  if (typeof window === "undefined" || !currentDraft) return false;
  window.dispatchEvent(new CustomEvent(BLOG_AI_APPLY_EVENT, { detail: { patch } }));
  return true;
}
