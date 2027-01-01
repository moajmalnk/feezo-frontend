import { apiBaseUrl, apiRequest, apiRequestOrigin, getApiToken } from "@/lib/api/client";
import type { PublishGateFailure } from "@/components/admin/blogs/blogPublishGate";
import { withoutRedirectedBlogSlugs } from "@/lib/seo/blogSlugRedirects";

export type BlogCategory = {
  id: number;
  name: string;
  description?: string | null;
  /** false = deactivated; stays on existing posts but cannot be newly selected */
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BlogAuthor = {
  id: number;
  fullName: string;
  username: string;
  /** Set when the byline is a blog_authors entity (profile at /author/{slug}). */
  slug?: string;
  role?: string | null;
  credentials?: string | null;
  avatarUrl?: string | null;
  linkedinUrl?: string | null;
  bio?: string | null;
};

/** E-E-A-T author entity managed under Super Admin → Blogs → Authors. */
export type BlogAuthorProfile = {
  id: number;
  slug: string;
  name: string;
  fullName: string;
  role?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  linkedinUrl?: string | null;
  credentials?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BlogAuthorInput = {
  id?: number;
  name: string;
  slug?: string;
  role?: string;
  bio?: string;
  avatarUrl?: string;
  linkedinUrl?: string;
  credentials?: string;
};

export type BlogPostType = "standard" | "glossary" | "pillar";

export type TableCell = { content: string; isHeader?: boolean };
export type TableRow = { cells: TableCell[] };
export type TableData = { rows: TableRow[]; caption?: string | null };

export type LeadFormFieldType =
  | "text"
  | "email"
  | "phone"
  | "number"
  | "textarea"
  | "select"
  | "radio"
  | "checkbox"
  | "date";

export type FormFieldPayload = {
  id?: string;
  label: string;
  fieldType: LeadFormFieldType;
  placeholder?: string | null;
  required: boolean;
  order: number;
  options?: string[] | null;
};

export type ContentBlockCTAPayload = {
  id?: string;
  ctaType: "link" | "form";
  buttonText: string;
  order: number;
  url?: string | null;
  successMessage?: string | null;
  fields?: FormFieldPayload[] | null;
};

export type BlogImage = { url: string; alt?: string };

export type ContentBlockPayload = {
  order: number;
  title?: string | null;
  content?: string | null;
  highlightedText?: string | null;
  images: BlogImage[];
  videos: string[];
  table?: TableData | null;
  ctas?: ContentBlockCTAPayload[] | null;
};

export type BlogFAQPayload = {
  id?: string;
  question: string;
  answer: string;
  order: number;
};

export type LeadPopupPayload = {
  enabled: boolean;
  poster?: string | null;
  showOnLoad: boolean;
  delaySeconds: number;
  form: {
    id?: string;
    title: string;
    description?: string | null;
    submitButtonText: string;
    successMessage: string;
    fields: FormFieldPayload[];
  };
};

export type BlogAdmin = {
  id: number;
  /** Opaque UUID used in admin URLs (not sequential). */
  publicId?: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  thumbnail?: string | null;
  thumbnailAlt?: string | null;
  published: boolean;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
  /** Last reader-visible edit (title, excerpt, blocks, FAQs); drives dateModified + sitemap lastmod. */
  contentUpdatedAt?: string | null;
  /** First time the post went live; null for drafts never published. */
  publishedAt?: string | null;
  category: BlogCategory;
  author: BlogAuthor | null;
  reviewedBy?: BlogAuthorProfile | null;
  authorId?: number | null;
  reviewedById?: number | null;
  postType?: BlogPostType;
  showToc?: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
  focusKeyword?: string | null;
  canonicalUrl?: string | null;
  ogImageUrl?: string | null;
  robots: string;
  readTime?: string;
};

export type BlogAdminDetail = BlogAdmin & {
  contentBlocks: ContentBlockPayload[];
  faqs: BlogFAQPayload[];
  leadPopup?: LeadPopupPayload | null;
};

export type BlogAdminPayload = {
  title: string;
  slug: string;
  excerpt?: string | null;
  thumbnail?: string | null;
  thumbnailAlt?: string | null;
  category: number;
  published: boolean;
  featured: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
  focusKeyword?: string | null;
  canonicalUrl?: string | null;
  ogImageUrl?: string | null;
  robots?: string;
  contentBlocks: ContentBlockPayload[];
  faqs?: BlogFAQPayload[];
  leadPopup?: LeadPopupPayload | null;
  postType?: BlogPostType;
  showToc?: boolean;
  authorId?: number | null;
  reviewedById?: number | null;
};

export type BlogLinkSuggestion = {
  type: "blog" | "page";
  title: string;
  path: string;
  url: string;
};

export async function fetchBlogAuthors(): Promise<BlogAuthorProfile[]> {
  const res = await apiRequest<{ authors: BlogAuthorProfile[] }>(
    "/api/super-admin/blogs.php?action=authors",
  );
  return res.authors ?? [];
}

export async function saveBlogAuthor(input: BlogAuthorInput): Promise<BlogAuthorProfile> {
  const res = await apiRequest<{ author: BlogAuthorProfile }>("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "saveAuthor", ...input },
  });
  return res.author;
}

export async function deleteBlogAuthor(id: number): Promise<void> {
  await apiRequest("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "deleteAuthor", id },
  });
}

