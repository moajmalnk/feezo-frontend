import "@/file-routes";
import { Fragment, useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Loader2,
  Mail,
  Plus,
  RefreshCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api/client";
import {
  fetchSeoCompetitors,
  fetchSeoGrowthReport,
  fetchSeoGrowthSites,
  fetchSeoKeywordBrief,
  fetchSeoKeywords,
  saveSeoCompetitor,
  saveSeoGrowthSite,
  saveSeoKeyword,
  sendSeoGrowthDigest,
  syncSeoGrowthAll,
  updateSeoSuggestionStatus,
  type SeoCompetitor,
  type SeoGrowthReport,
  type SeoGrowthSite,
  type SeoKeyword,
  type SeoKeywordBrief,
} from "@/lib/api/seo-growth";
import {
  GROWTH_TAB_GUIDANCE,
  GrowthFixTip,
  MEASUREMENT_FIX,
  competitorRowGuidance,
  keywordRowGuidance,
  moverGuidance,
  ragReasonGuidance,
  siteRowGuidance,
} from "@/components/admin/blogs/blogSeoGrowthGuidance";
import { blogAdminPathId } from "@/lib/api/blogs";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type GrowthTab = "overview" | "keywords" | "suggestions" | "competitors" | "sites";

export const GROWTH_TABS: { id: GrowthTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "keywords", label: "Keywords" },
  { id: "suggestions", label: "Suggestions" },
  { id: "competitors", label: "Competitors" },
  { id: "sites", label: "Sites" },
];

export function isGrowthTab(value: string): value is GrowthTab {
  return GROWTH_TABS.some((t) => t.id === value);
}

function ragTone(status: string) {
  switch (status) {
    case "green":
      return "border-emerald-200 bg-emerald-50 text-emerald-900";
    case "red":
      return "border-red-200 bg-red-50 text-red-900";
    default:
      return "border-amber-200 bg-amber-50 text-amber-950";
  }
}

function pct(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}

