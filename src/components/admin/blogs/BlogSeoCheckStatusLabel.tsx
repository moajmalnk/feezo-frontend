import { Link } from "@tanstack/react-router";
import { ExternalLink, Pencil } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  isActionableSeoStatus,
  resolvePublishGuide,
} from "@/components/admin/blogs/blogSeoPublishGuidance";
import { SEO_CHECK_LABELS } from "@/lib/api/blog-seo";
import { cn } from "@/lib/utils";

function statusTone(status: string | undefined) {
  switch (status) {
    case "pass":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "warn":
    case "skipped":
      return "border-amber-200 bg-amber-50 text-amber-900";
    case "fail":
      return "border-red-200 bg-red-50 text-red-800";
    case "pending":
      return "border-black/10 bg-black/[0.04] text-black/55";
    default:
      return "border-black/10 bg-white text-black/55";
  }
}

type Props = {
  checkKey: string;
  status?: string;
  message?: string;
  /** Compact table pill vs richer badge in log */
  variant?: "pill" | "badge";
  /** Path id for /super-admin/blogs/$blogId */
  updateBlogId?: string;
  liveUrl?: string;
  className?: string;
};

export function BlogSeoCheckStatusLabel({
  checkKey,
  status,
  message,
  variant = "pill",
  updateBlogId,
  liveUrl,
  className,
}: Props) {
  const resolved = resolvePublishGuide(checkKey, status, message);
  const actionable = isActionableSeoStatus(status);
  const display = status || "—";
  const shortLabel = SEO_CHECK_LABELS[checkKey] || resolved.label;

  const trigger =
    variant === "badge" ? (
      <Badge
        variant="outline"
        className={cn(
          "cursor-pointer rounded-full capitalize",
          statusTone(status),
          className,
        )}
      >
        {display}
      </Badge>
    ) : (
      <button
        type="button"
        className={cn(
          "inline-flex cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase outline-none transition-shadow hover:shadow-sm focus-visible:ring-2 focus-visible:ring-[#0F766E]/35",
          statusTone(status || "pending"),
          className,
        )}
        aria-label={`${shortLabel}: ${display}. Show how and where to fix.`}
      >
        {display}
      </button>
    );

  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        className="w-[min(92vw,22rem)] space-y-2.5 border-[#E8E8E8] bg-white p-3.5 shadow-[0_18px_48px_-28px_rgba(0,0,0,0.45)]"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-black">{resolved.label}</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-wide text-black/40">
              {shortLabel}
            </p>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase",
              statusTone(status || "pending"),
            )}
          >
            {display}
          </span>
        </div>

        {resolved.apiMessage ? (
          <p className="rounded-lg border border-black/[0.06] bg-[#FAFAFA] px-2.5 py-1.5 text-[11px] leading-snug text-black/65">
            {resolved.apiMessage}
          </p>
        ) : null}

        <div className="space-y-1.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#0F766E]">
              Where
            </p>
            <p className="mt-0.5 text-[12px] leading-snug text-black/80">
              {resolved.where}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#0F766E]">
              How
            </p>
            <p className="mt-0.5 text-[12px] leading-snug text-black/80">
              {resolved.how}
            </p>
          </div>
          {actionable ? (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800/80">
                Expert
              </p>
              <p className="mt-0.5 text-[12px] leading-snug text-black/70">
                {resolved.expert}
              </p>
            </div>
          ) : (
            <p className="text-[11px] leading-snug text-emerald-900/70">
              {resolved.expert}
            </p>
          )}
        </div>

        {(updateBlogId || liveUrl) && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {updateBlogId ? (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="h-7 rounded-full px-2.5 text-[11px]"
              >
                <Link
                  to="/super-admin/blogs/$blogId"
                  params={{ blogId: updateBlogId }}
                >
                  <Pencil className="mr-1 h-3 w-3" />
                  Update post
                </Link>
              </Button>
            ) : null}
            {liveUrl ? (
              <Button
                asChild
                size="sm"
                variant="ghost"
                className="h-7 rounded-full px-2.5 text-[11px]"
              >
                <a href={liveUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-1 h-3 w-3" />
                  Live URL
                </a>
              </Button>
            ) : null}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
