import { createFileRoute } from "@tanstack/react-router";

import { CompareHubPage } from "@/components/marketing/ComparePage";
import "@/file-routes";

export const Route = createFileRoute("/compare/")({
  component: CompareHubPage,
});
