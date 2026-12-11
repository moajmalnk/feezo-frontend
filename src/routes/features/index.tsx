import { createFileRoute } from "@tanstack/react-router";

import { FeaturesPage } from "@/components/marketing/pages/FeaturesPage";
import "@/file-routes";

export const Route = createFileRoute("/features/")({
  component: FeaturesPage,
});
