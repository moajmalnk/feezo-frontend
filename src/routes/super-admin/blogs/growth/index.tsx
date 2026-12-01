import "@/file-routes";
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/super-admin/blogs/growth/")({
  beforeLoad: () => {
    // href avoids typed `to` lag while routeTree.gen.ts is @ts-nocheck
    throw redirect({ href: "/super-admin/blogs/growth/overview" });
  },
});