export async function fetchBlogLinkSuggestions(
  q: string,
  excludeId?: string | number | null,
): Promise<BlogLinkSuggestion[]> {
  const params = new URLSearchParams({ action: "link-suggestions", q });
  if (excludeId) params.set("exclude_id", String(excludeId));
  const res = await apiRequest<{ suggestions: BlogLinkSuggestion[] }>(
    `/api/super-admin/blogs.php?${params.toString()}`,
  );
  return res.suggestions ?? [];
}

export type BlogAuthorPublicProfile = {
  author: BlogAuthorProfile;
  posts: (BlogAdmin & { role: "author" | "reviewer" })[];
};

export async function fetchPublicBlogAuthor(slug: string): Promise<BlogAuthorPublicProfile> {
  const profile = await apiRequest<BlogAuthorPublicProfile>(
    `/api/public/blogs.php?action=author&slug=${encodeURIComponent(slug)}`,
    { auth: false },
  );
  return { ...profile, posts: withoutRedirectedBlogSlugs(profile.posts ?? []) };
}

export type PaginatedBlogAdminResponse = {
  data: BlogAdmin[];
  totalPages: number;
  totalCount: number;
  currentPage: number;
  publishedCount: number;
  draftCount: number;
  featuredCount: number;
};

export type PaginatedBlogPublicResponse = {
  data: BlogAdmin[];
  totalPages: number;
  totalCount: number;
  currentPage: number;
};

export type BlogSubmissionRow = {
  id: number;
  formTitle?: string | null;
  ctaId?: string;
  buttonText?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  values: { fieldId?: string; fieldLabel?: string; value?: string }[];
  submittedAt: string;
};

export function slugifyBlogTitle(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 200) || "post";
}

export async function fetchAdminBlogCategories(): Promise<BlogCategory[]> {
  const res = await apiRequest<{ categories: BlogCategory[] }>(
    "/api/super-admin/blogs.php?action=categories",
  );
  return res.categories ?? [];
}

export async function createBlogCategory(payload: {
  name: string;
  description?: string;
}): Promise<BlogCategory> {
  const res = await apiRequest<{ category: BlogCategory }>("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "createCategory", ...payload },
  });
  return res.category;
}

export async function updateBlogCategory(
  id: number,
  payload: { name: string; description?: string },
): Promise<BlogCategory> {
  const res = await apiRequest<{ category: BlogCategory }>("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "updateCategory", id, ...payload },
  });
  return res.category;
}

export async function deactivateBlogCategory(id: number): Promise<BlogCategory> {
  const res = await apiRequest<{ category: BlogCategory }>("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "deactivateCategory", id },
  });
  return res.category;
}

export async function activateBlogCategory(id: number): Promise<BlogCategory> {
  const res = await apiRequest<{ category: BlogCategory }>("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "activateCategory", id },
  });
  return res.category;
}

export async function deleteBlogCategory(id: number): Promise<void> {
  await apiRequest("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "deleteCategory", id },
  });
}

export async function fetchAdminBlogs(params?: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<PaginatedBlogAdminResponse> {
  const q = new URLSearchParams({ action: "list" });
  if (params?.page) q.set("page", String(params.page));
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.search) q.set("search", params.search);
  return apiRequest<PaginatedBlogAdminResponse>(`/api/super-admin/blogs.php?${q}`);
}

export async function fetchAdminBlogDetail(id: string | number): Promise<BlogAdminDetail> {
  const res = await apiRequest<{ blog: BlogAdminDetail }>(
    `/api/super-admin/blogs.php?action=detail&id=${encodeURIComponent(String(id))}`,
  );
  return res.blog;
}

export async function createAdminBlog(payload: BlogAdminPayload): Promise<BlogAdminDetail> {
  const res = await apiRequest<{ blog: BlogAdminDetail }>("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "create", ...payload },
  });
  return res.blog;
}

export async function evaluateAdminBlogPublishGate(
  id: string | number | null,
  payload: BlogAdminPayload,
): Promise<PublishGateFailure[]> {
  const res = await apiRequest<{ failures: PublishGateFailure[] }>("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "evaluateGate", id: id ?? undefined, ...payload },
  });
  return res.failures ?? [];
}

export async function updateAdminBlog(
  id: string | number,
  payload: BlogAdminPayload,
): Promise<BlogAdminDetail> {
  const res = await apiRequest<{ blog: BlogAdminDetail }>("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "update", id, ...payload },
  });
  return res.blog;
}

