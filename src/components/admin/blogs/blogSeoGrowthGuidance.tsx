import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type GrowthFixTipProps = {
  where: string;
  how: string;
  tip?: string;
  className?: string;
  children?: ReactNode;
};

/** Shared Where / How / Tip block for SEO Growth (mirrors SEO Checks guidance). */
export function GrowthFixTip({ where, how, tip, className, children }: GrowthFixTipProps) {
  return (
    <div
      className={cn(
        "mt-2 space-y-1.5 rounded-xl border border-[#E8E8E8] bg-[#FAFAFA] px-3 py-2.5",
        className,
      )}
    >
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#0F766E]">Where</p>
        <p className="mt-0.5 text-[12px] leading-snug text-black/80">{where}</p>
      </div>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#0F766E]">How</p>
        <p className="mt-0.5 text-[12px] leading-snug text-black/80">{how}</p>
      </div>
      {tip ? (
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800/80">Tip</p>
          <p className="mt-0.5 text-[12px] leading-snug text-black/70">{tip}</p>
        </div>
      ) : null}
      {children}
    </div>
  );
}

export const GROWTH_TAB_GUIDANCE = {
  overview: {
    where: "SEO Growth → Overview · Sync all",
    how: "Read RAG status + Top 3 actions. Fix each Where/How, then Sync again after publishes.",
    tip: "Red RAG usually means clicks or average position slipped WoW — prioritize dropped pages and failing SEO Checks first.",
  },
  keywords: {
    where: "Growth → Keywords → Brief → Write (opens blog editor)",
    how: "Pick a plan-stage keyword, open Brief for H2/FAQ/AEO seeds, then Write to create the post with SEO fields prefilled.",
    tip: "One primary keyword per post. Move stage to draft while writing, live after publish, refresh when rankings stall.",
  },
  suggestions: {
    where: "Growth → Suggestions (or Overview → Top 3 actions)",
    how: "Open each card’s Where path, apply How, then mark Done. Use Update post when a blogId is linked.",
    tip: "Suggestions rebuild on Sync from GSC movers, zero-click queries, and SEO Checks fails.",
  },
  competitors: {
    where: "Growth → Competitors · also SERP / rival fee pages",
    how: "Add domains you lose clicks to. Spot-check their fee/pricing/FAQ pages quarterly and fill content gaps in your clusters.",
    tip: "Don’t copy — counter with clearer India-school fee answers, receipts, and WhatsApp reminder angles.",
  },
  sites: {
    where: "Growth → Sites · API .env (GSC / GA4 / IndexNow / PageSpeed)",
    how: "Keep Feezo.app as primary. When adding a tenant origin, set siteOrigin + GSC property + GA4 id, then Sync for that site.",
    tip: "IndexNow needs INDEXNOW_KEY in API .env and https://www.feezo.app/{KEY}.txt with the same key as the body.",
  },
  indexing: {
    where: "Growth → Indexing · Pending / Not indexed filters · Search Console URL Inspection",
    how: "Pending means inspection has not finished. Sync all, wait for the 10-minute cron, then open Not indexed. For each red URL confirm 200 + self canonical, then Request Indexing in Search Console.",
    tip: "Indexed pages stay indexed while other URLs are still queued. Hover Indexed or Pending badges for the next action on that URL.",
  },
  crawl: {
    where: "Growth → Crawl budget · SEO Checks · GSC → Settings → Crawl stats",
    how: "Read crawl recency, host TTFB, and anomalies. Fix red HTTP/sitemap checks first, then confirm spikes in Search Console Crawl stats (no public API).",
    tip: "App shells (/login, /signup, /tenant) should stay near-zero. A TTFB spike usually means Googlebot slows the crawl rate.",
  },
  traffic: {
    where: "Growth → Traffic & GA4 · Sync all",
    how: "Compare page/query movers and the 28-day clicks chart. Use GA4 organic key events to spot conversion gaps on high-session landings.",
    tip: "GSC lags ~3 days. Empty charts after Sync usually mean the property still has no Search Analytics rows for the lag window.",
  },
} as const;

