import { apiRequest } from "@/lib/api/client";

export type SeoCheckStatus = "pass" | "warn" | "fail" | "pending" | "skipped";

export type BlogSeoCheckResult = {
  status: SeoCheckStatus | string;
  message: string;
  checkedAt?: string;
};

export type BlogSeoDashboardRow = {
  blogId: number;
  publicId?: string | null;
  title: string;
  slug: string;
  url: string;
  publishedAt: string;
  overallStatus: SeoCheckStatus | string;
  lastRunAt: string | null;
  lastRunId: number | null;
  checks: Record<string, BlogSeoCheckResult>;
  index: {
    dayOffset: number;
    coverageState: string | null;
    indexed: boolean | null;
    googleCanonical: string | null;
    ourCanonical: string | null;
    checkedAt: string;
  } | null;
  performance: {
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
    checkedAt: string;
  } | null;
  pendingJobs: number;
  dueJobs?: number;
  scheduledJobs?: number;
  nextJobAt?: string | null;
  nextJobKind?: string | null;
  nextDayOffset?: number | null;
};

export function seoJobCopy(seo: BlogSeoDashboardRow | null | undefined) {
  const split = seo?.scheduledJobs != null;
  const due = split ? (seo?.dueJobs ?? seo?.pendingJobs ?? 0) : 0;
  const later = split ? (seo?.scheduledJobs ?? 0) : (seo?.pendingJobs ?? 0);
  const nextDay = seo?.nextDayOffset;
  const nextLabel =
    nextDay != null
      ? `day ${nextDay}`
      : seo?.nextJobKind
        ? seo.nextJobKind.replaceAll("_", " ")
        : "the next scheduled check";

  if (!split && later > 0) {
    return {
      due: 0,
      later,
      tone: "amber" as const,
      detail: `${later} queued check${later === 1 ? "" : "s"}`,
      body: `${later} SEO job${later === 1 ? " remains" : "s remain"} queued. After publish, Feezo schedules GSC checks for day 1, 3, 7, 14 and 28. Later checks stay queued until their due day.`,
      next: "Re-run only if a check is due now. Later day checks wait for their date. Indexed stays indexed.",
    };
  }

  if (due > 0) {
    return {
      due,
      later,
      tone: "amber" as const,
      detail: `${due} check${due === 1 ? "" : "s"} due now`,
      body: `${due} SEO check${due === 1 ? " is" : "s are"} due now${later > 0 ? `, and ${later} later day check${later === 1 ? " is" : "s are"} scheduled` : ""}.`,
      next: "Click Re-run or wait for the 10-minute cron. Due checks are the only jobs that should run now.",
    };
  }
  if (later > 0) {
    return {
      due,
      later,
      tone: "green" as const,
      detail: `${later} later check${later === 1 ? "" : "s"}`,
      body: `This URL is already checked. ${later} later GSC day check${later === 1 ? " is" : "s are"} scheduled, next on ${nextLabel}.`,
      next: "Leave these queued. The cron runs each later check on its due day. Indexed stays indexed.",
    };
  }
  return {
    due: 0,
    later: 0,
    tone: "green" as const,
    detail: "",
    body: "No SEO jobs are waiting.",
    next: "No extra check is needed.",
  };
}

export type BlogSeoSettings = {
  siteOrigin: string;
  stripTrailingSlash: boolean;
  minInternalLinks: number;
  titleMin: number;
  titleMax: number;
  descriptionMin: number;
  descriptionMax: number;
  approvedPhones: string[];
  approvedWhatsapp: string[];
  alertEmails: string[];
  indexNowConfigured: boolean;
  gscConfigured: boolean;
  linkedinAutoShare?: boolean;
  linkedin?: {
    configured: boolean;
    enabled: boolean;
    envDisabled: boolean;
    state: string;
    lastShare: {
      blogId: number;
      slug: string;
      status: string;
      error: string | null;
      linkedinId: string | null;
      updatedAt: string;
    } | null;
  };
  xAutoShare?: boolean;
  x?: {
    configured: boolean;
    enabled: boolean;
    envDisabled: boolean;
    state: string;
    lastShare: {
      blogId: number;
      slug: string;
      status: string;
      error: string | null;
      tweetId: string | null;
      updatedAt: string;
    } | null;
  };
  domainHost?: string;
  domainAuthority?: number | null;
  domainAuthorityTarget?: number | null;
  linkingRootDomains?: number | null;
  rankingKeywords?: number | null;
  spamScore?: number | null;
  domainMetricsSource?: string;
  domainMetricsCheckedAt?: string | null;
  openPageRankConfigured?: boolean;
  topPages?: BlogSeoTopPage[];
  topLinkingDomains?: BlogSeoTopLinker[];
  linkingDiscoveries?: BlogSeoLinkingDiscovery[];
};

export type BlogSeoTopPage = {
  url: string;
  pageAuthority: number | null;
};

export type BlogSeoTopLinker = {
  domain: string;
  domainAuthority: number | null;
};

export type BlogSeoLinkingDiscovery = {
  date: string;
  discovered: number;
  lost: number;
};

