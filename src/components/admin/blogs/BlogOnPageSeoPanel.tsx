import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";

import {
  BlogDomainAuthorityCard,
  BlogDomainAuthorityCardSkeleton,
} from "./BlogDomainAuthorityCard";
import {
  SEO_GROUP_LABELS,
  type SeoCheck,
  type SeoGradeResult,
} from "./blogSeoGradeLogic";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

type Props = {
  grade: SeoGradeResult;
  published: boolean;
  className?: string;
  /** Sticky right-rail layout for the blog editor */
  variant?: "inline" | "sidebar";
};

export function BlogOnPageSeoPanelSkeleton({
  className,
  variant = "sidebar",
}: {
  className?: string;
  variant?: "inline" | "sidebar";
}) {
  const sidebar = variant === "sidebar";
  return (
    <div
      className={cn(
        "space-y-4",
        sidebar &&
          "rounded-[1.75rem] border border-[#E8E8E8] bg-gradient-to-b from-white to-[#F7F8FA] p-4 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.45)]",
        className,
      )}
      aria-busy="true"
      aria-label="Loading SEO grader"
    >
      {sidebar ? (
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] pb-3">
          <div className="space-y-2">
            <Skeleton className="h-2.5 w-20 rounded-full bg-black/[0.06]" />
            <Skeleton className="h-4 w-36 rounded-full bg-black/[0.08]" />
          </div>
          <Skeleton className="h-11 w-11 rounded-2xl bg-amber-100/80" />
        </div>
      ) : null}

      <BlogDomainAuthorityCardSkeleton compact={sidebar} />

      <div className="rounded-2xl border border-[#E5E5E5] bg-[#0B1220] p-4">
        <div className={cn("flex flex-col gap-4", !sidebar && "sm:flex-row sm:items-center")}>
          <Skeleton className="mx-auto h-24 w-24 rounded-full bg-white/10 sm:mx-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-28 rounded-full bg-white/10" />
            <Skeleton className="h-4 w-48 rounded-full bg-white/12" />
            <Skeleton className="h-3 w-40 rounded-full bg-white/8" />
          </div>
        </div>
      </div>

      <div className="space-y-2 rounded-2xl border border-amber-200/70 bg-amber-50/70 p-3">
        <Skeleton className="h-3 w-36 rounded-full bg-amber-200/70" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex gap-2">
            <Skeleton className="mt-0.5 h-4 w-4 rounded-full bg-amber-200/80" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-[66%] rounded-full bg-amber-200/60" />
              <Skeleton className="h-3 w-full rounded-full bg-amber-100/80" />
            </div>
          </div>
        ))}
      </div>

      <div className={cn("grid gap-3", !sidebar && "sm:grid-cols-2")}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="space-y-2.5 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-3"
          >
            <Skeleton className="h-2.5 w-20 rounded-full bg-black/[0.06]" />
            {Array.from({ length: 3 }).map((_, j) => (
              <div key={j} className="flex gap-2">
                <Skeleton className="h-4 w-4 rounded-full bg-black/[0.06]" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-[75%] rounded-full bg-black/[0.07]" />
                  <Skeleton className="h-2.5 w-full rounded-full bg-black/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: SeoCheck["status"] }) {
  if (status === "pass") {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />;
  }
  if (status === "warn") {
    return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />;
  }
  return <XCircle className="h-4 w-4 shrink-0 text-red-600" />;
}

function ringColor(tone: SeoGradeResult["tone"]) {
  switch (tone) {
    case "excellent":
      return "#059669";
    case "good":
      return "#0F766E";
    case "needs_work":
      return "#D97706";
    default:
      return "#DC2626";
  }
}

export function BlogOnPageSeoPanel({
  grade,
  published,
  className,
  variant = "inline",
}: Props) {
  const sidebar = variant === "sidebar";
  const groups = (
    ["essentials", "onpage", "content", "readability", "trust"] as const
  ).map((group) => ({
    group,
    label: SEO_GROUP_LABELS[group],
    items: grade.checks.filter((c) => c.group === group),
  }));

  const challenges = grade.checks
    .filter((c) => c.status !== "pass" && c.fix)
    .sort((a, b) => {
      if (a.status === b.status) return 0;
      return a.status === "fail" ? -1 : 1;
    })
    .slice(0, sidebar ? 8 : 5);

  const circumference = 2 * Math.PI * 42;
  const offset = circumference - (grade.score / 100) * circumference;
  const color = ringColor(grade.tone);

  return (
    <div
      className={cn(
        "space-y-4",
        sidebar &&
          "rounded-[1.75rem] border border-[#E8E8E8] bg-gradient-to-b from-white to-[#F7F8FA] p-4 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.45)]",
        className,
      )}
    >
      {sidebar ? (
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] pb-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-black/35">
              Live grader
            </p>
            <p className="mt-1 text-[16px] font-semibold tracking-tight text-black">
              Score & challenges
            </p>
          </div>
          <div
            className={cn(
              "flex h-11 min-w-11 flex-col items-center justify-center rounded-2xl px-2.5",
              grade.tone === "excellent" && "bg-emerald-50 text-emerald-800",
              grade.tone === "good" && "bg-teal-50 text-teal-800",
              grade.tone === "needs_work" && "bg-amber-50 text-amber-900",
              grade.tone === "critical" && "bg-red-50 text-red-800",
            )}
          >
            <span className="text-[15px] font-bold tabular-nums leading-none">
              {grade.score}
            </span>
            <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wide opacity-70">
              /100
            </span>
          </div>
        </div>
      ) : null}

      <BlogDomainAuthorityCard compact={sidebar} />

      <div
        className={cn(
          "flex flex-col gap-4 rounded-2xl border border-[#E5E5E5] bg-[#0B1220] p-4 text-white",
          !sidebar && "sm:flex-row sm:items-center sm:gap-5",
        )}
      >
        <div
          className={cn(
            "relative mx-auto shrink-0",
            sidebar ? "h-24 w-24" : "h-28 w-28 sm:mx-0",
          )}
        >
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="8"
            />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke={color}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-[stroke-dashoffset] duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={cn(
                "font-bold tabular-nums leading-none",
                sidebar ? "text-2xl" : "text-3xl",
              )}
            >
              {grade.score}
            </span>
            <span className="mt-1 text-[10px] uppercase tracking-[0.14em] text-white/50">
              SEO
            </span>
          </div>
        </div>

        <div
          className={cn(
            "min-w-0 flex-1",
            sidebar ? "text-center" : "text-center sm:text-left",
          )}
        >
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white/80">
            <Sparkles className="h-3.5 w-3.5 text-[#8fca4a]" />
            On-page grader
          </div>
          <p className="mt-2 text-[15px] font-semibold leading-snug sm:text-[17px]">
            {grade.label}
          </p>
          <p className="mt-1 text-[12px] text-white/60 sm:text-[13px]">
            {grade.passCount} pass · {grade.warnCount} warn · {grade.failCount}{" "}
            fail
            {grade.keyword ? (
              <>
                {" "}
                · targeting{" "}
                <span className="font-medium text-white/90">
                  “{grade.keyword}”
                </span>
              </>
            ) : null}
            {" · "}
            Flesch{" "}
            <span
              className={
                grade.fleschScore >= 60 ? "text-emerald-300" : "text-amber-200"
              }
            >
              {grade.fleschScore}
            </span>
          </p>
          {published && grade.score < 75 ? (
            <p className="mt-2 inline-flex items-start gap-1.5 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-left text-[12px] text-amber-100">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Published with a weak score — fix warnings to lift CTR/rankings.
            </p>
          ) : null}
          {grade.failCount > 0 ? (
            <p className="mt-2 inline-flex items-start gap-1.5 rounded-xl bg-red-500/15 px-2.5 py-1.5 text-left text-[12px] text-red-100">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {published
                ? "Publish blocked — save still works as a draft until fails are fixed."
                : "Draft save is allowed. Fix failing checks before publishing."}
            </p>
          ) : null}
        </div>
      </div>

      {challenges.length > 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-900/70">
            Challenges · how to fix
          </p>
          <ol className="mt-2 space-y-2">
            {challenges.map((item, idx) => (
              <li key={item.id} className="flex gap-2 text-[12px] leading-snug">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-200/80 text-[10px] font-bold text-amber-950">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-amber-950">
                    {item.label}
                    <span className="ml-1.5 font-medium text-amber-800/70">
                      ({item.status})
                    </span>
                  </p>
                  <p className="text-amber-900/75">{item.fix}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-[12px] text-emerald-900/80">
          No open challenges — keep keyword, links, and FAQs sharp as you edit.
        </div>
      )}

      <div className={cn("grid gap-3", !sidebar && "sm:grid-cols-2")}>
        {groups.map(({ group, label, items }) => (
          <div
            key={group}
            className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-3"
          >
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-black/45">
              {label}
            </p>
            <ul className="space-y-2.5">
              {items.map((item) => (
                <li key={item.id} className="flex items-start gap-2">
                  <StatusIcon status={item.status} />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-black/85">
                      {item.label}
                    </p>
                    <p className="text-[12px] leading-snug text-black/50">
                      {item.message}
                    </p>
                    {!sidebar && item.fix ? (
                      <p className="mt-1 rounded-lg border border-[#E8E8E8] bg-white px-2 py-1.5 text-[11px] leading-snug text-black/65">
                        <span className="font-semibold text-[#0F766E]">
                          How to fix:{" "}
                        </span>
                        {item.fix}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-2 rounded-xl border border-dashed border-[#D4D4D4] bg-white px-3 py-2.5 text-[12px] text-black/55">
        <CircleHelp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-black/35" />
        <p className="min-w-0 flex-1 leading-relaxed">
          After publish, monitors cover HTTP, sitemap, IndexNow, and GSC —{" "}
          <Link
            to="/super-admin/blogs/seo"
            className="font-semibold text-[#0F766E] underline-offset-2 hover:underline"
          >
            Blog SEO Checks
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
