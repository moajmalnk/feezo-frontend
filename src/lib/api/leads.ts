import { apiRequest } from "@/lib/api/client";
import { CONTACT_TOPICS, type ContactTopic } from "@/lib/api/contact";

export const LEAD_STATUSES = [
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "qualified", label: "Qualified" },
  { id: "demo_scheduled", label: "Demo scheduled" },
  { id: "won", label: "Won" },
  { id: "lost", label: "Lost" },
  { id: "spam", label: "Spam" },
] as const;

export const LEAD_SOURCES = [
  { id: "home_demo", label: "Home demo", shortLabel: "Home" },
  { id: "contact", label: "Contact page", shortLabel: "Contact" },
  { id: "blog_popup", label: "Blog popup", shortLabel: "Blog" },
  { id: "blog_cta", label: "Blog CTA", shortLabel: "CTA" },
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number]["id"];
export type LeadSource = (typeof LEAD_SOURCES)[number]["id"];
export type LeadSourceFilter = "all" | LeadSource;
export type LeadPriority = "low" | "normal" | "high";
export type LeadChannel = "email" | "whatsapp" | "call";
export type LeadFilter = "all" | "open" | "followup" | LeadStatus;

export type LeadEvent = {
  id: number;
  type: "note" | "status" | "contacted" | "followup" | string;
  body: string | null;
  author: string | null;
  createdAt: string;
};

export type Lead = {
  id: string;
  topic: ContactTopic;
  leadSource: LeadSource;
  name: string;
  email: string;
  phone: string | null;
  school: string | null;
  cityCountry?: string | null;
  instituteType?: string | null;
  message: string;
  page: string | null;
  status: LeadStatus;
  priority: LeadPriority;
  followUpAt: string | null;
  lastContactedAt: string | null;
  unread: boolean;
  createdAt: string;
  updatedAt: string;
};

export type LeadDetail = Lead & {
  events: LeadEvent[];
  ipAddress?: string | null;
  otherEnquiries: Array<{ id: string; topic: ContactTopic; status: LeadStatus; createdAt: string }>;
};

export type LeadCounts = Record<LeadFilter, number>;
export type LeadSourceCounts = Record<LeadSourceFilter, number>;

export type LeadSummary = {
  counts: LeadCounts;
  bySource: LeadSourceCounts;
  unreadCount: number;
};

const EMPTY_COUNTS: LeadCounts = {
  all: 0,
  open: 0,
  followup: 0,
  new: 0,
  contacted: 0,
  qualified: 0,
  demo_scheduled: 0,
  won: 0,
  lost: 0,
  spam: 0,
};

const EMPTY_BY_SOURCE: LeadSourceCounts = {
  all: 0,
  home_demo: 0,
  contact: 0,
  blog_popup: 0,
  blog_cta: 0,
};

function normalizeSummary(data: Partial<LeadSummary> | undefined): LeadSummary {
  return {
    counts: { ...EMPTY_COUNTS, ...(data?.counts ?? {}) },
    bySource: { ...EMPTY_BY_SOURCE, ...(data?.bySource ?? {}) },
    unreadCount: Number(data?.unreadCount) || 0,
  };
}

function normalizeLeadSource(raw: unknown): LeadSource {
  const value = typeof raw === "string" ? raw : "";
  return (LEAD_SOURCES.find((s) => s.id === value)?.id ?? "contact") as LeadSource;
}

function normalizeLead(raw: Lead): Lead {
  return {
    ...raw,
    leadSource: normalizeLeadSource(raw.leadSource),
  };
}

export function leadStatusLabel(status: string): string {
  return LEAD_STATUSES.find((s) => s.id === status)?.label ?? status;
}

export function leadTopicLabel(topic: string): string {
  return CONTACT_TOPICS.find((t) => t.id === topic)?.label ?? "Other";
}

export function leadSourceLabel(source: string): string {
  return LEAD_SOURCES.find((s) => s.id === source)?.label ?? "Lead";
}

export function leadSourceShortLabel(source: string): string {
  return LEAD_SOURCES.find((s) => s.id === source)?.shortLabel ?? "Lead";
}

/** Hide synthetic CRM placeholders used when blog forms omit email. */
export function isPlaceholderLeadEmail(email: string | null | undefined): boolean {
  return Boolean(email && /@noreply\.feezo\.app$/i.test(email));
}

export function leadPageHref(page: string | null | undefined): string | null {
  if (!page) return null;
  if (page.startsWith("http://") || page.startsWith("https://")) return page;
  if (page.startsWith("/")) return `https://www.feezo.app${page}`;
  return null;
}

export async function fetchLeadSummary(): Promise<LeadSummary> {
  return normalizeSummary(await apiRequest<LeadSummary>("/api/super-admin/leads.php?summary=1"));
}

export async function fetchLeads(input: {
  status?: LeadFilter;
  topic?: ContactTopic | "all";
  source?: LeadSourceFilter;
  q?: string;
}): Promise<LeadSummary & { leads: Lead[] }> {
  const params = new URLSearchParams();
  if (input.status && input.status !== "all") params.set("status", input.status);
  if (input.topic && input.topic !== "all") params.set("topic", input.topic);
  if (input.source && input.source !== "all") params.set("source", input.source);
  if (input.q?.trim()) params.set("q", input.q.trim());
  const qs = params.toString();
  const data = await apiRequest<LeadSummary & { leads: Lead[] }>(
    `/api/super-admin/leads.php${qs ? `?${qs}` : ""}`,
  );
  return {
    leads: Array.isArray(data.leads) ? data.leads.map(normalizeLead) : [],
    ...normalizeSummary(data),
  };
}

export async function fetchLead(id: string): Promise<LeadSummary & { lead: LeadDetail }> {
  const data = await apiRequest<LeadSummary & { lead: LeadDetail }>(
    `/api/super-admin/leads.php?id=${encodeURIComponent(id)}`,
  );
  return {
    lead: { ...data.lead, leadSource: normalizeLeadSource(data.lead?.leadSource) },
    ...normalizeSummary(data),
  };
}

async function postLead<T>(body: Record<string, unknown>): Promise<T & LeadSummary> {
  const data = await apiRequest<T & Partial<LeadSummary>>("/api/super-admin/leads.php", {
    method: "POST",
    body,
  });
  return { ...data, ...normalizeSummary(data) } as T & LeadSummary;
}

export function updateLead(
  id: string,
  patch: { status?: LeadStatus; priority?: LeadPriority; followUpAt?: string | null },
) {
  return postLead<{ lead: LeadDetail }>({ action: "update", id, ...patch });
}

export function addLeadNote(id: string, body: string) {
  return postLead<{ lead: LeadDetail }>({ action: "note", id, body });
}

export function logLeadContact(id: string, channel: LeadChannel) {
  return postLead<{ lead: LeadDetail }>({ action: "contacted", id, channel });
}

export function deleteLead(id: string) {
  return postLead<{ deleted: boolean; id: string }>({ action: "delete", id });
}

export function bulkUpdateLeadStatus(ids: string[], status: LeadStatus) {
  return postLead<{ updated: number }>({ action: "bulkStatus", ids, status });
}