export type BlogSeoDomainMetrics = {
  domain: string;
  domainAuthority: number | null;
  domainAuthorityTarget: number;
  progressToTarget: number;
  linkingRootDomains: number | null;
  rankingKeywords: number | null;
  spamScore: number | null;
  openPageRank: number | null;
  source: string;
  checkedAt: string | null;
  stage: { key: string; label: string; hint: string };
  growth: {
    previousAuthority: number | null;
    authorityDelta: number | null;
    comparedAt: string | null;
    linkingRootDomainsPrevious: number | null;
    rankingKeywordsPrevious: number | null;
  };
  history: Array<{
    domainAuthority: number | null;
    linkingRootDomains: number | null;
    rankingKeywords: number | null;
    source: string;
    checkedAt: string;
  }>;
  topPages?: BlogSeoTopPage[];
  topLinkingDomains?: BlogSeoTopLinker[];
  linkingDiscoveries?: BlogSeoLinkingDiscovery[];
  providers: {
    mozManual: boolean;
    adnavePublic: boolean;
    openPageRank: boolean;
  };
  note?: string;
};

export type BlogSeoRunDetail = {
  id: number;
  blogId: number;
  title: string;
  slug: string;
  url: string;
  trigger: string;
  overallStatus: string;
  startedAt: string;
  finishedAt: string | null;
  results: Array<{
    checkKey: string;
    status: string;
    message: string;
    details: unknown;
    checkedAt: string;
  }>;
};

export const SEO_CHECK_KEYS = [
  "http_status",
  "indexable",
  "canonical",
  "title_description",
  "h1",
  "links",
  "sitemap",
  "sitemap_health",
  "indexnow",
  "gsc_index",
  "gsc_canonical",
] as const;

export const SEO_CHECK_LABELS: Record<string, string> = {
  http_status: "HTTP",
  indexable: "Indexable",
  canonical: "Canonical",
  title_description: "Title/Desc",
  h1: "H1",
  links: "Links",
  sitemap: "Sitemap",
  sitemap_health: "Sitemap health",
  indexnow: "IndexNow",
  gsc_index: "GSC index",
  gsc_canonical: "GSC canonical",
};

export async function fetchBlogSeoDashboard() {
  return apiRequest<{
    data: BlogSeoDashboardRow[];
    settings: BlogSeoSettings;
    domain?: BlogSeoDomainMetrics;
  }>("/api/super-admin/blog-seo.php?action=list");
}

export async function fetchBlogSeoDomainMetrics(refresh = false) {
  const q = refresh ? "&refresh=1" : "";
  return apiRequest<{ domain: BlogSeoDomainMetrics }>(
    `/api/super-admin/blog-seo.php?action=domain${q}`,
  );
}

export async function refreshBlogSeoDomainMetrics() {
  return apiRequest<{ domain: BlogSeoDomainMetrics }>(
    "/api/super-admin/blog-seo.php",
    {
      method: "POST",
      body: { action: "refreshDomain" },
    },
  );
}

export async function fetchBlogSeoRun(runId: number) {
  return apiRequest<{ run: BlogSeoRunDetail }>(
    `/api/super-admin/blog-seo.php?action=run&runId=${runId}`,
  );
}

export async function rerunBlogSeoChecks(blogId: number) {
  return apiRequest<{ ok: boolean; data: BlogSeoDashboardRow[] }>(
    "/api/super-admin/blog-seo.php",
    {
      method: "POST",
      body: { action: "rerun", blogId },
      // A publish check probes the live page, sitemap, and Search Console.
      // The default 12s API timeout aborts that request and leaves the row Pending.
      timeoutMs: 120_000,
    },
  );
}

/** Ping IndexNow for marketing or blog URLs (paths or absolute https://www.feezo.app/…). */
export async function pingIndexNowUrls(urls: string[]) {
  return apiRequest<{
    ok: boolean;
    indexnow: {
      checkKey?: string;
      status: string;
      message: string;
      details?: unknown;
    };
  }>("/api/super-admin/blog-seo.php", {
    method: "POST",
    body: { action: "pingIndexNow", urls },
    timeoutMs: 60_000,
  });
}

export async function updateBlogSeoSettings(settings: Partial<BlogSeoSettings>) {
  return apiRequest<{ settings: BlogSeoSettings }>("/api/super-admin/blog-seo.php", {
    method: "POST",
    body: { action: "updateSettings", settings },
  });
}

export async function sendTestBlogSeoAlert(email?: string) {
  return apiRequest<{
    ok: boolean;
    alert: {
      sent: number;
      recipients: string[];
      skipped: string | null;
      mailErrors: number;
    };
  }>("/api/super-admin/blog-seo.php", {
    method: "POST",
    body: {
      action: "testAlert",
      ...(email?.trim() ? { email: email.trim() } : {}),
    },
  });
}

export async function runBlogSeoAlertDigest() {
  return apiRequest<{
    ok: boolean;
    digest: {
      sent: number;
      failures: number;
      warnings: number;
      issues: number;
      skipped: string | null;
      mailErrors?: number;
    };
  }>("/api/super-admin/blog-seo.php", {
    method: "POST",
    body: { action: "sendDigest" },
  });
}
