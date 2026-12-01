import { apiRequest } from "@/lib/api/client";

export type SeoRagStatus = "green" | "amber" | "red" | string;

export type SeoGrowthKpis = {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number | null;
};

export type SeoGrowthSuggestion = {
  id: number;
  kind: string;
  severity: string;
  title: string;
  reason: string;
  howFix: string;
  whereFix: string;
  pageUrl: string | null;
  queryText: string | null;
  blogId: number | null;
  status: string;
  createdAt: string;
};

export type SeoGrowthReport = {
  site: {
    id: number;
    siteKey: string;
    label: string;
    siteOrigin: string;
    gscProperty: string | null;
    ga4PropertyId: string | null;
    tenantId: number | null;
    isPrimary: boolean;
  };
  measurement: {
    gscConfigured: boolean;
    gscProperty: string;
    indexNowConfigured: boolean;
    ga4Configured: boolean;
    ga4PropertyId: string | null;
    pageSpeedConfigured?: boolean;
    gtmContainer: string;
  };
  ranges: {
    thisWeek: { start: string; end: string };
    lastWeek: { start: string; end: string };
    days28: { start: string; end: string };
  };
  rag: {
    status: SeoRagStatus;
    reasons: string[];
    clicksDeltaPct: number | null;
  };
  kpis: {
    thisWeek: SeoGrowthKpis;
    lastWeek: SeoGrowthKpis;
    days28: SeoGrowthKpis;
  };
  gainedPages: Array<{
    page: string;
    clicksTw: number;
    clicksLw: number;
    clicksDeltaPct: number | null;
    imprTw: number;
    imprLw: number;
    posTw: number;
    posLw: number | null;
    blogId: number | null;
  }>;
  droppedPages: Array<{
    page: string;
    clicksTw: number;
    clicksLw: number;
    clicksDeltaPct: number | null;
    blogId: number | null;
  }>;
  topQueries: Array<{
    query: string;
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  }>;
  suggestions: SeoGrowthSuggestion[];
  topActions: SeoGrowthSuggestion[];
  ga4: {
    configured: boolean;
    sessions: number;
    users: number;
    keyEvents: number;
    topLandings: Array<{ path: string; sessions: number; keyEvents: number }>;
  };
  pagespeed?: {
    configured: boolean;
    strategy: string;
    averagePerformance: number | null;
    grade: string;
    pages: Array<{
      page: string;
      performance: number | null;
      accessibility: number | null;
      bestPractices: number | null;
      seoScore: number | null;
      grade: string;
      lcpMs: number | null;
      cls: number | null;
      inpMs: number | null;
      opportunities: Array<{ id: string; title: string; savingsMs: number }>;
      checkedAt: string;
      blogId: number | null;
    }>;
  };
  synced: { kind: string; status: string; message: string; createdAt: string } | null;
};

export type SeoKeyword = {
  id: number;
  keyword: string;
  cluster: string;
  intent: string;
  stage: string;
  targetUrl: string | null;
  blogId: number | null;
  priority: number;
  notes: string | null;
  lastPosition: number | null;
  lastClicks: number | null;
  lastImpr: number | null;
};

export type SeoKeywordBrief = {
  keywordId: number;
  keyword: string;
  cluster: string;
  stage: string;
  brief: {
    title: string;
    slug: string;
    focusKeyword: string;
    metaTitle: string;
    metaDescription: string;
    excerpt: string;
    h2s: string[];
    faqs: Array<{ question: string; answer: string }>;
    internalLinks: string[];
    aeoTips: string[];
  };
};

export type SeoCompetitor = {
  id: number;
  domain: string;
  label: string | null;
  notes: string | null;
};

export type SeoGrowthSite = {
  id: number;
  siteKey: string;
  label: string;
  siteOrigin: string;
  gscProperty: string | null;
  ga4PropertyId: string | null;
  tenantId: number | null;
  isPrimary: boolean;
};

export async function fetchSeoGrowthReport() {
  return apiRequest<{ report: SeoGrowthReport }>(
    "/api/super-admin/seo-growth.php?action=report",
  );
}

export async function syncSeoGrowthAll() {
  return apiRequest<{
    gsc: unknown;
    ga4: unknown;
    report: SeoGrowthReport;
  }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "syncAll" },
    // GSC + GA4 + PageSpeed can exceed the default 12s client timeout.
    timeoutMs: 120_000,
  });
}

export async function sendSeoGrowthDigest() {
  return apiRequest<{ digest: { sent: number; rag?: string; subject?: string } }>(
    "/api/super-admin/seo-growth.php",
    {
      method: "POST",
      body: { action: "sendDigest" },
      timeoutMs: 60_000,
    },
  );
}

export async function fetchSeoKeywords() {
  return apiRequest<{ keywords: SeoKeyword[] }>(
    "/api/super-admin/seo-growth.php?action=keywords",
  );
}

export async function saveSeoKeyword(payload: Partial<SeoKeyword> & { keyword: string }) {
  return apiRequest<{ keyword: SeoKeyword }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "saveKeyword", ...payload },
  });
}

export async function fetchSeoKeywordBrief(keywordId: number) {
  return apiRequest<SeoKeywordBrief>(
    `/api/super-admin/seo-growth.php?action=brief&keywordId=${keywordId}`,
  );
}

export async function fetchSeoCompetitors() {
  return apiRequest<{ competitors: SeoCompetitor[] }>(
    "/api/super-admin/seo-growth.php?action=competitors",
  );
}

export async function saveSeoCompetitor(payload: {
  domain: string;
  label?: string;
  notes?: string;
}) {
  return apiRequest<{ competitor: SeoCompetitor }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "saveCompetitor", ...payload },
  });
}

export async function updateSeoSuggestionStatus(id: number, status: string) {
  return apiRequest<{ ok: boolean }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "suggestionStatus", id, status },
  });
}

export async function fetchSeoGrowthSites() {
  return apiRequest<{ sites: SeoGrowthSite[] }>(
    "/api/super-admin/seo-growth.php?action=sites",
  );
}

export async function saveSeoGrowthSite(payload: Partial<SeoGrowthSite> & {
  siteKey: string;
  siteOrigin: string;
}) {
  return apiRequest<{ site: SeoGrowthSite }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "saveSite", ...payload },
  });
}
