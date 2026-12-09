import { createFileRoute } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import { LocationCountryPage } from "@/components/marketing/pages/LocationCountryPage";
import { LOCATION_PAGES } from "@/lib/seo/location-pages-content";
import { PUBLIC_PAGE_SEO } from "@/lib/seo/public-pages";
import "@/file-routes";

export const Route = createFileRoute("/school-fee-management-software-saudi-arabia")({
  component: SaudiArabiaLocationRoute,
});

function SaudiArabiaLocationRoute() {
  return (
    <MarketingShell>
      <LocationCountryPage
        page={LOCATION_PAGES.saudiArabia}
        seo={PUBLIC_PAGE_SEO.locationSaudiArabia}
        ctaLocation="locations"
      />
    </MarketingShell>
  );
}