export async function deleteAdminBlog(id: string | number): Promise<void> {
  await apiRequest("/api/super-admin/blogs.php", {
    method: "POST",
    body: { action: "delete", id },
  });
}

export async function fetchBlogLeadSubmissions(
  id: string | number,
  page = 1,
): Promise<{ count: number; results: BlogSubmissionRow[] }> {
  return apiRequest(
    `/api/super-admin/blogs.php?action=leadSubmissions&id=${encodeURIComponent(String(id))}&page=${page}`,
  );
}

export async function fetchBlogCtaSubmissions(
  id: string | number,
  page = 1,
): Promise<{ count: number; results: BlogSubmissionRow[] }> {
  return apiRequest(
    `/api/super-admin/blogs.php?action=ctaSubmissions&id=${encodeURIComponent(String(id))}&page=${page}`,
  );
}

/** Prefer opaque publicId for admin routes; fall back to numeric id. */
export function blogAdminPathId(blog: { publicId?: string | null; id: number }): string {
  return blog.publicId?.trim() || String(blog.id);
}

export async function uploadBlogAsset(
  file: File,
  kind: "image" | "video" | "poster" | "thumbnail" = "image",
): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  form.append("kind", kind);
  const token = getApiToken();
  const url = `${apiRequestOrigin()}/api/super-admin/blogs/upload.php`;
  const res = await fetch(url, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}`, Accept: "application/json" } : { Accept: "application/json" },
    body: form,
  });
  const raw = await res.text();
  let payload: { success?: boolean; data?: { url?: string }; error?: string } | null = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    payload = null;
  }
  if (!res.ok || !payload?.success || !payload.data?.url) {
    throw new Error(payload?.error || "Upload failed");
  }
  return payload.data.url;
}

/** Public (no auth) */
export async function fetchPublicBlogs(params?: {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
}): Promise<PaginatedBlogPublicResponse> {
  const q = new URLSearchParams({ action: "list" });
  if (params?.page) q.set("page", String(params.page));
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.search) q.set("search", params.search);
  if (params?.category) q.set("category", params.category);
  const res = await apiRequest<PaginatedBlogPublicResponse>(`/api/public/blogs.php?${q}`, { auth: false });
  return { ...res, data: withoutRedirectedBlogSlugs(res.data ?? []) };
}

export async function fetchPublicBlogCategories(): Promise<BlogCategory[]> {
  const res = await apiRequest<{ categories: BlogCategory[] }>(
    "/api/public/blogs.php?action=categories",
    { auth: false },
  );
  return res.categories ?? [];
}

export async function fetchPublicBlogDetail(
  slug: string,
  opts?: { preview?: boolean },
): Promise<{ blog: BlogAdminDetail; preview: boolean }> {
  const preview = Boolean(opts?.preview);
  const q = new URLSearchParams({
    action: "detail",
    slug,
  });
  if (preview) q.set("preview", "1");
  const res = await apiRequest<{ blog: BlogAdminDetail; preview?: boolean }>(
    `/api/public/blogs.php?${q}`,
    // Draft preview requires a super-admin session token.
    { auth: preview },
  );
  return {
    blog: res.blog,
    preview: Boolean(res.preview),
  };
}

export async function fetchRelatedBlogs(slug: string): Promise<BlogAdmin[]> {
  const res = await apiRequest<{ data: BlogAdmin[] }>(
    `/api/public/blogs.php?action=related&slug=${encodeURIComponent(slug)}`,
    { auth: false },
  );
  return withoutRedirectedBlogSlugs(res.data ?? []);
}

export async function fetchBlogSitemapUrls(): Promise<{ slug: string; updatedAt: string }[]> {
  const origin = apiRequestOrigin() || apiBaseUrl();
  const res = await fetch(`${origin}/api/public/blogs.php?action=sitemap`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return [];
  const payload = (await res.json()) as {
    success?: boolean;
    data?: { blogs?: { slug: string; updatedAt: string }[] };
  };
  return withoutRedirectedBlogSlugs(payload.data?.blogs ?? []);
}

export async function submitBlogLead(
  blogId: number,
  values: { fieldId?: string; fieldLabel?: string; fieldType?: string; value: string }[],
): Promise<{ successMessage: string }> {
  return apiRequest("/api/public/blogs.php", {
    method: "POST",
    auth: false,
    body: { action: "submitLead", blogId, values },
  });
}

export async function submitBlogCta(
  blogId: number,
  ctaId: string,
  values: { fieldId?: string; fieldLabel?: string; fieldType?: string; value: string }[],
): Promise<{ successMessage: string }> {
  return apiRequest("/api/public/blogs.php", {
    method: "POST",
    auth: false,
    body: { action: "submitCta", blogId, ctaId, values },
  });
}
