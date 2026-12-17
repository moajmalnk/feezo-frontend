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
  owner: "SEO" | "DEV";
  impact: "high" | "medium" | "low";
  impressions: number;
  createdAt: string;
};

export type SeoPageMover = {
  page: string;
  path: string;
  isPriority: boolean;
  clicksTw: number;
  clicksLw: number;
  clicksDeltaPct: number | null;
  imprTw: number;
  imprLw: number;
  ctrTw: number;
  ctrLw: number;
  posTw: number | null;
  posLw: number | null;
  move: "grown" | "dropped" | null;
  blogId: number | null;
  topQuery?: string | null;
  reason?: string;
  reasonLabel?: string;
  fixes?: string[];
};

export type SeoQueryMover = {
  query: string;
  isBrand: boolean;
  page: string;
  pageLw: string;
  clicksTw: number;
  clicksLw: number;
  clicksDeltaPct: number | null;
  imprTw: number;
  imprLw: number;
  posTw: number | null;
  posLw: number | null;
  reason?: string;
  reasonLabel?: string;
  fixes?: string[];
};

export type SeoSegmentRow = {
  key: string;
  label: string;
  thisWeek: SeoGrowthKpis;
  lastWeek: SeoGrowthKpis;
  clicksDeltaPct: number | null;
};

export type SeoUrlInspection = {
  url: string;
  path: string;
  isPriority: boolean;
  reason: "priority" | "dropped" | string;
  coverageState: string;
  indexed: boolean;
  lastCrawlTime: string | null;
  googleCanonical: string;
  userCanonical: string;
  error: string;
  checkedAt: string;
  pending?: boolean;
};

export type SeoCrawlHealth = {
  available: boolean;
  sourceNote: string;
  gscConfigured: boolean;
  siteOrigin: string;
  inventory: {
    total: number;
    indexed: number;
    notIndexed: number;
    pending: number;
  };
  crawlRecency: {
    last7Days: number;
    last28Days: number;
    olderThan90Days: number;
    never: number;
    newestCrawlAt: string | null;
    oldestCrawlAt: string | null;
    avgCrawledUrlsPerDay14: number | null;
  };
  crawlSeries: Array<{ day: string; crawledUrls: number }>;
  seoChecks: {
    available: boolean;
    httpFail: number;
    httpWarn: number;
    sitemapFail: number;
    indexNowFail: number;
    gscIndexFail: number;
    gscIndexWarn: number;
  };
  hostResponse: {
    avgTtfbMs: number | null;
    maxTtfbMs: number | null;
    samplePages: number;
    grade: "good" | "needs_improvement" | "poor" | string | null;
    note: string;
  };
  anomalies: Array<{
    path: string;
    severity: "red" | "amber" | "info" | string;
    reason: string;
  }>;
  emptyReason: string | null;
};

export type SeoGa4Kpis = {
  sessions: number;
  users: number;
  engagedSessions: number;
  engagementRate: number;
  avgEngagementSeconds: number;
  keyEvents: number;
  keyEventRate: number;
  days: number;
};

export type SeoGa4Counts = { sessions: number; engagedSessions: number; keyEvents: number };

export type SeoSyncSource = {
  kind: string;
  status: string;
  message: string;
  errors: string[];
  createdAt: string;
} | null;

export type SeoAuthoritySnapshot = {
  day: string;
  domainAuthority: number | null;
  pageAuthority: number | null;
  linkingRootDomains: number | null;
  externalPages: number | null;
  spamScore: number | null;
};

export type SeoBacklinkSourceKey = "moz" | "bing" | "ahrefs";

export type SeoLinkingDomain = {
  domain: string;
  /** Moz Domain Authority. */
  domainAuthority: number | null;
  /** Ahrefs Domain Rating. */
  domainRating: number | null;
  spamScore: number | null;
  links: number;
  dofollowLinks: number | null;
  /** Referring domain's estimated organic traffic (Ahrefs API). */
  traffic: number | null;
  anchor: string;
  sampleUrl: string;
  sources: SeoBacklinkSourceKey[];
  toxicReason: string;
  firstSeen: string;
  isNew: boolean;
};

export type SeoBacklinkSource = {
  configured: boolean;
  current: SeoAuthoritySnapshot | null;
  previous: SeoAuthoritySnapshot | null;
  change: { authority: number | null; linkingRootDomains: number | null };
};

export type SeoAhrefsCompetitor = {
  domain: string;
  dr: number | null;
  refdomains: number | null;
  backlinks: number | null;
  orgTraffic: number | null;
  orgKeywords: number | null;
  orgKeywordsTop3: number | null;
};