export const MEASUREMENT_FIX = {
  gsc: {
    where: "Hostinger API .env → GSC_SERVICE_ACCOUNT_JSON (one line) + GSC_PROPERTY",
    how: "Paste the service-account JSON as a single line. Grant the SA Full access on Search Console for sc-domain:feezo.app. Then Sync.",
    tip: "Multi-line JSON in .env breaks the loader — always one line.",
  },
  indexNow: {
    where: "API .env → INDEXNOW_KEY · frontend public/{KEY}.txt on www.feezo.app",
    how: "Generate a hex key (openssl rand -hex 16), set INDEXNOW_KEY, deploy a .txt file whose body equals the key, verify the URL in a browser.",
    tip: "IndexNow speeds discovery after publish — it does not replace sitemap or GSC.",
  },
  ga4: {
    where: "API .env → GA4_PROPERTY_ID · GA4 Admin → Property access",
    how: "Set the numeric property id and grant the GSC service account Viewer on that GA4 property. Sync pulls sessions/key events.",
    tip: "GTM/gtag on the site must fire the same property for numbers to match the Data API.",
  },
  pageSpeed: {
    where: "Google Cloud → PageSpeed Insights API → API key → PAGESPEED_API_KEY",
    how: "Enable the API, create a key, set PAGESPEED_API_KEY on the API host, then Sync (includes mobile PSI).",
    tip: "PSI grades the homepage and top landing URLs — fix LCP/CLS opportunities listed under Overview.",
  },
  bing: {
    where:
      "bing.com/webmasters → Import from Google Search Console → Settings → API access → API key → BING_WEBMASTER_API_KEY",
    how: "Import feezo.app from GSC (one click), generate the API key, set BING_WEBMASTER_API_KEY in the API .env, then press Sync Bing on the Authority card.",
    tip: "Free. Bing lists inbound links with anchor text; refreshed weekly with the Monday digest.",
  },
  ahrefsApi: {
    where:
      "app.ahrefs.com/account/api-keys → Generate key → API .env → AHREFS_API_KEY (+ AHREFS_API_PLAN=paid on an API plan)",
    how: "Free accounts get Domain Rating for the site, every linking domain and competitors. On a paid API plan set AHREFS_API_PLAN=paid to add backlinks, anchors, broken backlinks, DR history, Site Audit and competitor metrics.",
    tip: "Paid calls use API units (min 50 per request); syncs run weekly and stop at 90% of the monthly allowance.",
  },
  ahrefs: {
    where:
      "Ahrefs Webmaster Tools → Site Explorer → Referring domains (or Backlinks) → Export → CSV",
    how: "Export all rows, then Upload Ahrefs CSV on the Authority card. Add your DR from the Overview so the change is tracked.",
    tip: "Free AWT has no API — re-upload monthly to see new and lost domains.",
  },
  moz: {
    where: "moz.com → API → copy token → Hostinger API .env → MOZ_API_TOKEN",
    how: "Set MOZ_API_TOKEN, then Sync all. Domain Authority and the top 50 linking root domains refresh weekly with the Monday digest.",
    tip: "Moz calls use row quota — the sync runs at most once every 6 days.",
  },
} as const;

export function ragReasonGuidance(reason: string): { where: string; how: string; tip: string } {
  const lower = reason.toLowerCase();
  if (lower.includes("click")) {
    return {
      where: "Overview → Pages losing clicks · Suggestions · Editor → SEO meta",
      how: "Open dropped URLs, rewrite title/meta for CTR, strengthen first 100 words, then Sync after publish.",
      tip: reason,
    };
  }
  if (lower.includes("position")) {
    return {
      where: "Editor → H1/H2 + internal links · SEO Checks → Re-run",
      how: "Check cannibalization, tighten primary query in H1/H2, add internal links from related posts.",
      tip: reason,
    };
  }
  return {
    where: "Growth → Suggestions · SEO Checks",
    how: "Work the open suggestions top-down (red first), then Sync to refresh RAG.",
    tip: reason,
  };
}

export function moverGuidance(positive: boolean): { where: string; how: string; tip: string } {
  if (positive) {
    return {
      where: "Editor → reinforce winning pages · Keywords → Brief for adjacent queries",
      how: "Add FAQs / internal links from related posts to the gaining URL. Expand the cluster while momentum is up.",
      tip: "Double down on what already earned clicks — don’t orphan a winning page.",
    };
  }
  return {
    where: "Editor → Update post · SEO → Meta · Content H2s",
    how: "Compare WoW drop: refresh meta for CTR, fix thin sections, check a competing URL isn’t cannibalizing.",
    tip: "Large drops often need a refresh cycle (stage → refresh) plus internal links.",
  };
}

