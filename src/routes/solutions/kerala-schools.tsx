import { createFileRoute } from "@tanstack/react-router";

import { PillarPageView } from "@/components/marketing/pages/PillarPage";
import { SOLUTION_PAGE_SEO, SOLUTION_PAGES } from "@/lib/seo/solutions-pages";

export const Route = createFileRoute("/solutions/kerala-schools")({
  component: KeralaSchoolsRoute,
});

function KeralaSchoolsRoute() {
  return (
    <PillarPageView
      content={SOLUTION_PAGES["kerala-schools"]}
      seo={SOLUTION_PAGE_SEO["kerala-schools"]}
    />
  );
}
