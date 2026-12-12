import { createFileRoute } from "@tanstack/react-router";

import { SolutionsHubPage } from "@/components/marketing/pages/SolutionsHubPage";
import "@/file-routes";

export const Route = createFileRoute("/solutions/")({
  component: SolutionsHubPage,
});