export type SeoAhrefs = {
  configured: boolean;
  plan: "free" | "paid";
  attribution: string;
  day: string | null;
  domainRating: number | null;
  ahrefsRank: number | null;
  backlinks: {
    live: number;
    allTime: number;
    refdomainsLive: number;
    refdomainsAllTime: number;
  } | null;
  organic: {
    traffic: number;
    keywords: number;
    keywordsTop3: number;
    valueCents: number | null;
  } | null;
  anchors: Array<{
    anchor: string;
    refdomains: number;
    links: number;
    dofollow: number;
    topDr: number | null;
    spam: boolean;
  }>;
  brokenBacklinks: Array<{
    from: string;
    to: string;
    anchor: string;
    dr: number | null;
    httpCode: number | null;
    dofollow: boolean;
  }>;
  drHistory: Array<{ date: string; value: number }>;
  refdomainsHistory: Array<{ date: string; value: number }>;
  audit: {
    projectId: string;
    healthScore: number | null;
    crawled: number | null;
    errors: number | null;
    warnings: number | null;
    notices: number | null;
    date: string | null;
    issues: Array<{
      name: string;
      category: string;
      importance: "Error" | "Warning";
      urls: number;
      new: number | null;
      change: number | null;
    }>;
  } | null;
  competitors: SeoAhrefsCompetitor[];
  units: {
    used: number | null;
    limit: number | null;
    resetDate: string;
    subscription: string;
    thisSync: number | null;
  } | null;
};

export type SeoAuthority = {
  configured: boolean;
  target: string;
  sources: Record<SeoBacklinkSourceKey, SeoBacklinkSource>;
  /** Moz snapshot. */
  current: SeoAuthoritySnapshot | null;
  previous: SeoAuthoritySnapshot | null;
  change: { domainAuthority: number | null; linkingRootDomains: number | null };
  totalDomains: number;
  linkingDomains: SeoLinkingDomain[];
  toxicDomains: SeoLinkingDomain[];
  newDomains: SeoLinkingDomain[];
  lostDomains: Array<{
    domain: string;
    sources: SeoBacklinkSourceKey[];
    domainRating: number | null;
  }>;
  ahrefs: SeoAhrefs;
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
    brandTerms: string[];
    priorityPages: string[];
  };
  measurement: {
    gscConfigured: boolean;
    gscProperty: string;
    indexNowConfigured: boolean;
    ga4Configured: boolean;
    ga4PropertyId: string | null;
    pageSpeedConfigured?: boolean;
    mozConfigured?: boolean;
    bingConfigured?: boolean;
    ahrefsConfigured?: boolean;
    ahrefsPlan?: "free" | "paid";
    gtmContainer: string;
  };
  ranges: {
    thisWeek: { start: string; end: string };
    lastWeek: { start: string; end: string };
    days28: { start: string; end: string };
    prev28: { start: string; end: string };
  };
  rag: {
    status: SeoRagStatus;
    reasons: string[];
    alerts: string[];
    lowVolume: boolean;
    /** Non-brand clicks WoW. */
    clicksDeltaPct: number | null;
    totalClicksDeltaPct: number | null;
  };
  kpis: {
    thisWeek: SeoGrowthKpis;
    lastWeek: SeoGrowthKpis;
    days28: SeoGrowthKpis;
    prev28: SeoGrowthKpis;
    brand: { thisWeek: SeoGrowthKpis; lastWeek: SeoGrowthKpis };
    nonBrand: { thisWeek: SeoGrowthKpis; lastWeek: SeoGrowthKpis };
    brandSplitSource?: "gsc" | "terms" | string;
    change: Record<
      | "clicks"
      | "impressions"
      | "ctr"
      | "position"
      | "nonBrandClicks"
      | "brandClicks"
      | "clicks28"
      | "impressions28",
      number | null
    >;
    note: string;
  };
  gainedPages: SeoPageMover[];
  droppedPages: SeoPageMover[];
  dailySeries?: Array<{
    day: string;
    clicks: number;
    impressions: number;
    ctr: number;
    position: number | null;
  }>;
  crawlHealth?: SeoCrawlHealth;
  leads?: {
    total: number;
    totalPrev: number;
    bySource: Array<{
      source: string;
      label: string;
      count: number;
      countPrev: number;
    }>;
    byCountry: Array<{
      country: string;
      count: number;
      countPrev: number;
    }>;
  };
  queryMovers: {
    grown: SeoQueryMover[];
    dropped: SeoQueryMover[];
    new: SeoQueryMover[];
    lost: SeoQueryMover[];
  };
  quickWins: Array<{
    query: string;
    page: string;
    impressions: number;
    clicks: number;
    ctr: number;
    position: number;
    change: string;
  }>;
  strikingDistance?: Array<{
    query: string;
    page: string;
    impressions: number;
    clicks: number;
    ctr: number;
    position: number;
  }>;
  contentDecay?: Array<{
    slug: string;
    title: string;
    url: string;
    clicks28: number;
    clicksPrev28: number;
    dropPct: number | null;
    stale: boolean;
    reason: string;
  }>;
  lowCtr: Array<{
    query: string;
    page: string;
    impressions: number;
    ctr: number;
    peerCtr: number;
    position: number;
    title: string;
    meta: string;
  }>;
  segments: {
    device: { rows: SeoSegmentRow[]; hasData: boolean };
    country: { rows: SeoSegmentRow[]; hasData: boolean };
    market?: { rows: SeoSegmentRow[]; hasData: boolean; nonBranded?: boolean };
  };
  inspections: SeoUrlInspection[];
  indexInventory?: SeoUrlInspection[];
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
    hasData: boolean;
    channel: string;
    thisWeek: SeoGa4Kpis;
    lastWeek: SeoGa4Kpis;
    days28: SeoGa4Kpis;
    prev28: SeoGa4Kpis;
    change: Record<keyof Omit<SeoGa4Kpis, "days">, number | null>;
    landings: Array<{
      path: string;
      thisWeek: SeoGa4Counts & { engagementRate: number };
      lastWeek: SeoGa4Counts & { engagementRate: number };
      sessionsDeltaPct: number | null;
    }>;
    landingsNoConversion: Array<{
      path: string;
      thisWeek: SeoGa4Counts & { engagementRate: number };
      lastWeek: SeoGa4Counts & { engagementRate: number };
      sessionsDeltaPct: number | null;
    }>;
    aiReferrals: Array<{
      source: string;
      thisWeek: SeoGa4Counts;
      lastWeek: SeoGa4Counts;
      sessionsDeltaPct: number | null;
    }>;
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
  authority?: SeoAuthority;
  sources: {
    gsc: SeoSyncSource;
    ga4: SeoSyncSource;
    moz?: SeoSyncSource;
    bing?: SeoSyncSource;
    ahrefs?: SeoSyncSource;
    ahrefsApi?: SeoSyncSource;
  };
  synced: { kind: string; status: string; message: string; createdAt: string } | null;
  digestNotes?: string;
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
  brandTerms: string[];
  priorityPages: string[];
};

