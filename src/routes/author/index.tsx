import { createFileRoute, redirect } from "@tanstack/react-router";

import "@/file-routes";

export const Route = createFileRoute("/author/")({
  beforeLoad: () => {
    throw redirect({ to: "/blog", replace: true });
  },
});
