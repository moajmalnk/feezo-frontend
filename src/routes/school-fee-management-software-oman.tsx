import { createFileRoute } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import { LocationCountryPage } from "@/components/marketing/pages/LocationCountryPage";
import { LOCATION_PAGES } from "@/lib/seo/location-pages-content";
import { PUBLIC_PAGE_SEO } from "@/lib/seo/public-pages";
import "@/file-routes";

export const Route = createFileRoute("/school-fee-management-software-oman")({
  component: OmanLocationRoute,
});

function OmanLocationRoute() {
  return (
    <MarketingShell>
      <LocationCountryPage
        page={LOCATION_PAGES.oman}
        seo={PUBLIC_PAGE_SEO.locationOman}
        ctaLocation="locations"
      />
    </MarketingShell>
  );
}