export async function fetchSeoGrowthReport() {
  return apiRequest<{ report: SeoGrowthReport }>("/api/super-admin/seo-growth.php?action=report");
}

export async function syncSeoGrowthAll() {
  return apiRequest<{
    gsc: unknown;
    ga4: unknown;
    report: SeoGrowthReport;
  }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "syncAll" },
    // GSC + GA4 + PageSpeed + backlink sources can exceed the default 12s client timeout.
    timeoutMs: 180_000,
  });
}

export async function syncSeoGrowthBing() {
  return apiRequest<{ sync: unknown; report: SeoGrowthReport }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "syncBing", force: true },
    timeoutMs: 90_000,
  });
}

export async function syncSeoGrowthAhrefs() {
  return apiRequest<{ sync: unknown; report: SeoGrowthReport }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "syncAhrefs", force: true },
    timeoutMs: 180_000,
  });
}

export async function testAhrefsConnection() {
  return apiRequest<{
    test: {
      ok: boolean;
      error: string | null;
      target: string;
      domainRating: number | null;
      plan: string;
      limits: { subscription: string; unitsUsed: number | null; unitsLimit: number | null } | null;
      limitsError: string | null;
    };
  }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "testAhrefs" },
    timeoutMs: 60_000,
  });
}

export async function importAhrefsBacklinks(payload: {
  fileBase64: string;
  domainRating?: number;
}) {
  return apiRequest<{
    import: { kind: string; domains: number; links: number };
    report: SeoGrowthReport;
  }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "importAhrefs", ...payload },
    timeoutMs: 90_000,
  });
}

export type SeoDigestReportType = "daily" | "weekly" | "total" | "custom" | "evening";

export async function sendSeoGrowthDigest(opts?: {
  reportType?: SeoDigestReportType;
  startDate?: string;
  endDate?: string;
  notes?: string;
}) {
  return apiRequest<{
    digest: {
      cadence?: SeoDigestReportType;
      sent: number;
      whatsapp?: { ok: boolean; status?: string | null; error?: string | null } | null;
      rag?: string;
      subject?: string;
    };
  }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: {
      action: "sendDigest",
      reportType: opts?.reportType ?? "weekly",
      ...(opts?.startDate ? { startDate: opts.startDate } : {}),
      ...(opts?.endDate ? { endDate: opts.endDate } : {}),
      ...(opts?.notes !== undefined ? { notes: opts.notes } : {}),
    },
    timeoutMs: 120_000,
  });
}

export async function fetchSeoKeywords() {
  return apiRequest<{ keywords: SeoKeyword[] }>("/api/super-admin/seo-growth.php?action=keywords");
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
  return apiRequest<{ sites: SeoGrowthSite[] }>("/api/super-admin/seo-growth.php?action=sites");
}

export async function saveSeoGrowthSite(
  payload: Partial<SeoGrowthSite> & {
    siteKey: string;
    siteOrigin: string;
  },
) {
  return apiRequest<{ site: SeoGrowthSite }>("/api/super-admin/seo-growth.php", {
    method: "POST",
    body: { action: "saveSite", ...payload },
  });
}
