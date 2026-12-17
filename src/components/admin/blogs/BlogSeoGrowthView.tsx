import "@/file-routes";
import { Fragment, useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  Plus,
  RefreshCcw,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ApiError } from "@/lib/api/client";
import {
  fetchSeoCompetitors,
  fetchSeoGrowthReport,
  fetchSeoGrowthSites,
  fetchSeoKeywordBrief,
  fetchSeoKeywords,
  importAhrefsBacklinks,
  saveSeoCompetitor,
  saveSeoGrowthSite,
  saveSeoKeyword,
  sendSeoGrowthDigest,
  syncSeoGrowthAhrefs,
  syncSeoGrowthAll,
  syncSeoGrowthBing,
  testAhrefsConnection,
  updateSeoSuggestionStatus,
  type SeoCompetitor,
  type SeoAhrefs,
  type SeoGrowthReport,
  type SeoUrlInspection,
  type SeoLinkingDomain,
  type SeoGrowthSite,
  type SeoKeyword,
  type SeoKeywordBrief,
  type SeoDigestReportType,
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GROWTH_TABS, type GrowthTab } from "@/components/admin/blogs/growthTabs";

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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<SeoGrowthReport | null>(null);
  const [keywords, setKeywords] = useState<SeoKeyword[]>([]);
  const [competitors, setCompetitors] = useState<SeoCompetitor[]>([]);
  const [sites, setSites] = useState<SeoGrowthSite[]>([]);
  const [brief, setBrief] = useState<SeoKeywordBrief | null>(null);
  const [kwForm, setKwForm] = useState({ keyword: "", cluster: "general", priority: "2" });
  const [compForm, setCompForm] = useState({ domain: "", label: "", notes: "" });
  const [siteForm, setSiteForm] = useState({
    id: 0,
    brandTerms: "",
    priorityPages: "",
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
    setLoadError(null);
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
      const message = err instanceof ApiError ? err.message : "Failed to load SEO Growth";
      setLoadError(message);
      toast.error(message);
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
      toast.success("Synced GSC, GA4, PageSpeed and backlink sources");
      const k = await fetchSeoKeywords();
      setKeywords(k.keywords);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  };

  const [digestOpen, setDigestOpen] = useState(false);
  const [digestType, setDigestType] = useState<SeoDigestReportType>("weekly");
  const [digestStart, setDigestStart] = useState("");
  const [digestEnd, setDigestEnd] = useState("");
  const [digestNotes, setDigestNotes] = useState("");
  const [digestProgress, setDigestProgress] = useState(0);

  const digestStage =
    digestProgress < 30
      ? "Gathering GSC & GA4 metrics…"
      : digestProgress < 60
        ? "Rendering charts & executive PDF…"
        : digestProgress < 85
          ? "Sending email digest…"
          : digestProgress < 100
            ? "Uploading PDF to WhatsApp…"
            : "Report delivered";

  const onDigest = async () => {
    if (digestType === "custom") {
      if (!digestStart || !digestEnd) {
        toast.error("Select both start and end dates for a custom report");
        return;
      }
      if (digestStart > digestEnd) {
        toast.error("Start date must be on or before end date");
        return;
      }
    }
    setBusy(true);
    setDigestProgress(8);
    const timer = window.setInterval(() => {
      setDigestProgress((p) => {
        if (p >= 94) return 94;
        const step = p < 40 ? 9 : p < 75 ? 5 : 2;
        return Math.min(94, p + step);
      });
    }, 240);
    try {
      const res = await sendSeoGrowthDigest({
        reportType: digestType,
        notes: digestNotes,
        ...(digestType === "custom" ? { startDate: digestStart, endDate: digestEnd } : {}),
      });
      window.clearInterval(timer);
      setDigestProgress(100);
      const parts: string[] = [];
      if (res.digest.sent > 0) parts.push(`emailed (${res.digest.sent})`);
      if (res.digest.whatsapp?.ok) parts.push("WhatsApp PDF queued");
      else if (res.digest.whatsapp && !res.digest.whatsapp.ok) {
        parts.push(`WhatsApp failed: ${res.digest.whatsapp.error ?? "error"}`);
      }
      toast.success(
        parts.length > 0
          ? `${digestType[0].toUpperCase()}${digestType.slice(1)} report: ${parts.join(" · ")}`
          : "No digest sent — add alert emails or WhatsApp numbers",
      );
      window.setTimeout(() => {
        setDigestOpen(false);
        setDigestProgress(0);
      }, 350);
    } catch (err) {
      window.clearInterval(timer);
      setDigestProgress(0);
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
            Weekly RAG status, keyword map, actionable fixes, and AEO-ready briefs for Feezo.app —
            tenant sites can be added under Sites when ready.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={busy}
            onClick={() => {
              setDigestNotes(report?.digestNotes ?? "");
              setDigestOpen(true);
            }}
          >
            {busy ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Mail className="mr-1.5 h-4 w-4" />
            )}
            Send digest
          </Button>
          <Dialog open={digestOpen} onOpenChange={setDigestOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Send SEO report</DialogTitle>
                <DialogDescription>
                  Choose which report to email and share as a WhatsApp PDF.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-1">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "total", label: "All-time total", hint: "All-time cumulative" },
                      { id: "weekly", label: "Weekly report", hint: "7-day WoW" },
                      { id: "daily", label: "Daily report", hint: "Latest daily snapshot" },
                      {
                        id: "evening",
                        label: "Evening Impact · 8 PM",
                        hint: "Jubairiya & Ajmal + Jan 1",
                      },
                      { id: "custom", label: "Custom report", hint: "Pick date range" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDigestType(opt.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        digestType === opt.id
                          ? "border-[#0F766E] bg-[#0F766E]/8 ring-1 ring-[#0F766E]"
                          : "border-black/10 hover:border-black/25"
                      }`}
                    >
                      <div className="text-sm font-medium text-black">{opt.label}</div>
                      <div className="text-[11px] text-black/55">{opt.hint}</div>
                    </button>
                  ))}
                </div>
                {digestType === "custom" ? (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <Label className="text-xs">Start date</Label>
                      <DatePicker
                        value={digestStart}
                        onChange={setDigestStart}
                        placeholder="Start date"
                        max={digestEnd || undefined}
                        quickPicks={[
                          {
                            label: "-7d",
                            getDate: (t) =>
                              new Date(t.getFullYear(), t.getMonth(), t.getDate() - 7),
                          },
                          {
                            label: "-30d",
                            getDate: (t) =>
                              new Date(t.getFullYear(), t.getMonth(), t.getDate() - 30),
                          },
                          { label: "Today", getDate: (t) => t },
                        ]}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">End date</Label>
                      <DatePicker
                        value={digestEnd}
                        onChange={setDigestEnd}
                        placeholder="End date"
                        min={digestStart || undefined}
                        align="end"
                        quickPicks={[
                          { label: "Today", getDate: (t) => t },
                          {
                            label: "Yesterday",
                            getDate: (t) =>
                              new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1),
                          },
                        ]}
                      />
                    </div>
                  </div>
                ) : null}
                {digestType !== "evening" ? (
                  <div className="space-y-1 pt-1">
                    <Label className="text-xs">Work done / next plan</Label>
                    <Textarea
                      value={digestNotes}
                      onChange={(e) => setDigestNotes(e.target.value)}
                      placeholder="What was done this period, and what is next."
                      className="min-h-[96px] text-sm"
                    />
                    <p className="text-[11px] text-black/50">
                      Saved with this send. Daily and Monday auto reports reuse the last saved
                      notes.
                    </p>
                  </div>
                ) : null}
              </div>
              {busy || digestProgress > 0 ? (
                <div className="space-y-2 rounded-xl border border-[#0F766E]/20 bg-[#0F766E]/5 px-3.5 py-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-[#0F766E]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {digestStage}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#0F766E]">
                      {digestProgress}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0F766E]/15">
                    <div
                      className="h-full rounded-full bg-[#0F766E] transition-all duration-200 ease-out"
                      style={{ width: `${digestProgress}%` }}
                    />
                  </div>
                </div>
              ) : null}
              <DialogFooter className="justify-center sm:justify-center">
                <Button
                  type="button"
                  className="bg-[#0F766E] px-6 text-white hover:bg-[#0d6a63]"
                  disabled={busy}
                  onClick={() => void onDigest()}
                >
                  {busy ? (
                    <>
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      Sending… {digestProgress}%
                    </>
                  ) : (
                    <>
                      <Mail className="mr-1.5 h-4 w-4" />
                      Send report
                    </>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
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
            Sync all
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
          <span>·</span>
          <MeasurementChip
            label="Moz"
            ok={Boolean(report.measurement.mozConfigured)}
            okText={
              report.authority?.current?.domainAuthority != null
                ? `DA ${report.authority.current.domainAuthority}`
                : "token set"
            }
            badText="set MOZ_API_TOKEN"
            guide={MEASUREMENT_FIX.moz}
          />
          <span>·</span>
          <MeasurementChip
            label="Bing"
            ok={Boolean(report.measurement.bingConfigured)}
            okText={
              report.authority?.sources?.bing?.current
                ? `${report.authority.sources.bing.current.linkingRootDomains ?? 0} domains`
                : "key set"
            }
            badText="set BING_WEBMASTER_API_KEY"
            guide={MEASUREMENT_FIX.bing}
          />
          <span>·</span>
          <MeasurementChip
            label="Ahrefs API"
            ok={Boolean(report.measurement.ahrefsConfigured)}
            okText={
              report.authority?.ahrefs?.domainRating != null
                ? `DR ${report.authority.ahrefs.domainRating} · ${report.measurement.ahrefsPlan ?? "free"}`
                : (report.measurement.ahrefsPlan ?? "free")
            }
            badText="set AHREFS_API_KEY"
            guide={MEASUREMENT_FIX.ahrefsApi}
          />
          {report.synced ? (
            <>
              <span>·</span>
              <span>
                Last sync: {report.synced.status} ·{" "}
                {new Date(report.synced.createdAt).toLocaleString()}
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
              {t.id === "pagespeed" && report?.pagespeed?.averagePerformance != null
                ? `${t.label} (${report.pagespeed.averagePerformance})`
                : t.id === "crawl" &&
                    report?.crawlHealth?.crawlRecency.avgCrawledUrlsPerDay14 != null
                  ? `${t.label} (${report.crawlHealth.crawlRecency.avgCrawledUrlsPerDay14}/d)`
                  : t.label}
            </Link>
          );
        })}
      </div>

      {!loading && loadError && !report ? (
        <div className="rounded-2xl border border-red-200 bg-red-50/80 px-4 py-5 text-sm text-red-950">
          <p className="font-semibold">Could not load the SEO Growth report</p>
          <p className="mt-1 text-[13px] text-red-900/80">{loadError}</p>
          <p className="mt-2 text-[12px] text-red-900/65">
            GSC/GA4 data can lag or time out. Retry, or open Measurement chips above after fixing
            API credentials.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-3 rounded-full"
            disabled={busy}
            onClick={() => void loadAll()}
          >
            <RefreshCcw className="mr-1.5 h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : null}

      {!loading &&
      !loadError &&
      !report &&
      tab !== "keywords" &&
      tab !== "suggestions" &&
      tab !== "competitors" &&
      tab !== "sites" ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-5 text-sm text-amber-950">
          <p className="font-semibold">No growth report yet</p>
          <p className="mt-1 text-[13px] text-amber-900/75">
            Run Sync all to pull Search Console, GA4, and URL Inspection. Charts stay empty until
            the first successful sync (GSC lags ~3 days).
          </p>
          <Button
            type="button"
            className="mt-3 rounded-full"
            disabled={busy}
            onClick={() => void onSync()}
          >
            {busy ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCcw className="mr-1.5 h-3.5 w-3.5" />
            )}
            Sync all
          </Button>
        </div>
      ) : null}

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
              <div className="flex flex-wrap gap-1.5">
                {report.rag.lowVolume ? (
                  <Badge
                    variant="outline"
                    className="rounded-full border-black/15 bg-white/60 text-black/70"
                  >
                    Low volume
                  </Badge>
                ) : null}
                <Badge
                  variant="outline"
                  className={cn("rounded-full capitalize", ragTone(report.rag.status))}
                >
                  Non-brand clicks {pct(report.rag.clicksDeltaPct)} WoW
                </Badge>
              </div>
            </div>
            {report.rag.alerts.length > 0 ? (
              <ul className="mt-3 space-y-1 rounded-xl border border-red-200 bg-white/70 px-3 py-2">
                {report.rag.alerts.map((a) => (
                  <li key={a} className="list-none text-[12px] font-medium text-red-800">
                    {a}
                  </li>
                ))}
              </ul>
            ) : null}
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
              {" · "}Search Console data through {report.ranges.thisWeek.end} (3-day processing lag)
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Non-brand clicks (TW)",
                value: report.kpis.nonBrand.thisWeek.clicks,
                sub: `LW ${report.kpis.nonBrand.lastWeek.clicks} (${pct(report.kpis.change.nonBrandClicks)}) · brand ${report.kpis.brand.thisWeek.clicks} (LW ${report.kpis.brand.lastWeek.clicks}) · split ${report.kpis.brandSplitSource === "gsc" ? "GSC brandedClassification" : "query terms"} · non-brand pos ${report.kpis.nonBrand.thisWeek.position ?? "—"} · brand pos ${report.kpis.brand.thisWeek.position ?? "—"}`,
              },
              {
                label: "All clicks · impressions (TW)",
                value: report.kpis.thisWeek.clicks,
                sub: `LW ${report.kpis.lastWeek.clicks} (${pct(report.kpis.change.clicks)}) · ${report.kpis.thisWeek.impressions} impr (LW ${report.kpis.lastWeek.impressions})`,
              },
              {
                label: "28-day clicks",
                value: report.kpis.days28.clicks,
                sub: `prev 28d ${report.kpis.prev28.clicks} (${pct(report.kpis.change.clicks28)})`,
              },
              {
                label: "GA4 organic sessions (TW)",
                value: report.ga4.thisWeek?.sessions ?? report.ga4.sessions,
                sub: `LW ${report.ga4.lastWeek?.sessions ?? 0} · ${report.ga4.thisWeek?.keyEvents ?? report.ga4.keyEvents} key events (LW ${report.ga4.lastWeek?.keyEvents ?? 0})`,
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
                  <li
                    key={a.id}
                    className="rounded-xl border border-[#EFEFEF] bg-white px-3 py-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[12px] font-semibold text-black">
                        {i + 1}. {a.title}
                      </p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-full text-[10px]",
                          a.owner === "DEV"
                            ? "border-sky-200 bg-sky-50 text-sky-900"
                            : "border-violet-200 bg-violet-50 text-violet-900",
                        )}
                      >
                        [{a.owner}]
                      </Badge>
                      <Badge variant="outline" className="rounded-full text-[10px] capitalize">
                        {a.impact} impact
                      </Badge>
                    </div>
                    {a.reason ? <p className="mt-1 text-[12px] text-black/55">{a.reason}</p> : null}
                    <GrowthFixTip
                      where={a.whereFix}
                      how={a.howFix}
                      tip="Mark Done on Suggestions after you ship the fix, then Sync."
                    >
                      {a.blogId ? (
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="h-7 rounded-full text-[11px]"
                        >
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

          <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-black">
                  Leads & conversions (this week)
                </h2>
                <p className="mt-1 text-[12px] text-black/50">
                  Contact / demo / blog form leads from CRM · GA4 key events from organic search
                  below in Traffic.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" className="rounded-full" asChild>
                <Link to={"/super-admin/leads" as never}>Open leads</Link>
              </Button>
            </div>
            {report.leads ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-[#EFEFEF] px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-black/45">
                    Total leads
                  </p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-black">
                    {report.leads.total}
                    <span className="ml-2 text-[12px] font-medium text-black/45">
                      LW {report.leads.totalPrev}
                    </span>
                  </p>
                </div>
                {report.leads.bySource.slice(0, 3).map((row) => (
                  <div key={row.source} className="rounded-xl border border-[#EFEFEF] px-3 py-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-black/45">
                      {row.label}
                    </p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-black">
                      {row.count}
                      <span className="ml-2 text-[12px] font-medium text-black/45">
                        LW {row.countPrev}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-black/45">
                Lead totals unavailable — CRM table may be empty.
              </p>
            )}
            {report.ga4?.configured ? (
              <p className="mt-3 text-[12px] text-black/50">
                GA4 organic key events TW {report.ga4.thisWeek.keyEvents} · LW{" "}
                {report.ga4.lastWeek.keyEvents}
                {!report.ga4.hasData ? " · no organic rows yet (Sync GA4)" : ""}
              </p>
            ) : (
              <p className="mt-3 text-[12px] text-amber-800">
                GA4 not configured — set GA4_PROPERTY_ID to show organic conversion events.
              </p>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
              <h2 className="text-sm font-semibold text-black">
                Monday striking-distance keywords
              </h2>
              <p className="mt-1 text-[12px] text-black/50">
                Non-brand queries in positions 5–20 with 50+ impressions and CTR under 2%. Optimise
                these 2–3 posts first.
              </p>
              <ul className="mt-3 space-y-2">
                {(report.strikingDistance ?? []).length === 0 ? (
                  <li className="text-sm text-black/45">
                    No striking-distance queries in the latest 28-day snapshot.
                  </li>
                ) : (
                  (report.strikingDistance ?? []).map((q) => (
                    <li
                      key={q.query}
                      className="rounded-xl border border-[#EFEFEF] px-3 py-2 text-[13px]"
                    >
                      <p className="font-semibold text-black">{q.query}</p>
                      <p className="text-[12px] text-black/50">
                        {q.page || "Unmapped page"} · pos {q.position.toFixed(1)} · {q.impressions}{" "}
                        impr · CTR {(q.ctr * 100).toFixed(2)}%
                      </p>
                    </li>
                  ))
                )}
              </ul>
            </div>
            <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
              <h2 className="text-sm font-semibold text-black">Content decay</h2>
              <p className="mt-1 text-[12px] text-black/50">
                Published posts whose 28-day clicks fell 25%+ versus the prior 28 days, or whose
                content is older than 180 days.
              </p>
              <ul className="mt-3 space-y-2">
                {(report.contentDecay ?? []).length === 0 ? (
                  <li className="text-sm text-black/45">No decaying posts flagged.</li>
                ) : (
                  (report.contentDecay ?? []).map((post) => (
                    <li
                      key={post.slug}
                      className="rounded-xl border border-[#EFEFEF] px-3 py-2 text-[13px]"
                    >
                      <p className="font-semibold text-black">{post.title}</p>
                      <p className="text-[12px] text-black/50">
                        {post.clicksPrev28} → {post.clicks28} clicks · {post.reason}
                      </p>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "traffic" && report ? (
        <div className="space-y-4">
          <GrowthFixTip {...GROWTH_TAB_GUIDANCE.traffic} />
          <DailySeriesCard series={report.dailySeries ?? []} />
          <div className="grid gap-4 lg:grid-cols-2">
            <MoversCard title="Pages gaining clicks" rows={report.gainedPages} positive />
            <MoversCard title="Pages losing clicks" rows={report.droppedPages} positive={false} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <QueryMoversCard
              title="Queries gaining clicks"
              rows={report.queryMovers?.grown ?? []}
              positive
            />
            <QueryMoversCard
              title="Queries losing clicks"
              rows={report.queryMovers?.dropped ?? []}
              positive={false}
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <SimpleQueryList
              title="Quick wins (page 1, low CTR)"
              empty="No quick-win queries in this window."
              rows={(report.quickWins ?? []).slice(0, 8).map((q) => ({
                primary: q.query,
                secondary: `${q.page || "—"} · pos ${q.position.toFixed(1)} · CTR ${(q.ctr * 100).toFixed(2)}% · ${q.impressions} impr`,
              }))}
            />
            <SimpleQueryList
              title="Top queries (this week)"
              empty="No query rows yet — Sync GSC after the 3-day lag window has data."
              rows={(report.topQueries ?? []).slice(0, 8).map((q) => ({
                primary: q.query,
                secondary: `${q.clicks} clicks · ${q.impressions} impr · pos ${q.position.toFixed(1)}`,
              }))}
            />
          </div>
          <SegmentsCard report={report} />
          <Ga4OrganicCard report={report} />
        </div>
      ) : null}

      {tab === "indexing" && report ? (
        <div className="space-y-4">
          <GrowthFixTip {...GROWTH_TAB_GUIDANCE.indexing} />
          <IndexingCard report={report} />
        </div>
      ) : null}

      {tab === "crawl" && report ? (
        <div className="space-y-4">
          <GrowthFixTip {...GROWTH_TAB_GUIDANCE.crawl} />
          <CrawlBudgetCard report={report} />
        </div>
      ) : null}

      {tab === "authority" && report ? (
        <div className="space-y-4">
          <AuthorityCard report={report} onReport={setReport} />
          <AhrefsCard report={report} onReport={setReport} />
        </div>
      ) : null}

      {tab === "pagespeed" && report ? (
        <div className="space-y-4">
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
                where="Growth → Sync all"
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
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="h-7 rounded-full text-[11px]"
                        >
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
                            <Button
                              asChild
                              size="sm"
                              variant="ghost"
                              className="h-7 rounded-full text-[11px]"
                            >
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
              where="Growth → Sync all"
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
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-7 rounded-full text-[11px]"
                    >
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
                      {c.notes ? <p className="mt-1 text-[12px] text-black/55">{c.notes}</p> : null}
                    </div>
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-7 rounded-full text-[11px]"
                    >
                      <a href={`https://${c.domain}`} target="_blank" rel="noreferrer">
                        Open site
                      </a>
                    </Button>
                  </div>
                  <GrowthFixTip where={tip.where} how={tip.how} tip={tip.tip} className="mt-2">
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
                    ...(siteForm.id ? { id: siteForm.id } : {}),
                    brandTerms: linesToList(siteForm.brandTerms),
                    priorityPages: linesToList(siteForm.priorityPages),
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
            <div>
              <Label className="text-[11px]">Brand terms (one per line)</Label>
              <Textarea
                rows={4}
                value={siteForm.brandTerms}
                onChange={(e) => setSiteForm((f) => ({ ...f, brandTerms: e.target.value }))}
                placeholder={"feezo\nfeezo app\nfeezo.app"}
              />
              <p className="mt-1 text-[11px] text-black/40">
                Queries containing these count as brand. Leave empty for the Feezo defaults.
              </p>
            </div>
            <div>
              <Label className="text-[11px]">Priority pages (one path per line)</Label>
              <Textarea
                rows={4}
                value={siteForm.priorityPages}
                onChange={(e) => setSiteForm((f) => ({ ...f, priorityPages: e.target.value }))}
                placeholder={"/\n/pricing\n/contact"}
              />
              <p className="mt-1 text-[11px] text-black/40">
                Always URL-inspected and exempt from the noise filter. Leave empty for the defaults.
              </p>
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
                {siteForm.id ? "Update site" : "Save site"}
              </Button>
              {siteForm.id ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="ml-2 rounded-full"
                  onClick={() =>
                    setSiteForm({
                      id: 0,
                      brandTerms: "",
                      priorityPages: "",
                      siteKey: "",
                      label: "",
                      siteOrigin: "https://",
                      gscProperty: "",
                      ga4PropertyId: "",
                      tenantId: "",
                      isPrimary: false,
                    })
                  }
                >
                  Cancel edit
                </Button>
              ) : null}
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
                      <p className="text-[11px] text-black/40">
                        Brand: {(s.brandTerms ?? []).join(", ") || "—"}
                      </p>
                      <p className="text-[11px] text-black/40">
                        Priority: {(s.priorityPages ?? []).join(", ") || "—"}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 rounded-full text-[11px]"
                        onClick={() =>
                          setSiteForm({
                            id: s.id,
                            brandTerms: (s.brandTerms ?? []).join("\n"),
                            priorityPages: (s.priorityPages ?? []).join("\n"),
                            siteKey: s.siteKey,
                            label: s.label,
                            siteOrigin: s.siteOrigin,
                            gscProperty: s.gscProperty ?? "",
                            ga4PropertyId: s.ga4PropertyId ?? "",
                            tenantId: s.tenantId ? String(s.tenantId) : "",
                            isPrimary: s.isPrimary,
                          })
                        }
                      >
                        Edit
                      </Button>
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="h-7 rounded-full text-[11px]"
                      >
                        <a href={s.siteOrigin} target="_blank" rel="noreferrer">
                          Open origin
                        </a>
                      </Button>
                    </div>
                  </div>
                  <GrowthFixTip where={tip.where} how={tip.how} tip={tip.tip} className="mt-2">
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
    isPriority?: boolean;
    reasonLabel?: string;
    fixes?: string[];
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
                <p className="truncate font-medium text-black/80">
                  {r.page.replace(/^https?:\/\//, "")}
                </p>
                <p className="text-black/45">
                  {r.clicksLw} → {r.clicksTw}{" "}
                  <span className={positive ? "text-emerald-700" : "text-red-700"}>
                    ({pct(r.clicksDeltaPct ?? null)})
                  </span>
                  {r.isPriority ? <span className="ml-1 text-black/60">· priority</span> : null}
                  {r.reasonLabel ? (
                    <span className="ml-1 text-red-700">· {r.reasonLabel}</span>
                  ) : null}
                </p>
                {r.fixes && r.fixes.length > 0 ? (
                  <ul className="mt-1 space-y-0.5 text-[11px] text-black/60">
                    {r.fixes.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                ) : null}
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

function DailySeriesCard({
  series,
}: {
  series: Array<{ day: string; clicks: number; impressions: number }>;
}) {
  if (series.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
        <h2 className="text-sm font-semibold text-black">GSC clicks · last ~28 days</h2>
        <p className="mt-2 text-sm text-black/45">
          No daily Search Analytics rows yet. Sync GSC after the 3-day processing lag has data.
        </p>
      </div>
    );
  }
  const maxClicks = Math.max(1, ...series.map((p) => p.clicks));
  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
      <h2 className="text-sm font-semibold text-black">
        GSC clicks · last {series.length} synced days
      </h2>
      <p className="mt-1 text-[12px] text-black/50">
        From stored Search Analytics. Empty trailing days usually mean GSC lag, not a traffic crash.
      </p>
      <div className="mt-4 flex h-28 items-end gap-1">
        {series.map((pt) => (
          <div key={pt.day} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <div
              className="w-full max-w-[14px] rounded-t bg-[#0F766E]/80"
              style={{ height: `${Math.max(4, Math.round((pt.clicks / maxClicks) * 100))}%` }}
              title={`${pt.day}: ${pt.clicks} clicks · ${pt.impressions} impr`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-black/40">
        <span>{series[0]?.day}</span>
        <span>{series[series.length - 1]?.day}</span>
      </div>
    </div>
  );
}

function QueryMoversCard({
  title,
  rows,
  positive,
}: {
  title: string;
  rows: Array<{
    query: string;
    clicksTw: number;
    clicksLw: number;
    clicksDeltaPct?: number | null;
    page?: string;
    reasonLabel?: string;
  }>;
  positive: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
      <h2 className="text-sm font-semibold text-black">{title}</h2>
      <ul className="mt-2 space-y-2">
        {rows.length === 0 ? (
          <li className="text-[12px] text-black/40">No query movers in this window.</li>
        ) : (
          rows.slice(0, 8).map((r) => (
            <li key={r.query} className="text-[12px]">
              <p className="font-medium text-black/80">{r.query}</p>
              <p className="text-black/45">
                {r.clicksLw} → {r.clicksTw}{" "}
                <span className={positive ? "text-emerald-700" : "text-red-700"}>
                  ({pct(r.clicksDeltaPct ?? null)})
                </span>
                {r.page ? ` · ${r.page.replace(/^https?:\/\//, "")}` : ""}
                {r.reasonLabel ? (
                  <span className="ml-1 text-red-700">· {r.reasonLabel}</span>
                ) : null}
              </p>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

function SimpleQueryList({
  title,
  empty,
  rows,
}: {
  title: string;
  empty: string;
  rows: Array<{ primary: string; secondary: string }>;
}) {
  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
      <h2 className="text-sm font-semibold text-black">{title}</h2>
      <ul className="mt-2 space-y-2">
        {rows.length === 0 ? (
          <li className="text-[12px] text-black/40">{empty}</li>
        ) : (
          rows.map((r) => (
            <li key={r.primary} className="text-[12px]">
              <p className="font-medium text-black/80">{r.primary}</p>
              <p className="text-black/45">{r.secondary}</p>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

function CrawlBudgetCard({ report }: { report: SeoGrowthReport }) {
  const crawl = report.crawlHealth;
  if (!crawl) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-5 text-sm text-amber-950">
        <p className="font-semibold">Crawl budget data unavailable</p>
        <p className="mt-1 text-[13px] text-amber-900/75">
          The report did not include crawl health. Sync all, then reopen this tab.
        </p>
      </div>
    );
  }

  if (!crawl.available) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-5 text-sm text-amber-950">
        <p className="font-semibold">No crawl signals yet</p>
        <p className="mt-1 text-[13px] text-amber-900/75">
          {crawl.emptyReason ||
            "Run Sync all so URL Inspection and SEO Checks can populate crawl proxies."}
        </p>
        <p className="mt-2 text-[12px] text-amber-900/60">{crawl.sourceNote}</p>
      </div>
    );
  }

  const rec = crawl.crawlRecency;
  const checks = crawl.seoChecks;
  const host = crawl.hostResponse;
  const series = crawl.crawlSeries ?? [];
  const maxCrawl = Math.max(1, ...series.map((p) => p.crawledUrls));
  const hostTone =
    host.grade === "good"
      ? "border-emerald-200 bg-emerald-50/60"
      : host.grade === "poor"
        ? "border-red-200 bg-red-50/70"
        : host.grade === "needs_improvement"
          ? "border-amber-200 bg-amber-50/70"
          : "border-[#E5E5E5] bg-white";

  return (
    <div className="space-y-4">
      <p className="text-[12px] leading-relaxed text-black/50">{crawl.sourceNote}</p>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Crawled (7d)",
            value: rec.last7Days,
            sub: `28d ${rec.last28Days} · never ${rec.never}`,
          },
          {
            label: "Avg URLs / day (14d)",
            value: rec.avgCrawledUrlsPerDay14 ?? "—",
            sub: rec.newestCrawlAt
              ? `Newest crawl ${rec.newestCrawlAt.slice(0, 10)}`
              : "No lastCrawlTime yet",
          },
          {
            label: "Index mix",
            value: `${crawl.inventory.indexed}/${crawl.inventory.total}`,
            sub: `Not indexed ${crawl.inventory.notIndexed} · pending ${crawl.inventory.pending}`,
          },
          {
            label: "Host TTFB (lab)",
            value: host.avgTtfbMs != null ? `${host.avgTtfbMs} ms` : "—",
            sub:
              host.samplePages > 0
                ? `max ${host.maxTtfbMs ?? "—"} ms · ${host.samplePages} pages · ${host.grade ?? "n/a"}`
                : "Sync PageSpeed for TTFB",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[#E5E5E5] bg-white px-4 py-3 shadow-[0_12px_40px_-28px_rgba(0,0,0,0.35)]"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-black/45">
              {card.label}
            </p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-black">{card.value}</p>
            <p className="mt-1 text-[11px] text-black/50">{card.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
          <h2 className="text-sm font-semibold text-black">Observed crawl volume</h2>
          <p className="mt-1 text-[12px] text-black/50">
            Inventory URLs with a Google last-crawl timestamp, grouped by day (proxy for crawl
            rate).
          </p>
          {series.length === 0 ? (
            <p className="mt-3 text-sm text-black/45">
              No last-crawl timestamps yet — finish URL Inspection (Sync all / cron).
            </p>
          ) : (
            <>
              <div className="mt-4 flex h-24 items-end gap-1">
                {series.map((pt) => (
                  <div
                    key={pt.day}
                    className="flex min-w-0 flex-1 flex-col items-center justify-end"
                    title={`${pt.day}: ${pt.crawledUrls} URLs`}
                  >
                    <div
                      className="w-full max-w-[12px] rounded-t bg-black/70"
                      style={{
                        height: `${Math.max(4, Math.round((pt.crawledUrls / maxCrawl) * 100))}%`,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[10px] text-black/40">
                <span>{series[0]?.day}</span>
                <span>{series[series.length - 1]?.day}</span>
              </div>
            </>
          )}
        </div>

        <div className={cn("rounded-2xl border p-4", hostTone)}>
          <h2 className="text-sm font-semibold text-black">Host response (PSI TTFB)</h2>
          <p className="mt-1 text-[12px] text-black/55">{host.note}</p>
          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {host.avgTtfbMs != null ? `${host.avgTtfbMs} ms` : "—"}
          </p>
          <p className="mt-1 text-[12px] text-black/50">
            {host.samplePages > 0
              ? `Grade ${host.grade ?? "n/a"} · max ${host.maxTtfbMs ?? "—"} ms across ${host.samplePages} templates`
              : "No PageSpeed snapshots — set PAGESPEED_API_KEY and Sync all."}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
        <h2 className="text-sm font-semibold text-black">SEO Checks affecting crawl</h2>
        {!checks.available ? (
          <p className="mt-2 text-sm text-black/45">
            No SEO Check results yet — open SEO Checks after publishes, or wait for the cron runner.
          </p>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "HTTP fail", value: checks.httpFail, danger: checks.httpFail > 0 },
              { label: "HTTP warn", value: checks.httpWarn, danger: false },
              { label: "Sitemap fail", value: checks.sitemapFail, danger: checks.sitemapFail > 0 },
              {
                label: "IndexNow fail",
                value: checks.indexNowFail,
                danger: checks.indexNowFail > 0,
              },
              {
                label: "GSC index fail",
                value: checks.gscIndexFail,
                danger: checks.gscIndexFail > 0,
              },
              { label: "GSC index warn", value: checks.gscIndexWarn, danger: false },
            ].map((row) => (
              <div
                key={row.label}
                className={cn(
                  "rounded-xl border px-3 py-2",
                  row.danger ? "border-red-200 bg-red-50/70" : "border-[#EFEFEF]",
                )}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide text-black/45">
                  {row.label}
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{row.value}</p>
              </div>
            ))}
          </div>
        )}
        <Button type="button" variant="outline" size="sm" className="mt-3 rounded-full" asChild>
          <Link to={"/super-admin/blogs/seo" as never}>Open SEO Checks</Link>
        </Button>
      </div>

      <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
        <h2 className="text-sm font-semibold text-black">Anomalies</h2>
        {crawl.anomalies.length === 0 ? (
          <p className="mt-2 text-sm text-black/45">
            No crawl anomalies flagged. Still spot-check GSC → Settings → Crawl stats for
            /login|/signup|/tenant spikes.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {crawl.anomalies.map((a) => (
              <li
                key={`${a.path}-${a.reason}`}
                className={cn(
                  "rounded-xl border px-3 py-2 text-[13px]",
                  a.severity === "red" && "border-red-200 bg-red-50/70 text-red-950",
                  a.severity === "amber" && "border-amber-200 bg-amber-50/70 text-amber-950",
                  a.severity === "info" && "border-[#EFEFEF] text-black/80",
                )}
              >
                <p className="font-semibold">{a.path}</p>
                <p className="mt-0.5 text-[12px] opacity-80">{a.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function linesToList(v: string) {
  return v
    .split(/[\r\n,]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function ratePct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function posTxt(n: number | null | undefined) {
  return n == null || n <= 0 ? "—" : n.toFixed(1);
}

function secsTxt(s: number) {
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}

function SourceProblem({
  source,
  label,
}: {
  source: SeoGrowthReport["sources"]["gsc"];
  label: string;
}) {
  if (!source || !["fail", "skipped", "partial"].includes(source.status)) return null;
  return (
    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-950">
      {label} sync {source.status}: {source.message}
      {source.errors.length > 0 ? ` · ${source.errors.join(" · ")}` : ""}
    </p>
  );
}

function SegmentsCard({ report }: { report: SeoGrowthReport }) {
  const groups = [
    { id: "device", title: "Device", data: report.segments?.device },
    { id: "country", title: "Country", data: report.segments?.country },
    {
      id: "market",
      title: report.segments?.market?.nonBranded ? "India vs GCC (non-branded)" : "India vs GCC",
      data: report.segments?.market,
    },
  ] as const;
  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
      <h2 className="text-sm font-semibold text-black">
        Device, country & India vs GCC (GSC clicks, LW → TW)
      </h2>
      <SourceProblem source={report.sources?.gsc ?? null} label="Search Console" />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        {groups.map((g) => (
          <div key={g.id}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
              {g.title}
            </p>
            {!g.data?.hasData ? (
              <p className="mt-1 text-[12px] text-black/40">
                No {g.title.toLowerCase()} data yet — sync GSC.
              </p>
            ) : (
              <ul className="mt-1 divide-y divide-[#F1F1F1] text-[12px]">
                {g.data.rows
                  .filter((r) => r.key !== "tablet" || r.thisWeek.clicks + r.lastWeek.clicks > 0)
                  .map((r) => (
                    <li key={r.key} className="flex justify-between gap-3 py-1.5">
                      <span className="text-black/70">{r.label}</span>
                      <span className="shrink-0 tabular-nums text-black/55">
                        {r.lastWeek.clicks} → {r.thisWeek.clicks} ({pct(r.clicksDeltaPct)}) · pos{" "}
                        {posTxt(r.lastWeek.position)} → {posTxt(r.thisWeek.position)}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

type IndexingFilter = "all" | "indexed" | "not" | "pending";

function indexingCanonicalLabel(r: SeoUrlInspection) {
  if (!r.googleCanonical) return "unknown";
  return r.googleCanonical === r.url ? "self" : r.googleCanonical;
}

function indexingRowTip(r: SeoUrlInspection) {
  const canonical = indexingCanonicalLabel(r);
  if (r.error) {
    return {
      title: "Inspection error",
      body: r.error,
      next: "Click Sync all. If the error repeats, check the Search Console API key and property, then inspect the URL in Search Console.",
    };
  }
  if (r.pending) {
    return {
      title: "Pending inspection",
      body: "Google URL Inspection has not finished for this URL. This is a queue status, not a Google not-indexed result.",
      next: "Click Sync all, then wait for the 10-minute cron. After the badge changes, request indexing only if the page is still Not indexed.",
    };
  }
  if (r.indexed) {
    const followUp =
      canonical !== "self" && canonical !== "unknown"
        ? `Google canonical is ${canonical}, so this indexed URL still needs a canonical check.`
        : "No indexing request is needed for this URL.";
    return {
      title: "Indexed",
      body: `Google has this URL in the index. Coverage: ${r.coverageState || "Submitted and indexed"}. Canonical: ${canonical}.`,
      next: `${followUp} Keep internal links and sitemap discovery current.`,
    };
  }
  return {
    title: "Not indexed",
    body: `Google inspected this URL and did not add it to the index. Coverage: ${r.coverageState || "unknown"}. Canonical: ${canonical}.`,
    next: "Open the live URL, confirm HTTP 200 and a self canonical, then Request Indexing in Search Console.",
  };
}

function IndexingHint({
  title,
  body,
  next,
  side = "top",
  children,
}: {
  title: string;
  body: string;
  next: string;
  side?: "top" | "bottom" | "left" | "right";
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side={side}
        sideOffset={8}
        collisionPadding={16}
        className="z-[360] max-w-[280px] rounded-lg bg-zinc-900 px-3 py-2 text-[11px] leading-relaxed text-white shadow-lg"
      >
        <p className="font-semibold text-white">{title}</p>
        <p className="mt-1 text-white/85">{body}</p>
        <p className="mt-1.5 text-emerald-300">Next: {next}</p>
      </TooltipContent>
    </Tooltip>
  );
}

function properInspectionUrl(url: string, path: string, origin: string) {
  const base = (origin || "https://www.feezo.app").replace(/\/+$/, "") || "https://www.feezo.app";
  const fallbackPath = !path || path === "/" ? "/" : path.startsWith("/") ? path : `/${path}`;
  try {
    const parsed = new URL((url || fallbackPath).trim() || fallbackPath, `${base}/`);
    const host = parsed.hostname.toLowerCase();
    const local = host === "localhost" || host === "127.0.0.1" || host.endsWith(".local");
    const feezo = host === "feezo.app" || host === "www.feezo.app";
    const pathname = parsed.pathname || "/";
    const cleanPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
    if (local || feezo) return cleanPath === "/" ? `${base}/` : `${base}${cleanPath}`;
    return `${parsed.protocol}//${parsed.host}${cleanPath === "/" ? "/" : cleanPath}`;
  } catch {
    return fallbackPath === "/" ? `${base}/` : `${base}${fallbackPath}`;
  }
}

function searchConsoleInspectUrl(property: string | null | undefined, pageUrl: string) {
  const resource = (property || "").trim() || "sc-domain:feezo.app";
  return `https://search.google.com/search-console/inspect?resource_id=${encodeURIComponent(resource)}&q=${encodeURIComponent(pageUrl)}`;
}

async function copyInspectionUrl(url: string, notify = true) {
  try {
    await navigator.clipboard.writeText(url);
    if (notify) toast.success("Proper URL copied for Search Console");
    return true;
  } catch {
    if (notify) toast.error("Could not copy URL");
    return false;
  }
}

function IndexingCard({ report }: { report: SeoGrowthReport }) {
  const [filter, setFilter] = useState<IndexingFilter>("all");
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [popupUrl, setPopupUrl] = useState<string | null>(null);
  const [copiedQueue, setCopiedQueue] = useState<string[]>([]);
  const [copyError, setCopyError] = useState("");
  const rows = report.indexInventory?.length ? report.indexInventory : (report.inspections ?? []);
  const notIndexedRows = rows.filter((r) => !r.pending && !r.error && !r.indexed);
  const indexedCount = rows.filter((r) => !r.pending && !r.error && r.indexed).length;
  const notIndexedCount = notIndexedRows.length;
  const pendingCount = rows.filter((r) => r.pending || Boolean(r.error)).length;
  const popupRow = rows.find((row) => row.url === popupUrl) ?? null;
  const popupQueueIndex = notIndexedRows.findIndex((row) => row.url === popupUrl);
  const siteOrigin = report.site.siteOrigin || "https://www.feezo.app";
  const gscProperty =
    report.measurement.gscProperty || report.site.gscProperty || "sc-domain:feezo.app";
  const popupProperUrl = popupRow
    ? properInspectionUrl(popupRow.url, popupRow.path, siteOrigin)
    : "";
  const popupInspectUrl = popupProperUrl
    ? searchConsoleInspectUrl(gscProperty, popupProperUrl)
    : "";

  async function copyRowUrl(url: string) {
    const row = rows.find((item) => item.url === url);
    const proper = properInspectionUrl(row?.url || url, row?.path || "", siteOrigin);
    const ok = await copyInspectionUrl(proper, true);
    if (!ok) return;
    setCopiedUrl(proper);
  }

  async function openUrlPopup(url: string) {
    const row = rows.find((item) => item.url === url);
    const proper = properInspectionUrl(row?.url || url, row?.path || "", siteOrigin);
    setPopupUrl(url);
    toast.dismiss();
    const ok = await copyInspectionUrl(proper, false);
    if (!ok) {
      setCopyError("Could not copy this URL. Select it and copy manually.");
      return;
    }
    setCopyError("");
    setCopiedUrl(proper);
    setCopiedQueue((prev) => (prev.includes(url) ? prev : [...prev, url]));
  }

  useEffect(() => {
    if (!popupUrl) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPopupUrl(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [popupUrl]);
  const visible = rows.filter((r) => {
    if (filter === "indexed") return !r.pending && !r.error && r.indexed;
    if (filter === "not") return !r.pending && !r.error && !r.indexed;
    if (filter === "pending") return Boolean(r.pending || r.error);
    return true;
  });
  const cards: Array<{
    id: IndexingFilter;
    label: string;
    value: number;
    tone: "neutral" | "ok" | "danger" | "warning";
    warning: string;
    tipTitle: string;
    tipBody: string;
    tipNext: string;
  }> = [
    {
      id: "all",
      label: "Public pages",
      value: rows.length,
      tone: "neutral",
      warning: "Every indexable marketing URL and published blog.",
      tipTitle: "Public pages",
      tipBody: "Every public marketing URL and published blog that should be inspected.",
      tipNext: "Use the counts below to separate Indexed, Not indexed, and Pending.",
    },
    {
      id: "indexed",
      label: "Indexed",
      value: indexedCount,
      tone: "ok",
      warning:
        indexedCount === rows.length && rows.length > 0
          ? "Google has indexed every checked page."
          : `${indexedCount} of ${rows.length} pages are in Google.`,
      tipTitle: "Indexed",
      tipBody:
        pendingCount > 0
          ? `Google has already indexed these pages. ${pendingCount} other page${pendingCount === 1 ? "" : "s"} still have a pending inspection, so the list is not finished.`
          : "Google has indexed these pages. Hover a badge to confirm coverage and canonical.",
      tipNext:
        pendingCount > 0
          ? "Leave Indexed as-is. Open Pending, Sync all, and let the 10-minute cron finish the queued inspections."
          : "Keep sitemap and internal links current. Recheck after new publishes.",
    },
    {
      id: "not",
      label: "Not indexed",
      value: notIndexedCount,
      tone: notIndexedCount > 0 ? "danger" : "ok",
      warning:
        notIndexedCount > 0
          ? "Danger: Google crawled these URLs and did not index them. Check robots, canonical and sitemap, then request indexing."
          : "No checked page is missing from the index.",
      tipTitle: "Not indexed",
      tipBody:
        notIndexedCount > 0
          ? "Google inspected these URLs and did not add them to the index."
          : "Every finished inspection is in Google.",
      tipNext:
        notIndexedCount > 0
          ? "Open each URL, confirm 200 + self canonical, then Request Indexing in Search Console."
          : "No request needed until a later inspection returns Not indexed.",
    },
    {
      id: "pending",
      label: "Pending",
      value: pendingCount,
      tone: pendingCount > 0 ? "warning" : "ok",
      warning:
        pendingCount > 0
          ? "Warning: inspection is still queued or failed. Sync all, then wait for the 10-minute cron to finish the rest."
          : "Every listed page has a finished inspection.",
      tipTitle: "Pending inspection queue",
      tipBody:
        pendingCount > 0
          ? "These URLs do not have a finished Google inspection yet. Pending is not the same as Not indexed. New publishes, policy pages and location pages stay here until Sync or cron inspects them."
          : "The inspection queue is empty.",
      tipNext:
        pendingCount > 0
          ? "Click Sync all. Google URL Inspection is slow, so repeat Sync after a few minutes or wait for the 10-minute cron."
          : "Work only on Not indexed URLs.",
    },
  ];
  const filterTips: Record<IndexingFilter, { title: string; body: string; next: string }> = {
    all: {
      title: "All pages",
      body: "Shows indexed, not indexed, and pending rows together.",
      next: "Use the other filters when you want one status at a time.",
    },
    indexed: {
      title: "Indexed",
      body:
        pendingCount > 0
          ? `Only finished indexed URLs. ${pendingCount} pending inspection${pendingCount === 1 ? "" : "s"} stay in the warning banner because they are still queued.`
          : "Only URLs Google has already indexed.",
      next:
        pendingCount > 0
          ? "Hover the pending warning, then open Pending and Sync all."
          : "Hover each Indexed badge to confirm coverage and canonical.",
    },
    not: {
      title: "Not indexed",
      body: "Only URLs Google inspected and left out of the index.",
      next: "Request Indexing in Search Console after confirming 200 and self canonical.",
    },
    pending: {
      title: "Pending",
      body: "URLs waiting for URL Inspection, plus inspection errors.",
      next: "Sync all, then wait. Do not request indexing until a URL leaves this queue.",
    },
  };

  return (
    <TooltipProvider delayDuration={150}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <IndexingHint
              key={card.id}
              title={card.tipTitle}
              body={card.tipBody}
              next={card.tipNext}
            >
              <button
                type="button"
                onClick={() => setFilter(card.id)}
                className={cn(
                  "rounded-2xl border px-4 py-3 text-left shadow-[0_12px_40px_-28px_rgba(0,0,0,0.35)]",
                  card.tone === "danger" && "border-red-200 bg-red-50/70",
                  card.tone === "warning" && "border-amber-200 bg-amber-50/70",
                  card.tone === "ok" && "border-emerald-200 bg-emerald-50/50",
                  card.tone === "neutral" && "border-[#E5E5E5] bg-white",
                  filter === card.id && "ring-2 ring-[#0F766E]/30",
                )}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide text-black/45">
                  {card.label}
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-black">{card.value}</p>
                <p
                  className={cn(
                    "mt-1 text-[11px] leading-snug",
                    card.tone === "danger" && "text-red-700",
                    card.tone === "warning" && "text-amber-800",
                    card.tone === "ok" && "text-emerald-800",
                    card.tone === "neutral" && "text-black/45",
                  )}
                >
                  {card.warning}
                </p>
              </button>
            </IndexingHint>
          ))}
        </div>

        {notIndexedCount > 0 ? (
          <IndexingHint
            title="Not indexed URLs"
            body="These pages already have a finished Google inspection, and Google did not index them."
            next="Open each URL, confirm 200 + self canonical, then Request Indexing in Search Console."
          >
            <div className="rounded-2xl border border-red-200 bg-red-50/70 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-red-700">
                Danger
              </p>
              <p className="mt-1 text-sm text-red-900">
                {notIndexedCount} page{notIndexedCount === 1 ? "" : "s"} not indexed. Open each URL,
                confirm it returns 200 with a self canonical, then request indexing in Search
                Console.
              </p>
            </div>
          </IndexingHint>
        ) : null}
        {pendingCount > 0 ? (
          <IndexingHint
            title="Pending inspection queue"
            body={
              filter === "indexed"
                ? `${pendingCount} URL${pendingCount === 1 ? " is" : "s are"} still waiting for inspection while you are viewing Indexed pages.`
                : `${pendingCount} URL${pendingCount === 1 ? " is" : "s are"} waiting for Google URL Inspection.`
            }
            next="Click Sync all, then wait for the 10-minute cron. Request indexing only after a URL becomes Not indexed."
          >
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                Warning
              </p>
              <p className="mt-1 text-sm text-amber-950">
                {pendingCount} page{pendingCount === 1 ? "" : "s"} still pending. Do not treat
                pending as not indexed. Sync inspects a few URLs at a time because Google URL
                Inspection is slow.
              </p>
            </div>
          </IndexingHint>
        ) : null}

        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-black">
                All public pages · indexed or not
              </h2>
              <p className="mt-1 text-[12px] text-black/45">
                {rows.length} page{rows.length === 1 ? "" : "s"} · {indexedCount} indexed ·{" "}
                {notIndexedCount} not indexed · {pendingCount} pending
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {notIndexedCount > 0 ? (
                <IndexingHint
                  title="Open the inspection queue"
                  body="This is the only control that opens the URL popup. Row Copy URL buttons copy one address and leave the list in place."
                  next="Open the queue, inspect the current URL in Search Console, then move to the next not-indexed page."
                >
                  <button
                    type="button"
                    onClick={() => {
                      const first = notIndexedRows[0];
                      if (first) void openUrlPopup(first.url);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#0F766E]/30 bg-[#0F766E]/5 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-[#0F766E]/10"
                  >
                    <Copy className="h-3 w-3" />
                    Inspection queue
                    <span className="rounded-full bg-[#0F766E] px-1.5 py-px text-[10px] text-white">
                      {notIndexedCount}
                    </span>
                  </button>
                </IndexingHint>
              ) : null}
              {(
                [
                  ["all", "All"],
                  ["indexed", "Indexed"],
                  ["not", "Not indexed"],
                  ["pending", "Pending"],
                ] as const
              ).map(([id, label]) => {
                const tip = filterTips[id];
                return (
                  <IndexingHint key={id} title={tip.title} body={tip.body} next={tip.next}>
                    <button
                      type="button"
                      onClick={() => setFilter(id)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                        filter === id
                          ? "border-[#0F766E] bg-[#0F766E] text-white"
                          : "border-[#E5E5E5] bg-white text-black/60 hover:border-black/20",
                      )}
                    >
                      {label}
                    </button>
                  </IndexingHint>
                );
              })}
            </div>
          </div>
          {rows.length === 0 ? (
            <p className="mt-2 text-[12px] text-black/40">
              No public pages found yet. Sync inspects every indexable URL over successive runs.
            </p>
          ) : visible.length === 0 ? (
            <p className="mt-2 text-[12px] text-black/40">No pages in this filter.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[#F1F1F1] text-[12px]">
              {visible.map((r) => {
                const canonical =
                  r.googleCanonical === ""
                    ? "—"
                    : r.googleCanonical === r.url
                      ? "self"
                      : r.googleCanonical;
                const pending = Boolean(r.pending);
                const tip = indexingRowTip(r);
                const subtitle = pending
                  ? "Inspection queued · Sync or the 10-minute cron will fill this status"
                  : `${r.coverageState || "—"} · last crawl ${r.lastCrawlTime?.slice(0, 10) ?? "—"} · Google canonical ${canonical}${r.checkedAt ? ` · checked ${r.checkedAt.slice(0, 16).replace("T", " ")}` : ""}`;
                return (
                  <li key={r.url} className="flex flex-wrap items-start justify-between gap-2 py-2">
                    <div className="min-w-0 flex-1">
                      <IndexingHint title={tip.title} body={tip.body} next={tip.next}>
                        <p className="truncate font-medium text-black/80">
                          {r.path}
                          {r.reason === "dropped" && !r.isPriority ? (
                            <span className="ml-1 text-black/45">(dropped)</span>
                          ) : null}
                          {r.path.startsWith("/blog/") ? (
                            <span className="ml-1 text-black/45">(blog)</span>
                          ) : null}
                        </p>
                      </IndexingHint>
                      <p className="truncate text-[11px] text-black/40">
                        {properInspectionUrl(
                          r.url,
                          r.path,
                          report.site.siteOrigin || "https://www.feezo.app",
                        )}
                      </p>
                      <IndexingHint title={tip.title} body={tip.body} next={tip.next}>
                        <p className="text-[11px] text-black/45">{subtitle}</p>
                      </IndexingHint>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <IndexingHint
                        title="Copy this URL"
                        body={`Copies ${properInspectionUrl(r.url, r.path, report.site.siteOrigin || "https://www.feezo.app")} for Search Console.`}
                        next="Paste that full https URL into Inspect any URL. Open Inspection queue when you want the guided popup."
                      >
                        <button
                          type="button"
                          aria-label={`Copy ${r.url}`}
                          onClick={() => {
                            void copyRowUrl(r.url);
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-2 text-[11px] font-semibold text-black/60 hover:border-[#0F766E]/40 hover:text-[#0F766E]"
                        >
                          {copiedUrl ===
                          properInspectionUrl(
                            r.url,
                            r.path,
                            report.site.siteOrigin || "https://www.feezo.app",
                          ) ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {copiedUrl ===
                          properInspectionUrl(
                            r.url,
                            r.path,
                            report.site.siteOrigin || "https://www.feezo.app",
                          )
                            ? "Copied"
                            : "Copy URL"}
                        </button>
                      </IndexingHint>
                      <IndexingHint title={tip.title} body={tip.body} next={tip.next}>
                        <span
                          tabIndex={0}
                          className={cn(
                            "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                            r.error
                              ? "border-amber-200 bg-amber-50 text-amber-950"
                              : pending
                                ? "border-amber-200 bg-amber-50 text-amber-900"
                                : r.indexed
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                  : "border-red-200 bg-red-50 text-red-900",
                          )}
                        >
                          {r.error
                            ? "error"
                            : pending
                              ? "pending"
                              : r.indexed
                                ? "indexed"
                                : "not indexed"}
                        </span>
                      </IndexingHint>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
      {popupUrl && popupRow && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[240] grid place-items-center bg-slate-950/55 p-3 sm:p-5"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setPopupUrl(null);
              }}
            >
              <TooltipProvider delayDuration={250}>
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="inspection-url-popup-title"
                  className="flex h-[min(860px,calc(100vh-1.5rem))] w-[min(1040px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[22px] border border-white/70 bg-white shadow-[0_28px_80px_-28px_rgba(15,23,42,0.55)]"
                >
                  <div className="h-1 bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#0F766E]" />
                  <div className="flex items-start justify-between gap-3 border-b border-[#E5E5E5] px-5 py-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                        Search Console URL
                      </p>
                      <h2
                        id="inspection-url-popup-title"
                        className="mt-1 break-all text-[15px] font-semibold tracking-tight text-black"
                      >
                        {popupProperUrl}
                      </h2>
                    </div>
                    <button
                      type="button"
                      aria-label="Close URL popup"
                      onClick={() => setPopupUrl(null)}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#E5E5E5] text-black/50 hover:border-black/20 hover:text-black"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-5 py-4">
                    <div className="rounded-2xl border border-[#0F766E]/20 bg-[#F0FDFA] px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0F766E]">
                          {popupQueueIndex >= 0
                            ? `Not indexed · ${popupQueueIndex + 1} of ${notIndexedRows.length}`
                            : popupRow.indexed
                              ? "Indexed URL"
                              : "Inspection URL"}
                        </p>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                            popupRow.indexed
                              ? "border-emerald-200 bg-white text-emerald-800"
                              : "border-red-200 bg-white text-red-800",
                          )}
                        >
                          {popupRow.coverageState || (popupRow.indexed ? "Indexed" : "Not indexed")}
                        </span>
                      </div>
                      <a
                        href={popupProperUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 block select-all break-all rounded-xl border border-[#0F766E]/15 bg-white px-3 py-2.5 font-mono text-[13px] font-medium leading-relaxed text-black hover:text-[#0F766E]"
                      >
                        {popupProperUrl}
                      </a>
                      {copyError ? (
                        <p className="mt-2 text-[12px] font-medium text-red-700">{copyError}</p>
                      ) : copiedUrl === popupProperUrl ? (
                        <p className="mt-2 text-[12px] font-medium text-[#0F766E]">
                          Copied. Paste this URL into Search Console.
                        </p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <IndexingHint
                          side="bottom"
                          title="Copy this URL"
                          body="Copies only the address shown in this popup."
                          next="Paste it into Search Console Inspect any URL."
                        >
                          <Button
                            type="button"
                            className="h-8 rounded-full bg-[#0F766E] px-3 text-[12px] hover:bg-[#0d655e]"
                            onClick={() => void openUrlPopup(popupRow.url)}
                          >
                            {copiedUrl === popupProperUrl ? (
                              <Check className="mr-1 h-3.5 w-3.5" />
                            ) : (
                              <Copy className="mr-1 h-3.5 w-3.5" />
                            )}
                            {copiedUrl === popupProperUrl ? "Copied" : "Copy URL"}
                          </Button>
                        </IndexingHint>
                        <IndexingHint
                          side="bottom"
                          title="Open this URL in Search Console"
                          body="Opens URL Inspection for this exact live URL on the feezo.app property."
                          next="If the inspect box is empty, paste the copied URL and press Enter. Then Request indexing if the page is not on Google."
                        >
                          <Button
                            asChild
                            type="button"
                            variant="outline"
                            className="h-8 rounded-full px-3 text-[12px]"
                          >
                            <a href={popupInspectUrl} target="_blank" rel="noreferrer">
                              <ExternalLink className="mr-1 h-3.5 w-3.5" />
                              Inspect this URL
                            </a>
                          </Button>
                        </IndexingHint>
                        <IndexingHint
                          side="bottom"
                          title="Open the live page"
                          body="Opens the proper https URL so you can confirm the page returns 200."
                          next="After the live page loads, return to Search Console and request indexing if needed."
                        >
                          <Button
                            asChild
                            type="button"
                            variant="outline"
                            className="h-8 rounded-full px-3 text-[12px]"
                          >
                            <a href={popupProperUrl} target="_blank" rel="noreferrer">
                              <ExternalLink className="mr-1 h-3.5 w-3.5" />
                              Open live URL
                            </a>
                          </Button>
                        </IndexingHint>
                        {popupQueueIndex >= 0 ? (
                          <div className="ml-auto flex items-center gap-1.5">
                            <IndexingHint
                              side="bottom"
                              title="Previous URL"
                              body="Opens the previous not-indexed URL in this popup and copies it."
                              next="Paste the new URL after clearing the inspect box."
                            >
                              <button
                                type="button"
                                aria-label="Previous URL"
                                disabled={popupQueueIndex <= 0}
                                onClick={() => {
                                  const previous = notIndexedRows[popupQueueIndex - 1];
                                  if (previous) void openUrlPopup(previous.url);
                                }}
                                className="grid h-8 w-8 place-items-center rounded-full border border-[#E5E5E5] bg-white text-black/60 disabled:opacity-40"
                              >
                                <ChevronLeft className="h-4 w-4" />
                              </button>
                            </IndexingHint>
                            <IndexingHint
                              side="bottom"
                              title="Next URL"
                              body="Opens the next not-indexed URL in this popup and copies it."
                              next="Clear the inspect box before pasting."
                            >
                              <button
                                type="button"
                                aria-label="Next URL"
                                disabled={popupQueueIndex >= notIndexedRows.length - 1}
                                onClick={() => {
                                  const next = notIndexedRows[popupQueueIndex + 1];
                                  if (next) void openUrlPopup(next.url);
                                }}
                                className="grid h-8 w-8 place-items-center rounded-full border border-[#E5E5E5] bg-white text-black/60 disabled:opacity-40"
                              >
                                <ChevronRight className="h-4 w-4" />
                              </button>
                            </IndexingHint>
                          </div>
                        ) : null}
                      </div>
                    </div>
                    {notIndexedRows.length > 0 ? (
                      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E5E5E5]">
                        <div className="flex items-center justify-between border-b border-[#F1F1F1] bg-[#FAFAFA] px-3 py-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-black/45">
                            Not indexed queue
                          </p>
                          <p className="text-[11px] text-black/45">
                            {
                              copiedQueue.filter((url) =>
                                notIndexedRows.some((row) => row.url === url),
                              ).length
                            }{" "}
                            of {notIndexedRows.length} copied
                          </p>
                        </div>
                        <ul className="min-h-0 flex-1 divide-y divide-[#F1F1F1] overflow-auto">
                          {notIndexedRows.map((row, index) => {
                            const active = row.url === popupRow.url;
                            const copied = copiedQueue.includes(row.url);
                            return (
                              <li key={row.url}>
                                <button
                                  type="button"
                                  onClick={() => void openUrlPopup(row.url)}
                                  className={cn(
                                    "flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left",
                                    active && "bg-[#F0FDFA]",
                                  )}
                                >
                                  <span className="min-w-0">
                                    <span className="block break-all font-mono text-[12px] font-semibold text-black/80">
                                      <span className="mr-1.5 tabular-nums text-black/35">
                                        {index + 1}.
                                      </span>
                                      {properInspectionUrl(row.url, row.path, siteOrigin)}
                                    </span>
                                    <span className="mt-0.5 block text-[11px] leading-relaxed text-black/45">
                                      {row.path}
                                    </span>
                                  </span>
                                  <span className="shrink-0 text-[11px] font-semibold text-[#0F766E]">
                                    {copied ? "Copied" : active ? "Current" : "Open"}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </div>
              </TooltipProvider>
            </div>,
            document.body,
          )
        : null}
    </TooltipProvider>
  );
}

function signed(n: number | null) {
  return n == null ? "—" : n > 0 ? `+${n}` : String(n);
}

function downloadDisavow(domains: SeoLinkingDomain[]) {
  const lines = [
    "# Feezo disavow candidates — review each domain before uploading to Google Search Console",
    `# Generated ${new Date().toISOString().slice(0, 10)}`,
    ...domains.flatMap((d) => [`# ${d.toxicReason}`, `domain:${d.domain}`]),
  ];
  const url = URL.createObjectURL(new Blob([`${lines.join("\n")}\n`], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "feezo-disavow.txt";
  a.click();
  URL.revokeObjectURL(url);
}

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

const BACKLINK_SOURCES = [
  { key: "moz", label: "Moz", metric: "DA" },
  { key: "bing", label: "Bing", metric: "" },
  { key: "ahrefs", label: "Ahrefs", metric: "DR" },
] as const;

function AuthorityCard({
  report,
  onReport,
}: {
  report: SeoGrowthReport;
  onReport: (r: SeoGrowthReport) => void;
}) {
  const [filter, setFilter] = useState<"all" | "toxic" | "new" | "lost">("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(50);
  const [dr, setDr] = useState("");
  const [busy, setBusy] = useState<"" | "upload" | "bing">("");
  const a = report.authority;
  if (!a) return null;

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setBusy("upload");
    try {
      const res = await importAhrefsBacklinks({
        fileBase64: toBase64(await file.arrayBuffer()),
        domainRating: dr.trim() === "" ? undefined : Number(dr),
      });
      onReport(res.report);
      toast.success(`Ahrefs import: ${res.import.domains} linking domains`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Import failed");
    } finally {
      setBusy("");
    }
  };

  const onSyncBing = async () => {
    setBusy("bing");
    try {
      const res = await syncSeoGrowthBing();
      onReport(res.report);
      toast.success("Bing backlinks synced");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Bing sync failed");
    } finally {
      setBusy("");
    }
  };

  const base =
    filter === "toxic" ? a.toxicDomains : filter === "new" ? a.newDomains : a.linkingDomains;
  const needle = q.trim().toLowerCase();
  const rows = needle
    ? base.filter((d) => d.domain.includes(needle) || d.anchor.toLowerCase().includes(needle))
    : base;
  const hasAny = BACKLINK_SOURCES.some((s) => a.sources?.[s.key]?.current);

  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-black">Authority & backlinks · {a.target}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {report.measurement.bingConfigured ? (
            <Button
              size="sm"
              variant="outline"
              className="h-7 rounded-lg text-[11px]"
              disabled={busy !== ""}
              onClick={() => void onSyncBing()}
            >
              {busy === "bing" ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
              Sync Bing
            </Button>
          ) : null}
          <Input
            value={dr}
            onChange={(e) => setDr(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
            placeholder="Your DR"
            className="h-7 w-20 rounded-lg text-[11px]"
            title="Optional: your Ahrefs Domain Rating from the Overview page"
          />
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-7 cursor-pointer rounded-lg text-[11px]"
          >
            <label>
              {busy === "upload" ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
              Upload Ahrefs CSV
              <input
                type="file"
                accept=".csv,.tsv,.txt,text/csv"
                className="hidden"
                disabled={busy !== ""}
                onChange={(e) => {
                  void onUpload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </Button>
          {a.toxicDomains.length > 0 ? (
            <Button
              size="sm"
              variant="outline"
              className="h-7 rounded-lg text-[11px]"
              onClick={() => downloadDisavow(a.toxicDomains)}
            >
              Download disavow ({a.toxicDomains.length})
            </Button>
          ) : null}
        </div>
      </div>
      <SourceProblem source={report.sources?.moz ?? null} label="Moz" />
      <SourceProblem source={report.sources?.bing ?? null} label="Bing" />

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {BACKLINK_SOURCES.map((s) => {
          const src = a.sources?.[s.key];
          const cur = src?.current;
          return (
            <div key={s.key} className="rounded-xl border border-[#F1F1F1] px-3 py-2">
              <p className="text-[11px] text-black/45">
                {s.label}
                {cur ? ` · ${cur.day}` : ""}
              </p>
              {cur ? (
                <p className="text-[13px] tabular-nums text-black">
                  {s.metric && cur.domainAuthority != null ? (
                    <>
                      <span className="text-lg font-semibold">
                        {s.metric} {cur.domainAuthority}
                      </span>
                      <Delta n={src.change.authority} />
                      <span className="text-black/40"> · </span>
                    </>
                  ) : null}
                  <span className="font-semibold">{cur.linkingRootDomains ?? "—"}</span> domains
                  <Delta n={src.change.linkingRootDomains} />
                  {s.key === "moz" && cur.spamScore != null ? (
                    <span className="text-black/45"> · spam {cur.spamScore}%</span>
                  ) : null}
                </p>
              ) : (
                <GrowthFixTip {...MEASUREMENT_FIX[s.key]} className="mt-1" />
              )}
            </div>
          );
        })}
      </div>

      {!hasAny ? null : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(
              [
                ["all", `All (${a.totalDomains})`],
                ["toxic", `Toxic (${a.toxicDomains.length})`],
                ["new", `New (${a.newDomains.length})`],
                ["lost", `Lost (${a.lostDomains?.length ?? 0})`],
              ] as const
            ).map(([k, label]) => (
              <Button
                key={k}
                size="sm"
                variant={filter === k ? "default" : "outline"}
                className="h-7 rounded-full text-[11px]"
                onClick={() => {
                  setFilter(k);
                  setLimit(50);
                }}
              >
                {label}
              </Button>
            ))}
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setLimit(50);
              }}
              placeholder="Search domain or anchor"
              className="h-7 w-56 rounded-lg text-[11px]"
            />
          </div>
          {filter === "lost" ? (
            (a.lostDomains ?? []).length === 0 ? (
              <p className="mt-3 text-[12px] text-black/40">
                No lost linking domains since the previous check.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[#F1F1F1] text-[12px]">
                {(a.lostDomains ?? [])
                  .filter((d) => !needle || d.domain.includes(needle))
                  .map((d) => (
                    <li key={d.domain} className="flex justify-between gap-2 py-1.5">
                      <span className="text-black/75">
                        {d.domain}
                        <span className="ml-2 text-[10px] uppercase tracking-wide text-black/35">
                          {d.sources.join(" · ")}
                        </span>
                      </span>
                      <span className="tabular-nums text-amber-800">
                        {d.domainRating != null ? `DR ${d.domainRating} · ` : ""}lost
                      </span>
                    </li>
                  ))}
              </ul>
            )
          ) : rows.length === 0 ? (
            <p className="mt-3 text-[12px] text-black/40">No linking domains match.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[#F1F1F1] text-[12px]">
              {rows.slice(0, limit).map((d) => (
                <li
                  key={d.domain}
                  className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-black/80">
                      {d.domain}
                      {d.isNew ? <span className="ml-1 text-emerald-700">(new)</span> : null}
                      <span className="ml-2 text-[10px] uppercase tracking-wide text-black/35">
                        {d.sources.join(" · ")}
                      </span>
                    </p>
                    {d.anchor || d.sampleUrl ? (
                      <p className="truncate text-[11px] text-black/45" title={d.sampleUrl}>
                        {d.anchor ? `"${d.anchor}"` : ""}
                        {d.anchor && d.sampleUrl ? " · " : ""}
                        {d.sampleUrl}
                      </p>
                    ) : null}
                  </div>
                  <span className="flex shrink-0 items-center gap-2 tabular-nums text-black/55">
                    {d.domainAuthority != null ? `DA ${d.domainAuthority}` : null}
                    {d.domainRating != null ? `DR ${d.domainRating}` : null}
                    {d.spamScore != null ? ` · spam ${d.spamScore}` : null}
                    {` · ${d.links} link${d.links === 1 ? "" : "s"}`}
                    {d.traffic != null ? ` · ${d.traffic.toLocaleString()} visits/mo` : null}
                    {d.dofollowLinks != null ? ` (${d.dofollowLinks} dofollow)` : null}
                    {d.toxicReason ? (
                      <span
                        className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-900"
                        title={d.toxicReason}
                      >
                        toxic
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {filter !== "lost" && rows.length > limit ? (
            <Button
              size="sm"
              variant="ghost"
              className="mt-2 h-7 text-[11px]"
              onClick={() => setLimit((n) => n + 100)}
            >
              Show more ({rows.length - limit} left)
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

function Sparkline({
  points,
  label,
}: {
  points: Array<{ date: string; value: number }>;
  label: string;
}) {
  if (points.length < 2) return null;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const w = 220;
  const h = 44;
  const d = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = h - 4 - ((p.value - min) / span) * (h - 8);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  return (
    <div>
      <p className="text-[11px] text-black/45">
        {label} · {first.date.slice(0, 7)} → {last.date.slice(0, 7)}
      </p>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 h-11 w-full" role="img" aria-label={label}>
        <path d={d} fill="none" stroke="#f97316" strokeWidth="2" />
      </svg>
      <p className="text-[11px] tabular-nums text-black/55">
        {first.value} → <span className="font-semibold text-black">{last.value}</span>
      </p>
    </div>
  );
}

function AhrefsCard({
  report,
  onReport,
}: {
  report: SeoGrowthReport;
  onReport: (r: SeoGrowthReport) => void;
}) {
  const [busy, setBusy] = useState<"" | "sync" | "test">("");
  const ah: SeoAhrefs | undefined = report.authority?.ahrefs;
  if (!ah) return null;

  const onSync = async () => {
    setBusy("sync");
    try {
      const res = await syncSeoGrowthAhrefs();
      onReport(res.report);
      toast.success("Ahrefs synced");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Ahrefs sync failed");
    } finally {
      setBusy("");
    }
  };
  const onTest = async () => {
    setBusy("test");
    try {
      const { test } = await testAhrefsConnection();
      if (test.ok) {
        const units =
          test.limits?.unitsLimit != null
            ? ` · ${test.limits.unitsUsed ?? 0}/${test.limits.unitsLimit} units`
            : "";
        toast.success(
          `Ahrefs key works · ${test.target} DR ${test.domainRating ?? "—"} · ${test.limits?.subscription || test.plan}${units}`,
        );
      } else {
        toast.error(test.error ?? "Ahrefs key failed");
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Ahrefs test failed");
    } finally {
      setBusy("");
    }
  };

  const unitsPct =
    ah.units?.limit && ah.units.used != null
      ? Math.min(100, Math.round((ah.units.used / ah.units.limit) * 100))
      : null;
  const tiles: Array<{ label: string; value: string; sub?: string }> = [
    {
      label: "Domain Rating",
      value: ah.domainRating != null ? String(ah.domainRating) : "—",
      sub: ah.ahrefsRank != null ? `Ahrefs Rank ${ah.ahrefsRank.toLocaleString()}` : undefined,
    },
  ];
  if (ah.backlinks) {
    tiles.push(
      {
        label: "Live backlinks",
        value: ah.backlinks.live.toLocaleString(),
        sub: `${ah.backlinks.allTime.toLocaleString()} all time`,
      },
      {
        label: "Live referring domains",
        value: ah.backlinks.refdomainsLive.toLocaleString(),
        sub: `${ah.backlinks.refdomainsAllTime.toLocaleString()} all time`,
      },
    );
  }
  if (ah.organic) {
    tiles.push({
      label: "Organic traffic (est.)",
      value: ah.organic.traffic.toLocaleString(),
      sub: `${ah.organic.keywords.toLocaleString()} keywords · ${ah.organic.keywordsTop3} in top 3`,
    });
  }
  if (ah.audit) {
    tiles.push({
      label: "Site Audit health",
      value: ah.audit.healthScore != null ? `${ah.audit.healthScore}` : "—",
      sub: `${ah.audit.errors ?? 0} errors · ${ah.audit.warnings ?? 0} warnings`,
    });
  }

  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-black">
          Ahrefs API
          <span className="ml-2 rounded-full border border-[#E5E5E5] px-2 py-0.5 text-[10px] font-medium uppercase text-black/50">
            {ah.plan}
          </span>
          {ah.day ? (
            <span className="ml-2 text-[11px] font-normal text-black/40">{ah.day}</span>
          ) : null}
        </h2>
        {ah.configured ? (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-7 rounded-lg text-[11px]"
              disabled={busy !== ""}
              onClick={() => void onTest()}
            >
              {busy === "test" ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
              Test key
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 rounded-lg text-[11px]"
              disabled={busy !== ""}
              onClick={() => void onSync()}
            >
              {busy === "sync" ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
              Sync Ahrefs
            </Button>
          </div>
        ) : null}
      </div>
      <SourceProblem source={report.sources?.ahrefsApi ?? null} label="Ahrefs API" />

      {!ah.configured ? (
        <GrowthFixTip {...MEASUREMENT_FIX.ahrefsApi} className="mt-2" />
      ) : ah.day == null ? (
        <p className="mt-2 text-[12px] text-black/40">No Ahrefs sync yet — press Sync Ahrefs.</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-xl border border-[#F1F1F1] px-3 py-2">
                <p className="text-[11px] text-black/45">{t.label}</p>
                <p className="text-lg font-semibold tabular-nums text-black">{t.value}</p>
                {t.sub ? <p className="text-[11px] text-black/45">{t.sub}</p> : null}
              </div>
            ))}
          </div>

          {ah.drHistory.length > 1 || ah.refdomainsHistory.length > 1 ? (
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Sparkline points={ah.drHistory} label="Domain Rating, 12 months" />
              <Sparkline points={ah.refdomainsHistory} label="Referring domains, 12 months" />
            </div>
          ) : null}

          {ah.competitors.length > 0 ? (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
                Competitor benchmark
              </p>
              <div className="mt-1 overflow-x-auto">
                <table className="w-full text-[12px]">
                  <thead className="text-left text-[11px] text-black/45">
                    <tr>
                      <th className="py-1 pr-3 font-medium">Domain</th>
                      <th className="py-1 pr-3 text-right font-medium">DR</th>
                      <th className="py-1 pr-3 text-right font-medium">Ref. domains</th>
                      <th className="py-1 pr-3 text-right font-medium">Org. traffic</th>
                      <th className="py-1 text-right font-medium">Keywords (top 3)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F1F1] tabular-nums">
                    {ah.competitors.map((c) => (
                      <tr
                        key={c.domain}
                        className={c.domain === report.authority?.target ? "font-semibold" : ""}
                      >
                        <td className="py-1.5 pr-3 text-black/80">{c.domain}</td>
                        <td className="py-1.5 pr-3 text-right">{c.dr ?? "—"}</td>
                        <td className="py-1.5 pr-3 text-right">
                          {c.refdomains?.toLocaleString() ?? "—"}
                        </td>
                        <td className="py-1.5 pr-3 text-right">
                          {c.orgTraffic?.toLocaleString() ?? "—"}
                        </td>
                        <td className="py-1.5 text-right">
                          {c.orgKeywords != null
                            ? `${c.orgKeywords.toLocaleString()} (${c.orgKeywordsTop3 ?? 0})`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {ah.brokenBacklinks.length > 0 ? (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
                  Broken backlinks · 301 these URLs
                </p>
                <ul className="mt-1 divide-y divide-[#F1F1F1] text-[12px]">
                  {ah.brokenBacklinks.slice(0, 15).map((b) => (
                    <li key={`${b.from}-${b.to}`} className="py-1.5">
                      <p className="truncate text-black/80" title={b.to}>
                        {b.to.replace(/^https?:\/\/[^/]+/, "") || "/"}
                        <span className="ml-1 text-red-700">{b.httpCode ?? ""}</span>
                      </p>
                      <p className="truncate text-[11px] text-black/45" title={b.from}>
                        from {b.from} · DR {b.dr ?? "—"}
                        {b.dofollow ? "" : " · nofollow"}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {ah.anchors.length > 0 ? (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
                  Anchor text profile
                </p>
                <ul className="mt-1 divide-y divide-[#F1F1F1] text-[12px]">
                  {ah.anchors.slice(0, 15).map((x) => (
                    <li key={x.anchor} className="flex justify-between gap-2 py-1.5">
                      <span className="min-w-0 truncate text-black/75">
                        {x.anchor || "(empty)"}
                      </span>
                      <span className="flex shrink-0 items-center gap-2 tabular-nums text-black/55">
                        {x.refdomains} domains · {x.links} links
                        {x.spam ? (
                          <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-900">
                            spam
                          </span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {ah.audit && ah.audit.issues.length > 0 ? (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
                  Site Audit issues
                </p>
                <ul className="mt-1 divide-y divide-[#F1F1F1] text-[12px]">
                  {ah.audit.issues.map((x) => (
                    <li key={x.name} className="flex justify-between gap-2 py-1.5">
                      <span className="min-w-0 truncate text-black/75">
                        <span
                          className={cn(
                            "mr-1.5 inline-block h-2 w-2 rounded-full",
                            x.importance === "Error" ? "bg-red-500" : "bg-amber-400",
                          )}
                        />
                        {x.name}
                      </span>
                      <span className="shrink-0 tabular-nums text-black/55">
                        {x.urls} URLs{x.new ? ` · +${x.new} new` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          {ah.plan === "free" ? (
            <p className="mt-3 text-[11px] text-black/45">
              Free key: Domain Rating for the site, linking domains and competitors. Set
              AHREFS_API_PLAN=paid on an Ahrefs API plan for backlinks, anchors, broken links,
              history, Site Audit and competitor traffic.
            </p>
          ) : null}
          {unitsPct != null && ah.units ? (
            <div className="mt-3">
              <p className="text-[11px] text-black/45">
                API units {ah.units.used?.toLocaleString()} / {ah.units.limit?.toLocaleString()}
                {ah.units.thisSync != null
                  ? ` · last sync ${ah.units.thisSync.toLocaleString()}`
                  : ""}
                {ah.units.resetDate ? ` · resets ${ah.units.resetDate.slice(0, 10)}` : ""}
              </p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-black/5">
                <div
                  className={cn("h-full", unitsPct >= 90 ? "bg-red-500" : "bg-orange-500")}
                  style={{ width: `${unitsPct}%` }}
                />
              </div>
            </div>
          ) : null}
        </>
      )}
      <p className="mt-3 text-[10px] text-black/35">
        <a href="https://ahrefs.com/" target="_blank" rel="noreferrer" className="underline">
          {ah.attribution}
        </a>
      </p>
    </div>
  );
}

function Delta({ n }: { n: number | null }) {
  if (n == null) return null;
  return (
    <span
      className={cn(
        "ml-1 text-[11px] font-medium",
        n < 0 ? "text-red-700" : n > 0 ? "text-emerald-700" : "text-black/40",
      )}
    >
      {signed(n)}
    </span>
  );
}

function Ga4OrganicCard({ report }: { report: SeoGrowthReport }) {
  const g = report.ga4;
  if (!g.configured) {
    return (
      <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
        <h2 className="text-sm font-semibold text-black">GA4 · Organic Search</h2>
        <GrowthFixTip {...MEASUREMENT_FIX.ga4} className="mt-2" />
      </div>
    );
  }
  const metrics: Array<{ label: string; lw: string; tw: string; chg: number | null }> = g.thisWeek
    ? [
        {
          label: "Sessions",
          lw: String(g.lastWeek.sessions),
          tw: String(g.thisWeek.sessions),
          chg: g.change.sessions,
        },
        {
          label: "Users",
          lw: String(g.lastWeek.users),
          tw: String(g.thisWeek.users),
          chg: g.change.users,
        },
        {
          label: "Engaged sessions",
          lw: String(g.lastWeek.engagedSessions),
          tw: String(g.thisWeek.engagedSessions),
          chg: g.change.engagedSessions,
        },
        {
          label: "Engagement rate",
          lw: ratePct(g.lastWeek.engagementRate),
          tw: ratePct(g.thisWeek.engagementRate),
          chg: g.change.engagementRate,
        },
        {
          label: "Avg engagement / user",
          lw: secsTxt(g.lastWeek.avgEngagementSeconds),
          tw: secsTxt(g.thisWeek.avgEngagementSeconds),
          chg: g.change.avgEngagementSeconds,
        },
        {
          label: "Key events",
          lw: String(g.lastWeek.keyEvents),
          tw: String(g.thisWeek.keyEvents),
          chg: g.change.keyEvents,
        },
        {
          label: "Key event rate",
          lw: ratePct(g.lastWeek.keyEventRate),
          tw: ratePct(g.thisWeek.keyEventRate),
          chg: g.change.keyEventRate,
        },
      ]
    : [];
  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
      <h2 className="text-sm font-semibold text-black">GA4 · Organic Search (LW → TW)</h2>
      <SourceProblem source={report.sources?.ga4 ?? null} label="GA4" />
      {!g.hasData ? (
        <p className="mt-2 text-[12px] text-black/40">
          No organic GA4 data synced for these weeks.
        </p>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <ul className="divide-y divide-[#F1F1F1] text-[12px]">
            {metrics.map((m) => (
              <li key={m.label} className="flex justify-between gap-3 py-1.5">
                <span className="text-black/70">{m.label}</span>
                <span className="shrink-0 tabular-nums text-black/55">
                  {m.lw} → {m.tw} ({pct(m.chg)})
                </span>
              </li>
            ))}
          </ul>
          <div className="space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
                AI referrals (all channels)
              </p>
              <ul className="mt-1 divide-y divide-[#F1F1F1] text-[12px]">
                {g.aiReferrals.map((a) => (
                  <li key={a.source} className="flex justify-between gap-3 py-1.5">
                    <span className="text-black/70">{a.source}</span>
                    <span className="shrink-0 tabular-nums text-black/55">
                      {a.lastWeek.sessions} → {a.thisWeek.sessions} sess · {a.thisWeek.keyEvents}{" "}
                      key
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
                Organic landings without key events (TW)
              </p>
              {g.landingsNoConversion.length === 0 ? (
                <p className="mt-1 text-[12px] text-black/40">
                  None — every organic landing converted.
                </p>
              ) : (
                <ul className="mt-1 divide-y divide-[#F1F1F1] text-[12px]">
                  {g.landingsNoConversion.slice(0, 8).map((l) => (
                    <li key={l.path} className="flex justify-between gap-3 py-1.5">
                      <span className="truncate text-black/70">{l.path}</span>
                      <span className="shrink-0 tabular-nums text-black/55">
                        {l.thisWeek.sessions} sess · {ratePct(l.thisWeek.engagementRate)} engaged
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