export function keywordRowGuidance(
  stage: string,
  hasMetrics: boolean,
  keyword?: string,
  suggestion?: string | null,
): {
  where: string;
  how: string;
  tip: string;
} {
  const kw = keyword?.trim() || "this keyword";
  const suggestionTip = suggestion ? `Open suggestion: ${suggestion}` : null;

  if (!hasMetrics) {
    return {
      where: "Growth → Sync all · Keywords → Brief → Write",
      how: `Sync to pull GSC metrics for “${kw}”. If still empty, create a dedicated post: Brief → Write with this as the focus keyword.`,
      tip:
        suggestionTip ||
        `Stage “${stage}” — keep plan until a draft URL exists, then move to draft → live after publish.`,
    };
  }
  if (stage === "plan" || stage === "draft") {
    return {
      where: "Keywords → Brief → Write · Editor → SEO (title, meta, FAQ)",
      how: `Brief “${kw}”, open Write (SEO fields prefilled), put the exact phrase in H1 + first 100 words + one FAQ, publish, set stage to live.`,
      tip:
        suggestionTip ||
        "One primary keyword per post. Don’t dilute with a second head term on the same URL.",
    };
  }
  if (stage === "refresh") {
    return {
      where: "Editor → Update post · SEO Checks → Re-run · Sync",
      how: `Refresh meta/title for “${kw}”, add comparison or FAQ block, fix failing SEO Checks, then Sync.`,
      tip: suggestionTip || "Use refresh when position worsens or CTR stalls despite impressions.",
    };
  }
  return {
    where: "Live URL · Suggestions · internal links from cluster posts",
    how: `Watch Suggestions for CTR/position issues on “${kw}”. Keep seasonal fee examples fresh and link from pillar/cluster posts.`,
    tip:
      suggestionTip || "Live pages need ongoing internal links — orphan URLs lose rankings fast.",
  };
}

export function competitorRowGuidance(
  domain: string,
  label?: string | null,
  notes?: string | null,
): { where: string; how: string; tip: string } {
  const name = (label || domain).trim() || "this competitor";
  const host = domain.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const note = notes?.trim();

  return {
    where: `SERP vs ${host} · Growth → Keywords · Editor → cluster posts`,
    how: `Open https://${host} fee/pricing/FAQ pages. List gaps Feezo can own (receipts, WhatsApp reminders, multi-branch). Brief + Write a cluster post that answers those queries better for India schools.`,
    tip: note
      ? `Watch note: ${note}. Don’t copy — counter with clearer Feezo-specific proof (UPI receipts, parent SMS, branch rollups).`
      : `Track ${name} quarterly. If they rank for a fee query you care about, add it under Keywords (stage plan) and ship a dedicated answer.`,
  };
}

export function siteRowGuidance(site: {
  label: string;
  siteKey: string;
  siteOrigin: string;
  gscProperty: string | null;
  ga4PropertyId: string | null;
  isPrimary: boolean;
  tenantId: number | null;
}): { where: string; how: string; tip: string } {
  const origin = site.siteOrigin.replace(/\/$/, "");
  const missing: string[] = [];
  if (!site.gscProperty) missing.push("GSC property");
  if (!site.ga4PropertyId) missing.push("GA4 property id");

  if (site.isPrimary) {
    return {
      where: `API .env for ${origin} · Growth → Sync · IndexNow key file on www`,
      how: "Keep this as primary. Confirm GSC_SERVICE_ACCOUNT_JSON (one line), GSC_PROPERTY, GA4_PROPERTY_ID, INDEXNOW_KEY, PAGESPEED_API_KEY on the API host, then Sync from Overview.",
      tip: missing.length
        ? `Primary site still missing: ${missing.join(", ")}. Fill here or in .env, Save site, Sync.`
        : `Primary “${site.label}” is ready — Sync weekly and watch RAG on Overview.`,
    };
  }

  return {
    where: `Growth → Sites (${site.siteKey}) · tenant #${site.tenantId ?? "—"} public origin`,
    how: `Set siteOrigin to the live tenant marketing URL, GSC property (sc-domain:…), and GA4 id. Save, then Sync so reports scope to this origin.`,
    tip: missing.length
      ? `Fill ${missing.join(" + ")} before Sync or growth data stays empty for this site.`
      : `“${site.label}” is configured — use Sync after the public site is live and the SA has GSC access.`,
  };
}
