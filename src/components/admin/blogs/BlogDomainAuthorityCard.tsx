import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Loader2, RefreshCcw, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { toast } from "sonner";

import {
  fetchBlogSeoDomainMetrics,
  refreshBlogSeoDomainMetrics,
  type BlogSeoDomainMetrics,
  type BlogSeoLinkingDiscovery,
} from "@/lib/api/blog-seo";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type Props = {
  className?: string;
  compact?: boolean;
};

export function BlogDomainAuthorityCardSkeleton({
  className,
  compact,
}: Props) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-white/10 bg-[#0B1220] text-white",
        className,
      )}
      aria-busy="true"
      aria-label="Loading domain analysis"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="space-y-2">
          <Skeleton className="h-2.5 w-36 rounded-full bg-white/10" />
          <Skeleton className="h-4 w-24 rounded-full bg-white/15" />
          {!compact ? (
            <Skeleton className="h-3 w-48 rounded-full bg-white/8" />
          ) : null}
        </div>
        <Skeleton className="h-8 w-20 rounded-full bg-white/10" />
      </div>

      <div className="grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 bg-[#0B1220] px-4 py-3">
            <Skeleton className="h-2.5 w-16 rounded-full bg-white/10" />
            <Skeleton className="h-7 w-10 rounded-md bg-white/15" />
            <Skeleton className="h-3 w-20 rounded-full bg-white/8" />
          </div>
        ))}
      </div>

      <div className="space-y-2 border-b border-white/10 px-4 py-3">
        <Skeleton className="h-2 w-full rounded-full bg-white/10" />
        <div className="flex justify-between gap-2">
          <Skeleton className="h-2.5 w-40 rounded-full bg-white/8" />
          <Skeleton className="h-2.5 w-24 rounded-full bg-white/8" />
        </div>
      </div>

      <div className={cn("grid gap-px bg-white/10", compact ? "grid-cols-1" : "lg:grid-cols-2")}>
        {Array.from({ length: 2 }).map((_, col) => (
          <div key={col} className="space-y-3 bg-[#0B1220] px-4 py-3">
            <div className="flex justify-between">
              <Skeleton className="h-3 w-28 rounded-full bg-white/12" />
              <Skeleton className="h-2.5 w-6 rounded-full bg-white/8" />
            </div>
            {Array.from({ length: compact ? 3 : 4 }).map((_, row) => (
              <div key={row} className="flex items-center justify-between gap-3">
                <Skeleton className="h-3 w-[70%] rounded-full bg-white/10" />
                <Skeleton className="h-3 w-6 rounded-full bg-white/15" />
              </div>
            ))}
          </div>
        ))}
      </div>

      {!compact ? (
        <div className="space-y-3 border-t border-white/10 px-4 py-3">
          <Skeleton className="h-3 w-48 rounded-full bg-white/12" />
          <div className="flex h-28 items-end gap-2 px-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton
                key={i}
                className="flex-1 rounded-t bg-white/10"
                style={{ height: `${35 + ((i * 17) % 50)}%` }}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function fmt(n: number | null | undefined, fallback = "—") {
  if (n === null || n === undefined || Number.isNaN(n)) return fallback;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function shortDate(iso: string) {
  const d = new Date(iso.includes("T") ? iso : `${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: "numeric", day: "numeric" });
}

function GrowthPill({ delta }: { delta: number | null }) {
  if (delta === null || delta === undefined) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/60">
        <Minus className="h-3 w-3" />
        No trend yet
      </span>
    );
  }
  if (delta > 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
        <TrendingUp className="h-3 w-3" />
        +{fmt(delta)} growth
      </span>
    );
  }
  if (delta < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 text-[11px] font-semibold text-red-200">
        <TrendingDown className="h-3 w-3" />
        {fmt(delta)} drop
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/60">
      <Minus className="h-3 w-3" />
      Flat
    </span>
  );
}

function DiscoveriesChart({ rows }: { rows: BlogSeoLinkingDiscovery[] }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.discovered, r.lost)));
  if (rows.length === 0) {
    return (
      <p className="px-1 py-6 text-center text-[12px] text-white/40">
        No linking-domain discoveries yet. Paste Moz Domain Analysis into SEO settings.
      </p>
    );
  }
  return (
    <div className="flex h-36 items-end gap-2 px-1 pt-2">
      {rows.map((row) => {
        const discoveredH = Math.max(6, Math.round((row.discovered / max) * 100));
        const lostH = row.lost > 0 ? Math.max(4, Math.round((row.lost / max) * 100)) : 0;
        return (
          <div key={row.date} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <div className="flex h-24 w-full items-end justify-center gap-0.5">
              {lostH > 0 ? (
                <div
                  className="w-[38%] rounded-t bg-[#F87171]/80"
                  style={{ height: `${lostH}%` }}
                  title={`${row.lost} lost`}
                />
              ) : null}
              <div
                className="w-[52%] rounded-t bg-[#34D399]"
                style={{ height: `${discoveredH}%` }}
                title={`${row.discovered} discovered`}
              />
            </div>
            <span className="truncate text-[10px] text-white/45">{shortDate(row.date)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function BlogDomainAuthorityCard({ className, compact }: Props) {
  const [data, setData] = useState<BlogSeoDomainMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchBlogSeoDomainMetrics(false);
      setData(res.domain);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not load domain authority");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await refreshBlogSeoDomainMetrics();
      setData(res.domain);
      toast.success("Domain metrics refreshed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  };

  const topPages = useMemo(() => (data?.topPages ?? []).slice(0, compact ? 3 : 8), [data, compact]);
  const topLinkers = useMemo(
    () => (data?.topLinkingDomains ?? []).slice(0, compact ? 4 : 10),
    [data, compact],
  );
  const discoveries = useMemo(
    () => (data?.linkingDiscoveries ?? []).slice(- (compact ? 5 : 12)),
    [data, compact],
  );

  if (loading && !data) {
    return <BlogDomainAuthorityCardSkeleton className={className} compact={compact} />;
  }

  if (!data) return null;

  const da = data.domainAuthority;
  const target = data.domainAuthorityTarget;
  const progress = data.progressToTarget;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-[#E5E5E5] bg-[#0B1220] text-white",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
            Domain analysis · {data.domain}
          </p>
          <p className="mt-1 text-[15px] font-semibold">{data.stage.label}</p>
          {!compact ? (
            <p className="mt-0.5 text-[12px] text-white/55">{data.stage.hint}</p>
          ) : null}
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8 rounded-full border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
          disabled={refreshing}
          onClick={() => void onRefresh()}
        >
          {refreshing ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCcw className="mr-1.5 h-3.5 w-3.5" />
          )}
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-4">
        <div className="bg-[#0B1220] px-4 py-3">
          <p className="text-[11px] text-white/45">Domain Authority</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#F472B6]">
            {fmt(da)}
          </p>
          <div className="mt-1.5">
            <GrowthPill delta={data.growth.authorityDelta} />
          </div>
        </div>
        <div className="bg-[#0B1220] px-4 py-3">
          <p className="text-[11px] text-white/45">Linking Root Domains</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#F472B6]">
            {fmt(data.linkingRootDomains)}
          </p>
          <p className="mt-1.5 text-[11px] text-white/50">
            Target DA {fmt(target)} · {progress}%
          </p>
        </div>
        <div className="bg-[#0B1220] px-4 py-3">
          <p className="text-[11px] text-white/45">Ranking Keywords</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#F472B6]">
            {fmt(data.rankingKeywords)}
          </p>
        </div>
        <div className="bg-[#0B1220] px-4 py-3">
          <p className="text-[11px] text-white/45">Spam Score</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#F472B6]">
            {fmt(data.spamScore)}
          </p>
        </div>
      </div>

      <div className="space-y-2 border-b border-white/10 px-4 py-3">
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F472B6] to-[#8fca4a] transition-all"
            style={{ width: `${Math.max(4, progress)}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/45">
          <span>
            Source: {data.source || "manual"}
            {data.checkedAt ? ` · updated ${new Date(data.checkedAt).toLocaleDateString()}` : ""}
          </span>
          <Link
            to="/super-admin/blogs/seo"
            className="font-semibold text-[#8fca4a] underline-offset-2 hover:underline"
          >
            Manage Moz details
          </Link>
        </div>
      </div>

      <div className={cn("grid gap-px bg-white/10", compact ? "grid-cols-1" : "lg:grid-cols-2")}>
        <div className="bg-[#0B1220] px-4 py-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="text-[12px] font-semibold text-white/80">Top Pages by Links</p>
            <span className="text-[10px] uppercase tracking-wide text-white/35">PA</span>
          </div>
          {topPages.length === 0 ? (
            <p className="py-4 text-[12px] text-white/40">No page authority rows yet.</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {topPages.map((page) => (
                <li
                  key={page.url}
                  className="flex items-center justify-between gap-3 py-2 text-[12px]"
                >
                  <span className="min-w-0 truncate text-white/75" title={page.url}>
                    {page.url}
                  </span>
                  <span className="shrink-0 tabular-nums font-semibold text-[#F472B6]">
                    {fmt(page.pageAuthority)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#0B1220] px-4 py-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="text-[12px] font-semibold text-white/80">Top Linking Domains</p>
            <span className="text-[10px] uppercase tracking-wide text-white/35">DA</span>
          </div>
          {topLinkers.length === 0 ? (
            <p className="py-4 text-[12px] text-white/40">No linking domains yet.</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {topLinkers.map((linker) => (
                <li
                  key={linker.domain}
                  className="flex items-center justify-between gap-3 py-2 text-[12px]"
                >
                  <span className="min-w-0 truncate text-white/75" title={linker.domain}>
                    {linker.domain}
                  </span>
                  <span className="shrink-0 tabular-nums font-semibold text-[#F472B6]">
                    {fmt(linker.domainAuthority)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {!compact ? (
        <div className="border-t border-white/10 px-4 py-3">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-white/80">
              Discovered and Lost Linking Domains
            </p>
            <div className="flex items-center gap-3 text-[10px] text-white/45">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[#34D399]" /> Discovered
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[#F87171]/80" /> Lost
              </span>
            </div>
          </div>
          <DiscoveriesChart rows={discoveries} />
        </div>
      ) : null}

      {!compact ? (
        <p className="border-t border-white/10 px-4 py-3 text-[11px] leading-relaxed text-white/40">
          Moz Domain Analysis is proprietary — paste DA, top pages (PA), linking domains, and
          discoveries in SEO settings. Refresh also tries free public Adnave
          {data.providers.openPageRank ? " + Open PageRank" : ""}.
        </p>
      ) : null}
    </div>
  );
}
