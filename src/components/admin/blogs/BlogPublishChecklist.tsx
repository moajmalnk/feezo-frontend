import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { scrollToSeoFix } from "./blogSeoGradeLogic";
import {
  PUBLISH_GATE_ANCHORS,
  type PublishGateCheck,
  type PublishGateRuleId,
} from "./blogPublishGate";

const GROUPS: { title: string; ids: PublishGateRuleId[] }[] = [
  { title: "Headings", ids: ["h1_single", "heading_order", "h2_min"] },
  {
    title: "Meta & URL slug",
    ids: [
      "meta_title",
      "meta_description",
      "focus_keyword",
      "keyword_cannibalization",
      "slug_format",
      "slug_unique",
      "slug_stopwords",
      "slug_length",
    ],
  },
  {
    title: "Content & media",
    ids: [
      "word_count",
      "keyword_density_cap",
      "toc_required",
      "image_alts",
      "internal_links",
      "broken_internal_links",
      "external_link",
      "lead_capture",
    ],
  },
];

type Props = {
  checks: PublishGateCheck[];
  /** Non-blocking AEO advisory: question H2s opening with a 40–60 word direct answer. */
  aeoSummary?: { questionH2s: number; capsuleReady: number };
  className?: string;
};

/** Live pass/fail list for the strict publish gate. Publish unlocks at 100%. */
export function BlogPublishChecklist({ checks, aeoSummary, className }: Props) {
  const passed = checks.filter((c) => c.passed).length;
  const total = checks.length;
  const ready = passed === total;
  const pct = total ? Math.round((passed / total) * 100) : 0;
  const byId = new Map(checks.map((c) => [c.id, c]));

  return (
    <section
      aria-label="SEO readiness checklist"
      className={cn(
        "rounded-[1.75rem] border bg-white p-4 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.45)]",
        ready ? "border-emerald-200" : "border-amber-200/80",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-black/40">
            SEO readiness checklist
          </p>
          <p
            className={cn(
              "mt-0.5 text-[14px] font-semibold",
              ready ? "text-emerald-800" : "text-amber-950",
            )}
          >
            {ready
              ? "Ready to publish"
              : `${total - passed} check${total - passed === 1 ? "" : "s"} blocking publish`}
          </p>
        </div>
        <div
          className={cn(
            "flex h-11 min-w-11 items-center justify-center rounded-2xl px-2 text-[13px] font-bold tabular-nums",
            ready ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900",
          )}
        >
          {ready ? <ShieldCheck className="h-5 w-5" aria-hidden /> : `${passed}/${total}`}
        </div>
      </div>

      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[0.06]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all",
            ready ? "bg-emerald-500" : "bg-amber-400",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] text-black/45">
        Save draft works anytime. Publish unlocks when every check passes; the server re-checks on
        publish.
      </p>

      <div className="mt-3 space-y-3">
        {GROUPS.map((group) => (
          <div key={group.title}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-black/35">
              {group.title}
            </p>
            <ul className="mt-1.5 space-y-1.5">
              {group.ids.map((id) => {
                const check = byId.get(id);
                if (!check) return null;
                return (
                  <li
                    key={id}
                    className={cn(
                      "flex items-start gap-2 rounded-xl px-2.5 py-2",
                      check.passed ? "bg-emerald-50/50" : "bg-amber-50/80",
                    )}
                  >
                    {check.passed ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                        aria-label="Pass"
                      />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" aria-label="Fail" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-semibold text-black/80">{check.label}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-black/55">
                        {check.message}
                      </p>
                    </div>
                    {!check.passed ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-6 shrink-0 rounded-full border-amber-300/80 bg-white px-2 text-[10px] text-amber-950 hover:bg-amber-50"
                        onClick={() => scrollToSeoFix(PUBLISH_GATE_ANCHORS[check.field])}
                      >
                        Go there
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {aeoSummary ? (
        <div className="mt-3 rounded-xl border border-sky-200/80 bg-sky-50/70 px-3 py-2 text-[11px] leading-snug text-sky-950">
          <p className="font-semibold">
            AEO Answer Capsule (advisory)
            {aeoSummary.questionH2s > 0
              ? ` · ${aeoSummary.capsuleReady}/${aeoSummary.questionH2s} question H2s ready`
              : ""}
          </p>
          <p className="mt-0.5 text-sky-900/80">
            {aeoSummary.questionH2s === 0
              ? 'Add an H2 ending with "?" and answer it in 40–60 words in the first paragraph for AI Overview & LLM citations.'
              : aeoSummary.capsuleReady === aeoSummary.questionH2s
                ? "Great — every question H2 opens with a concise 40–60 word direct answer."
                : "Keep the first paragraph under each question H2 to 40–60 words for direct AI citation."}
          </p>
        </div>
      ) : null}
    </section>
  );
}
