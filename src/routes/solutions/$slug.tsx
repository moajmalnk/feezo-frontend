import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

import { PillarPageView } from "@/components/marketing/pages/PillarPage";
import {
  MarketingPageChrome,
  MarketingPageSection,
} from "@/components/marketing/MarketingPageChrome";
import { applyNoindex } from "@/lib/seo/public-pages";
import {
  isSolutionSlug,
  SOLUTION_PAGE_SEO,
  SOLUTION_PAGES,
  SOLUTIONS_HUB_SEO,
} from "@/lib/seo/solutions-pages";
import "@/file-routes";

export const Route = createFileRoute("/solutions/$slug")({
  component: SolutionSlugRoute,
});

function SolutionSlugRoute() {
  const { slug } = Route.useParams();
  if (!isSolutionSlug(slug)) {
    return <SolutionNotFound />;
  }
  return <PillarPageView content={SOLUTION_PAGES[slug]} seo={SOLUTION_PAGE_SEO[slug]} />;
}

function SolutionNotFound() {
  useEffect(() => {
    document.title = "Page not found · Feezo";
    applyNoindex();
  }, []);
  return (
    <MarketingPageChrome
      seo={{
        ...SOLUTIONS_HUB_SEO,
        title: "Page not found · Feezo",
        noindex: true,
        jsonLd: [],
      }}
    >
      <MarketingPageSection>
        <h1 className="text-3xl font-bold text-[var(--mkt-ink)]">Solution not found</h1>
        <p className="mt-3 text-[var(--mkt-muted)]">
          That solutions URL is not published. Choose a live solution from the hub.
        </p>
        <a href="/solutions" className="mt-5 inline-flex text-[14px] font-semibold text-[var(--mkt-green-deep)]">
          All solutions
        </a>
      </MarketingPageSection>
    </MarketingPageChrome>
  );
}