export function BlogSeoGrowthView({ tab }: { tab: GrowthTab }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<SeoGrowthReport | null>(null);
  const [keywords, setKeywords] = useState<SeoKeyword[]>([]);
  const [competitors, setCompetitors] = useState<SeoCompetitor[]>([]);
  const [sites, setSites] = useState<SeoGrowthSite[]>([]);
  const [brief, setBrief] = useState<SeoKeywordBrief | null>(null);
  const [kwForm, setKwForm] = useState({ keyword: "", cluster: "general", priority: "2" });
  const [compForm, setCompForm] = useState({ domain: "", label: "", notes: "" });
  const [siteForm, setSiteForm] = useState({
    siteKey: "",
    label: "",
    siteOrigin: "https://",
    gscProperty: "",
    ga4PropertyId: "",
    tenantId: "",
    isPrimary: false,
  });

  const loadReport = useCallback(async () => {
    const res = await fetchSeoGrowthReport();
    setReport(res.report);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [r, k, c, s] = await Promise.all([
        fetchSeoGrowthReport(),
        fetchSeoKeywords(),
        fetchSeoCompetitors(),
        fetchSeoGrowthSites(),
      ]);
      setReport(r.report);
      setKeywords(k.keywords);
      setCompetitors(c.competitors);
      setSites(s.sites);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to load SEO Growth");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const onSync = async () => {
    setBusy(true);
    try {
      const res = await syncSeoGrowthAll();
      setReport(res.report);
      toast.success("GSC (+ GA4 if configured) synced");
      const k = await fetchSeoKeywords();
      setKeywords(k.keywords);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  };

  const onDigest = async () => {
    setBusy(true);
    try {
      const res = await sendSeoGrowthDigest();
      toast.success(
        res.digest.sent > 0
          ? `Digest emailed (${res.digest.sent})`
          : "No digest sent — add alert emails in SEO Checks settings",
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Digest failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !report) {
    return (
      <div className="space-y-4 p-4 sm:p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 pb-24 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-2 flex flex-wrap gap-2">
            <Button asChild size="sm" variant="ghost" className="h-8 rounded-full px-2">
              <Link to="/super-admin/blogs">
                <ArrowLeft className="mr-1 h-3.5 w-3.5" />
                Blogs
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="h-8 rounded-full">
              <Link to="/super-admin/blogs/seo">SEO Checks</Link>
            </Button>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-black sm:text-3xl">
            SEO Growth
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-black/55">
            Weekly RAG status, keyword map, actionable fixes, and AEO-ready briefs for Feezo.app
            — tenant sites can be added under Sites when ready.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={busy}
            onClick={() => void onDigest()}
          >
            {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Mail className="mr-1.5 h-4 w-4" />}
            Send digest
          </Button>
          <Button
            type="button"
            className="rounded-full bg-[#0F766E] text-white hover:bg-[#0d6a63]"
            disabled={busy}
            onClick={() => void onSync()}
          >
            {busy ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCcw className="mr-1.5 h-4 w-4" />
            )}
            Sync GSC / GA4
          </Button>
        </div>
      </div>

      {report ? (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-black/50">
          <MeasurementChip
            label="GSC"
            ok={report.measurement.gscConfigured}
            okText="connected"
            badText="missing SA JSON"
            guide={MEASUREMENT_FIX.gsc}
          />
          <span>·</span>
          <MeasurementChip
            label="IndexNow"
            ok={report.measurement.indexNowConfigured}
            okText="set"
            badText="missing key"
            guide={MEASUREMENT_FIX.indexNow}
          />
          <span>·</span>
          <MeasurementChip
            label="GA4"
            ok={report.measurement.ga4Configured}
            okText={report.measurement.ga4PropertyId || "set"}
            badText="set GA4_PROPERTY_ID"
            guide={MEASUREMENT_FIX.ga4}
          />
          <span>·</span>
          <MeasurementChip
            label="PageSpeed"
            ok={Boolean(report.measurement.pageSpeedConfigured)}
            okText="API key set"
            badText="set PAGESPEED_API_KEY"
            guide={MEASUREMENT_FIX.pageSpeed}
          />
          {report.synced ? (
            <>
              <span>·</span>
              <span>
                Last sync: {report.synced.status} · {new Date(report.synced.createdAt).toLocaleString()}
              </span>
            </>
          ) : null}
          <span className="text-black/35">· click a status for Where / How / Tip</span>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5 border-b border-[#EFEFEF] pb-2">
        {GROWTH_TABS.map((t) => {
          const href = `/super-admin/blogs/growth/${t.id}`;
          return (
            <Link
              key={t.id}
              // routeTree.gen.ts is @ts-nocheck — typed `to` lags nested growth tabs
              to={href as never}
              className={cn(
                "rounded-full px-3 py-1.5 text-[12px] font-semibold transition",
                tab === t.id
                  ? "bg-black text-white"
                  : "bg-black/[0.04] text-black/60 hover:bg-black/[0.07]",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </div>

      {tab === "overview" && report ? (
        <div className="space-y-4">
          <GrowthFixTip {...GROWTH_TAB_GUIDANCE.overview} />
          <div
            className={cn(
              "rounded-2xl border px-4 py-4 shadow-[0_12px_40px_-28px_rgba(0,0,0,0.35)]",
              ragTone(report.rag.status),
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide opacity-70">
                  Feezo.app · this week
                </p>
                <p className="mt-1 text-2xl font-semibold uppercase tracking-tight">
                  Status: {report.rag.status}
                </p>
              </div>
              <Badge variant="outline" className={cn("rounded-full capitalize", ragTone(report.rag.status))}>
                Clicks {pct(report.rag.clicksDeltaPct)} WoW
              </Badge>
            </div>
            <ul className="mt-3 space-y-3">
              {report.rag.reasons.map((r) => {
                const g = ragReasonGuidance(r);
                return (
                  <li key={r} className="list-none">
                    <p className="text-[13px] font-medium">{r}</p>
                    <GrowthFixTip where={g.where} how={g.how} tip={g.tip} className="mt-1.5" />
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[11px] opacity-70">
              {report.ranges.thisWeek.start} → {report.ranges.thisWeek.end} vs{" "}
              {report.ranges.lastWeek.start} → {report.ranges.lastWeek.end}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Clicks (TW)",
                value: report.kpis.thisWeek.clicks,
                sub: `LW ${report.kpis.lastWeek.clicks}`,
              },
              {
                label: "Impressions (TW)",
                value: report.kpis.thisWeek.impressions,
                sub: `LW ${report.kpis.lastWeek.impressions}`,
              },
              {
                label: "28-day clicks",
                value: report.kpis.days28.clicks,
                sub: `${report.kpis.days28.impressions} impr`,
              },
              {
                label: "GA4 sessions (TW)",
                value: report.ga4.sessions,
                sub: `${report.ga4.keyEvents} key events`,
              },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-[#E5E5E5] bg-white px-4 py-3 shadow-[0_12px_40px_-28px_rgba(0,0,0,0.35)]"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
                  {card.label}
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-black">{card.value}</p>
                <p className="text-[11px] text-black/45">{card.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <MoversCard title="Pages gaining clicks" rows={report.gainedPages} positive />
            <MoversCard title="Pages losing clicks" rows={report.droppedPages} positive={false} />
          </div>

          <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
            <h2 className="text-sm font-semibold text-black">Top 3 actions this week</h2>
            <GrowthFixTip {...GROWTH_TAB_GUIDANCE.suggestions} className="mt-2" />
            <ol className="mt-3 space-y-3">
              {report.topActions.length === 0 ? (
                <li className="text-sm text-black/45">
                  No open suggestions yet — run Sync after GSC credentials are on production.
                </li>
              ) : (
                report.topActions.map((a, i) => (
                  <li key={a.id} className="rounded-xl border border-[#EFEFEF] bg-white px-3 py-2.5">
                    <p className="text-[12px] font-semibold text-black">
                      {i + 1}. {a.title}
                    </p>
                    {a.reason ? (
                      <p className="mt-1 text-[12px] text-black/55">{a.reason}</p>
                    ) : null}
                    <GrowthFixTip
                      where={a.whereFix}
                      how={a.howFix}
                      tip="Mark Done on Suggestions after you ship the fix, then Sync."
                    >
                      {a.blogId ? (
                        <Button asChild size="sm" variant="outline" className="h-7 rounded-full text-[11px]">
                          <Link
                            to="/super-admin/blogs/$blogId"
                            params={{ blogId: blogAdminPathId({ id: a.blogId }) }}
                          >
                            Update post
                          </Link>
                        </Button>
                      ) : null}
                    </GrowthFixTip>
                  </li>
                ))
              )}
            </ol>
          </div>

          {report.ga4.topLandings.length > 0 ? (
            <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
              <h2 className="text-sm font-semibold">GA4 top landings (conversion loop)</h2>
              <ul className="mt-2 divide-y divide-[#F1F1F1] text-sm">
                {report.ga4.topLandings.slice(0, 8).map((l) => (
                  <li key={l.path} className="flex justify-between gap-3 py-2">
                    <span className="truncate text-black/70">{l.path}</span>
                    <span className="shrink-0 tabular-nums text-black/50">
                      {l.sessions} sess · {l.keyEvents} key
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Automated speed grades (mobile PSI)</h2>
              {report.pagespeed ? (
                <Badge
                  variant="outline"
                  className={cn(
                    "rounded-full capitalize",
                    report.pagespeed.grade === "good"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : report.pagespeed.grade === "poor"
                        ? "border-red-200 bg-red-50 text-red-900"
                        : "border-amber-200 bg-amber-50 text-amber-950",
                  )}
                >
                  Avg {report.pagespeed.averagePerformance ?? "—"} ·{" "}
                  {(report.pagespeed.grade || "unknown").replace("_", " ")}
                </Badge>
              ) : null}
            </div>
            {!report.pagespeed?.configured ? (
              <GrowthFixTip {...MEASUREMENT_FIX.pageSpeed} className="mt-2" />
            ) : report.pagespeed.pages.length === 0 ? (
              <GrowthFixTip
                className="mt-2"
                where="Growth → Sync GSC / GA4"
                how="Click Sync — PageSpeed runs with GSC/GA4 and stores mobile grades for top URLs."
                tip="First sync can take a minute; grades appear here afterward."
              />
            ) : (
              <ul className="mt-3 divide-y divide-[#F1F1F1] text-sm">
                {report.pagespeed.pages.map((p) => (
                  <li key={p.page} className="py-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-black/80">
                          {p.page.replace(/^https?:\/\//, "")}
                        </p>
                        <p className="text-[11px] text-black/45">
                          LCP {p.lcpMs != null ? `${p.lcpMs}ms` : "—"} · CLS{" "}
                          {p.cls != null ? p.cls : "—"} · SEO {p.seoScore ?? "—"} · a11y{" "}
                          {p.accessibility ?? "—"}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums",
                          p.grade === "good"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                            : p.grade === "poor"
                              ? "border-red-200 bg-red-50 text-red-900"
                              : "border-amber-200 bg-amber-50 text-amber-950",
                        )}
                      >
                        {p.performance ?? "—"} {p.grade.replace("_", " ")}
                      </span>
                    </div>
                    <GrowthFixTip
                      where={
                        p.blogId
                          ? "Editor → Content / theme assets · hosting CDN · Update post"
                          : "Frontend bundle · images · Hostinger / CDN for this URL"
                      }
                      how={
                        p.opportunities[0]
                          ? `${p.opportunities[0].title} (est. ~${p.opportunities[0].savingsMs}ms). Ship the fix, redeploy, Sync again.`
                          : "Improve LCP (hero image/JS) and CLS (reserve media space); re-Sync to refresh the grade."
                      }
                      tip={
                        p.grade === "good"
                          ? "Keep monitoring after big frontend deploys."
                          : "Prioritize LCP under ~2.5s and CLS under 0.1 for Core Web Vitals."
                      }
                    >
                      {p.blogId ? (
                        <Button asChild size="sm" variant="outline" className="h-7 rounded-full text-[11px]">
                          <Link
                            to="/super-admin/blogs/$blogId"
                            params={{ blogId: blogAdminPathId({ id: p.blogId }) }}
                          >
                            Update post
                          </Link>
                        </Button>
                      ) : null}
                    </GrowthFixTip>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}

      {tab === "keywords" ? (
        <div className="space-y-4">
          <GrowthFixTip {...GROWTH_TAB_GUIDANCE.keywords} />
          <form
            className="grid gap-2 rounded-2xl border border-[#E5E5E5] bg-white p-4 sm:grid-cols-[1fr_140px_80px_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              void (async () => {
                try {
                  await saveSeoKeyword({
                    keyword: kwForm.keyword,
                    cluster: kwForm.cluster,
                    priority: Number(kwForm.priority) || 3,
                  });
                  toast.success("Keyword saved");
                  setKwForm({ keyword: "", cluster: "general", priority: "2" });
                  const k = await fetchSeoKeywords();
                  setKeywords(k.keywords);
                } catch (err) {
                  toast.error(err instanceof ApiError ? err.message : "Save failed");
                }
              })();
            }}
          >
            <div>
              <Label className="text-[11px]">Keyword</Label>
              <Input
                value={kwForm.keyword}
                onChange={(e) => setKwForm((f) => ({ ...f, keyword: e.target.value }))}
                placeholder="school fee management software"
                required
              />
            </div>
            <div>
              <Label className="text-[11px]">Cluster</Label>
              <Input
                value={kwForm.cluster}
                onChange={(e) => setKwForm((f) => ({ ...f, cluster: e.target.value }))}
              />
            </div>
            <div>
              <Label className="text-[11px]">Priority</Label>
              <Input
                value={kwForm.priority}
                onChange={(e) => setKwForm((f) => ({ ...f, priority: e.target.value }))}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full rounded-full">
                <Plus className="mr-1 h-4 w-4" />
                Add
              </Button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-[#E5E5E5] bg-white">
            <table className="min-w-[900px] w-full text-left text-sm">
              <thead className="border-b bg-[#FAFAFA] text-[11px] uppercase text-black/45">
                <tr>
                  <th className="px-3 py-2">Keyword</th>
                  <th className="px-3 py-2">Cluster</th>
                  <th className="px-3 py-2">Stage</th>
                  <th className="px-3 py-2">Pos</th>
                  <th className="px-3 py-2">Clicks</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {keywords.map((k) => {
                  const related = report?.suggestions.find((s) => {
                    const q = (s.queryText || "").toLowerCase();
                    const title = s.title.toLowerCase();
                    const kw = k.keyword.toLowerCase();
                    return (q && q.includes(kw)) || title.includes(kw);
                  });
                  const tip = keywordRowGuidance(
                    k.stage,
                    k.lastPosition != null || k.lastClicks != null,
                    k.keyword,
                    related?.title ?? null,
                  );
                  return (
                    <Fragment key={k.id}>
                      <tr className="border-b border-[#F1F1F1]">
                        <td className="px-3 py-2.5 font-medium">{k.keyword}</td>
                        <td className="px-3 py-2.5 text-black/55">{k.cluster}</td>
                        <td className="px-3 py-2.5">
                          <Select
                            value={k.stage}
                            onValueChange={(stage) => {
                              void (async () => {
                                await saveSeoKeyword({ ...k, stage });
                                const res = await fetchSeoKeywords();
                                setKeywords(res.keywords);
                              })();
                            }}
                          >
                            <SelectTrigger className="h-8 w-[110px] rounded-full border-[#E5E5E5] bg-white px-3 text-xs shadow-none">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {["plan", "draft", "live", "refresh"].map((s) => (
                                <SelectItem key={s} value={s} className="text-xs">
                                  {s}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-black/55">
                          {k.lastPosition != null ? k.lastPosition.toFixed(1) : "—"}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-black/55">
                          {k.lastClicks ?? "—"}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 rounded-full text-[11px]"
                              onClick={() => {
                                void (async () => {
                                  try {
                                    const b = await fetchSeoKeywordBrief(k.id);
                                    setBrief(b);
                                  } catch (err) {
                                    toast.error(
                                      err instanceof ApiError ? err.message : "Brief failed",
                                    );
                                  }
                                })();
                              }}
                            >
                              <Sparkles className="mr-1 h-3 w-3" />
                              Brief
                            </Button>
                            <Button asChild size="sm" variant="ghost" className="h-7 rounded-full text-[11px]">
                              <Link
                                to="/super-admin/blogs/new"
                                search={{
                                  briefKeywordId: String(k.id),
                                  title: k.keyword,
                                  focusKeyword: k.keyword,
                                }}
                              >
                                <Target className="mr-1 h-3 w-3" />
                                Write
                              </Link>
                            </Button>
                          </div>
                        </td>
                      </tr>
                      <tr className="border-b border-[#F1F1F1] last:border-0 bg-[#FAFAFA]/80">
                        <td colSpan={6} className="px-3 pb-3 pt-0">
                          <GrowthFixTip
                            where={tip.where}
                            how={tip.how}
                            tip={tip.tip}
                            className="mt-0"
                          >
                            {related?.blogId ? (
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="h-7 rounded-full text-[11px]"
                              >
                                <Link
                                  to="/super-admin/blogs/$blogId"
                                  params={{
                                    blogId: blogAdminPathId({ id: related.blogId }),
                                  }}
                                >
                                  Update related post
                                </Link>
                              </Button>
                            ) : related ? (
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="h-7 rounded-full text-[11px]"
                              >
                                <Link to={"/super-admin/blogs/growth/suggestions" as never}>
                                  Open suggestion
                                </Link>
                              </Button>
                            ) : null}
                          </GrowthFixTip>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {brief ? (
            <div className="rounded-2xl border border-[#0F766E]/25 bg-[#F0FDFA] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F766E]">
                  Content brief · {brief.keyword}
                </h3>
                <Button
                  asChild
                  size="sm"
                  className="rounded-full bg-[#0F766E] text-white hover:bg-[#0d6a63]"
                >
                  <Link
                    to="/super-admin/blogs/new"
                    search={{
                      briefKeywordId: String(brief.keywordId),
                      title: brief.brief.title,
                      slug: brief.brief.slug,
                      focusKeyword: brief.brief.focusKeyword,
                      metaTitle: brief.brief.metaTitle,
                      metaDescription: brief.brief.metaDescription,
                      excerpt: brief.brief.excerpt,
                    }}
                  >
                    Open editor with SEO fields
                  </Link>
                </Button>
              </div>
              <p className="mt-2 text-[12px] text-black/70">{brief.brief.metaDescription}</p>
              <p className="mt-3 text-[11px] font-semibold uppercase text-[#0F766E]">H2 outline</p>
              <ul className="mt-1 list-disc pl-5 text-[13px] text-black/75">
                {brief.brief.h2s.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] font-semibold uppercase text-[#0F766E]">AEO tips</p>
              <ul className="mt-1 list-disc pl-5 text-[13px] text-black/75">
                {brief.brief.aeoTips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] font-semibold uppercase text-[#0F766E]">FAQ seeds</p>
              <ul className="mt-1 space-y-2 text-[13px]">
                {brief.brief.faqs.map((f) => (
                  <li key={f.question} className="rounded-lg bg-white/80 px-3 py-2">
                    <strong>{f.question}</strong>
                    <p className="text-black/65">{f.answer}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "suggestions" && report ? (
        <div className="space-y-3">
          <GrowthFixTip {...GROWTH_TAB_GUIDANCE.suggestions} />
          {report.suggestions.length === 0 ? (
            <GrowthFixTip
              where="Growth → Sync GSC / GA4"
              how="Sync to rebuild suggestions from GSC movers, zero-click queries, and SEO Checks fails."
              tip="Empty list after sync usually means no thresholds were hit this week — keep publishing cluster posts."
            />
          ) : (
            report.suggestions.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-[#E5E5E5] bg-white px-4 py-3 shadow-[0_12px_40px_-28px_rgba(0,0,0,0.3)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "rounded-full capitalize",
                        s.severity === "red"
                          ? "border-red-200 bg-red-50 text-red-800"
                          : "border-amber-200 bg-amber-50 text-amber-900",
                      )}
                    >
                      {s.severity} · {s.kind}
                    </Badge>
                    <p className="mt-2 text-sm font-semibold text-black">{s.title}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 rounded-full text-[11px]"
                      onClick={() => {
                        void updateSeoSuggestionStatus(s.id, "done").then(() => loadReport());
                      }}
                    >
                      Done
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 rounded-full text-[11px]"
                      onClick={() => {
                        void updateSeoSuggestionStatus(s.id, "dismissed").then(() => loadReport());
                      }}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
                <p className="mt-2 text-[12px] text-black/60">{s.reason}</p>
                <GrowthFixTip
                  where={s.whereFix}
                  how={s.howFix}
                  tip={
                    s.pageUrl
                      ? `Page: ${s.pageUrl.replace(/^https?:\/\//, "")}`
                      : s.queryText
                        ? `Query: ${s.queryText}`
                        : "Ship the fix, mark Done, then Sync to refresh RAG."
                  }
                >
                  {s.blogId ? (
                    <Button asChild size="sm" variant="outline" className="h-7 rounded-full text-[11px]">
                      <Link
                        to="/super-admin/blogs/$blogId"
                        params={{ blogId: blogAdminPathId({ id: s.blogId }) }}
                      >
                        Update post
                      </Link>
                    </Button>
                  ) : null}
                </GrowthFixTip>
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === "competitors" ? (
        <div className="space-y-4">
          <GrowthFixTip {...GROWTH_TAB_GUIDANCE.competitors} />
          <form
            className="grid gap-2 rounded-2xl border border-[#E5E5E5] bg-white p-4 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              void (async () => {
                try {
                  await saveSeoCompetitor(compForm);
                  toast.success("Competitor saved");
                  setCompForm({ domain: "", label: "", notes: "" });
                  const c = await fetchSeoCompetitors();
                  setCompetitors(c.competitors);
                } catch (err) {
                  toast.error(err instanceof ApiError ? err.message : "Save failed");
                }
              })();
            }}
          >
            <div>
              <Label className="text-[11px]">Domain</Label>
              <Input
                required
                value={compForm.domain}
                onChange={(e) => setCompForm((f) => ({ ...f, domain: e.target.value }))}
                placeholder="competitor.com"
              />
            </div>
            <div>
              <Label className="text-[11px]">Label</Label>
              <Input
                value={compForm.label}
                onChange={(e) => setCompForm((f) => ({ ...f, label: e.target.value }))}
              />
            </div>
            <div>
              <Label className="text-[11px]">Notes</Label>
              <Input
                value={compForm.notes}
                onChange={(e) => setCompForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" className="rounded-full">
                Add competitor
              </Button>
            </div>
          </form>
          <ul className="divide-y divide-[#F1F1F1] rounded-2xl border border-[#E5E5E5] bg-white">
            {competitors.map((c) => {
              const tip = competitorRowGuidance(c.domain, c.label, c.notes);
              return (
                <li key={c.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-black">{c.label || c.domain}</p>
                      <a
                        href={`https://${c.domain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-emerald-800 hover:underline"
                      >
                        {c.domain}
                      </a>
                      {c.notes ? (
                        <p className="mt-1 text-[12px] text-black/55">{c.notes}</p>
                      ) : null}
                    </div>
                    <Button asChild size="sm" variant="outline" className="h-7 rounded-full text-[11px]">
                      <a href={`https://${c.domain}`} target="_blank" rel="noreferrer">
                        Open site
                      </a>
                    </Button>
                  </div>
                  <GrowthFixTip
                    where={tip.where}
                    how={tip.how}
                    tip={tip.tip}
                    className="mt-2"
                  >
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-7 rounded-full text-[11px]"
                    >
                      <Link to={"/super-admin/blogs/growth/keywords" as never}>
                        Add gap keyword
                      </Link>
                    </Button>
                  </GrowthFixTip>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {tab === "sites" ? (
        <div className="space-y-4">
          <GrowthFixTip {...GROWTH_TAB_GUIDANCE.sites} />
          <form
            className="grid gap-2 rounded-2xl border border-[#E5E5E5] bg-white p-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              void (async () => {
                try {
                  await saveSeoGrowthSite({
                    siteKey: siteForm.siteKey,
                    label: siteForm.label || siteForm.siteKey,
                    siteOrigin: siteForm.siteOrigin,
                    gscProperty: siteForm.gscProperty || null,
                    ga4PropertyId: siteForm.ga4PropertyId || null,
                    tenantId: siteForm.tenantId ? Number(siteForm.tenantId) : null,
                    isPrimary: siteForm.isPrimary,
                  });
                  toast.success("Site saved");
                  const s = await fetchSeoGrowthSites();
                  setSites(s.sites);
                } catch (err) {
                  toast.error(err instanceof ApiError ? err.message : "Save failed");
                }
              })();
            }}
          >
            <div>
              <Label className="text-[11px]">Site key</Label>
              <Input
                required
                value={siteForm.siteKey}
                onChange={(e) => setSiteForm((f) => ({ ...f, siteKey: e.target.value }))}
                placeholder="tenant_acme"
              />
            </div>
            <div>
              <Label className="text-[11px]">Label</Label>
              <Input
                value={siteForm.label}
                onChange={(e) => setSiteForm((f) => ({ ...f, label: e.target.value }))}
              />
            </div>
            <div>
              <Label className="text-[11px]">Origin</Label>
              <Input
                required
                value={siteForm.siteOrigin}
                onChange={(e) => setSiteForm((f) => ({ ...f, siteOrigin: e.target.value }))}
              />
            </div>
            <div>
              <Label className="text-[11px]">GSC property</Label>
              <Input
                value={siteForm.gscProperty}
                onChange={(e) => setSiteForm((f) => ({ ...f, gscProperty: e.target.value }))}
                placeholder="sc-domain:example.com"
              />
            </div>
            <div>
              <Label className="text-[11px]">GA4 property ID</Label>
              <Input
                value={siteForm.ga4PropertyId}
                onChange={(e) => setSiteForm((f) => ({ ...f, ga4PropertyId: e.target.value }))}
              />
            </div>
            <div>
              <Label className="text-[11px]">Tenant ID (optional)</Label>
              <Input
                value={siteForm.tenantId}
                onChange={(e) => setSiteForm((f) => ({ ...f, tenantId: e.target.value }))}
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[11px]">Notes / primary</Label>
              <Textarea
                className="mb-2"
                placeholder="Optional notes for operators"
                rows={2}
                readOnly
                value="Use Sync on Overview for the primary site. Tenant GSC properties can be filled when public sites launch."
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={siteForm.isPrimary}
                  onChange={(e) => setSiteForm((f) => ({ ...f, isPrimary: e.target.checked }))}
                />
                Set as primary
              </label>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" className="rounded-full">
                Save site
              </Button>
            </div>
          </form>
          <ul className="divide-y rounded-2xl border border-[#E5E5E5] bg-white">
            {sites.map((s) => {
              const tip = siteRowGuidance(s);
              return (
                <li key={s.id} className="px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong>{s.label}</strong>
                        {s.isPrimary ? (
                          <Badge variant="outline" className="rounded-full text-[10px]">
                            primary
                          </Badge>
                        ) : null}
                        {s.tenantId ? (
                          <span className="text-[11px] text-black/45">tenant #{s.tenantId}</span>
                        ) : null}
                      </div>
                      <p className="text-xs text-black/55">
                        {s.siteKey} · {s.siteOrigin}
                      </p>
                      <p className="text-[11px] text-black/40">
                        GSC {s.gscProperty || "—"} · GA4 {s.ga4PropertyId || "—"}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline" className="h-7 rounded-full text-[11px]">
                      <a href={s.siteOrigin} target="_blank" rel="noreferrer">
                        Open origin
                      </a>
                    </Button>
                  </div>
                  <GrowthFixTip
                    where={tip.where}
                    how={tip.how}
                    tip={tip.tip}
                    className="mt-2"
                  >
                    {s.isPrimary ? (
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="h-7 rounded-full text-[11px]"
                      >
                        <Link to={"/super-admin/blogs/growth/overview" as never}>
                          Sync on Overview
                        </Link>
                      </Button>
                    ) : null}
                  </GrowthFixTip>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function MeasurementChip({
  label,
  ok,
  okText,
  badText,
  guide,
}: {
  label: string;
  ok: boolean;
  okText: string;
  badText: string;
  guide: { where: string; how: string; tip: string };
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-transparent px-1.5 py-0.5 text-left hover:border-black/10 hover:bg-black/[0.03]"
        >
          <span>{label}:</span>
          <strong className={ok ? "text-emerald-800" : "text-amber-800"}>
            {ok ? okText : badText}
          </strong>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(92vw,22rem)] border-[#E8E8E8] p-0">
        <GrowthFixTip
          where={guide.where}
          how={guide.how}
          tip={guide.tip}
          className="m-0 rounded-none border-0 bg-white"
        />
      </PopoverContent>
    </Popover>
  );
}

function MoversCard({
  title,
  rows,
  positive,
}: {
  title: string;
  rows: Array<{
    page: string;
    clicksTw: number;
    clicksLw: number;
    clicksDeltaPct?: number | null;
    blogId?: number | null;
  }>;
  positive: boolean;
}) {
  const guide = moverGuidance(positive);
  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
      <h2 className="text-sm font-semibold text-black">{title}</h2>
      <GrowthFixTip {...guide} className="mt-2" />
      <ul className="mt-2 space-y-2">
        {rows.length === 0 ? (
          <li className="text-[12px] text-black/40">No data yet — sync GSC.</li>
        ) : (
          rows.slice(0, 8).map((r) => (
            <li key={r.page} className="flex items-start justify-between gap-2 text-[12px]">
              <div className="min-w-0">
                <p className="truncate font-medium text-black/80">{r.page.replace(/^https?:\/\//, "")}</p>
                <p className="text-black/45">
                  {r.clicksLw} → {r.clicksTw}{" "}
                  <span className={positive ? "text-emerald-700" : "text-red-700"}>
                    ({pct(r.clicksDeltaPct ?? null)})
                  </span>
                </p>
              </div>
              {r.blogId ? (
                <Link
                  to="/super-admin/blogs/$blogId"
                  params={{ blogId: blogAdminPathId({ id: r.blogId }) }}
                  className="shrink-0 text-[11px] text-[#0F766E] hover:underline"
                >
                  Edit
                </Link>
              ) : null}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
