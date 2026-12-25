import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { ADMIN_NAV } from "@/components/admin/admin-nav";
import { BlogAiAssistant } from "@/components/admin/blogs/BlogAiAssistant";
import { BlogsViewSkeleton } from "@/components/admin/blogs/BlogsViewSkeleton";
import { NetworkStatusBanner } from "@/components/admin/NetworkStatusBanner";
import { OverviewSkeleton } from "@/components/admin/OverviewViewSkeleton";
import { TenantsViewSkeleton } from "@/components/admin/TenantsViewSkeleton";
import { TopNav } from "@/components/admin/TopNav";
import {
  MobileTabBar,
  mobileMainPadding,
  type MobileTabItem,
} from "@/components/layout/MobileTabBar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import { dismissBootShell } from "@/lib/boot-shell";
import { applyNoindex } from "@/lib/seo/public-pages";

export const Route = createFileRoute("/super-admin")({
  component: SuperAdminLayout,
});

const MOBILE_TABS: MobileTabItem[] = ADMIN_NAV.map((n) => ({
  to: n.to,
  label: n.shortLabel,
  icon: n.icon,
  match: (pathname) => pathname.startsWith(n.to),
}));

function TopNavSkeleton() {
  return (
    <header className="sticky top-0 z-30 w-full max-w-[100vw] overflow-x-clip bg-[#F4F6F9]/92 px-3 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-xl sm:px-4 sm:pt-[calc(1rem+env(safe-area-inset-top))] lg:border-b lg:border-[#E5E5E5]/60 lg:bg-[#F4F6F9]/92 lg:px-6 lg:pb-3 lg:pt-[calc(1.25rem+env(safe-area-inset-top))] lg:backdrop-blur-xl">
      <div className="mobile-app-rail mx-auto flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-white/70 bg-white/88 px-2.5 py-2 shadow-[0_14px_44px_-32px_rgba(0,0,0,0.45)] sm:gap-3 sm:px-3 sm:py-2.5 lg:max-w-[1480px] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Skeleton className="h-9 w-9 shrink-0 rounded-2xl bg-black/10 sm:h-10 sm:w-10" />
          <div className="min-w-0 space-y-1.5">
            <Skeleton className="h-3.5 w-24 rounded-md bg-black/[0.07] sm:w-28" />
            <Skeleton className="h-2.5 w-16 rounded-md bg-black/[0.05] sm:w-20" />
          </div>
        </div>
        <div className="hidden items-center gap-0.5 rounded-full border border-[#E5E5E5] bg-white p-1 lg:flex xl:gap-1">
          {Array.from({ length: ADMIN_NAV.length }).map((_, i) => (
            <Skeleton
              key={i}
              className={`h-9 rounded-full bg-black/[0.06] ${i === 1 ? "w-16 xl:w-20" : "w-14 xl:w-16"}`}
            />
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Skeleton className="hidden h-10 w-56 rounded-full bg-black/[0.06] xl:block" />
          <Skeleton className="h-9 w-9 rounded-full bg-black/[0.06] sm:h-10 sm:w-10 xl:hidden" />
          <Skeleton className="hidden h-10 w-10 rounded-full bg-black/[0.06] xl:block" />
          <Skeleton className="h-9 w-9 rounded-full bg-black/10 sm:h-10 sm:w-10" />
          <Skeleton className="hidden h-10 w-10 rounded-full bg-black/[0.06] xl:block" />
        </div>
      </div>
    </header>
  );
}

function SuperAdminLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { session, hydrated } = useAuth();

  useEffect(() => {
    applyNoindex();
    dismissBootShell();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!session || session.role !== "super_admin") {
      navigate({ to: "/login", replace: true });
    }
  }, [hydrated, session, navigate]);

  if (!hydrated) {
    return (
      <div
        className="min-h-dvh w-full max-w-[100vw] overflow-x-clip bg-[#F4F6F9] text-black"
        aria-busy="true"
        aria-label="Loading control plane"
      >
        <TopNavSkeleton />
        <main
          className={`mobile-app-rail mx-auto min-w-0 scroll-pb-[calc(60px+0.75rem+env(safe-area-inset-bottom))] px-3 pb-6 pt-4 sm:px-4 sm:pt-6 lg:max-w-[1480px] lg:scroll-pb-24 lg:px-6 lg:pb-24 lg:pt-8 ${mobileMainPadding}`}
        >
          {pathname.startsWith("/super-admin/tenants") ? (
            <TenantsViewSkeleton />
          ) : pathname.startsWith("/super-admin/plans") ? (
            <div className="space-y-4 sm:space-y-6">
              <Skeleton className="h-7 w-full max-w-[16rem] bg-black/[0.07] sm:h-8" />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-[22rem] rounded-3xl bg-black/[0.06] sm:h-[28rem]" />
                ))}
              </div>
            </div>
          ) : pathname.startsWith("/super-admin/blogs") ? (
            <BlogsViewSkeleton />
          ) : (
            <OverviewSkeleton />
          )}
        </main>
      </div>
    );
  }

  if (!session || session.role !== "super_admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9]">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-black/45">
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-black/45" />
          Redirecting to sign in…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh w-full max-w-[100vw] overflow-x-clip bg-[#F4F6F9] text-black">
      <TopNav />
      <main
        className={`mobile-app-rail mx-auto min-w-0 max-w-full scroll-pb-[calc(60px+0.75rem+env(safe-area-inset-bottom))] px-3 pb-6 pt-4 sm:px-4 sm:pt-6 lg:max-w-[1480px] lg:scroll-pb-24 lg:px-6 lg:pb-24 lg:pt-8 ${mobileMainPadding}`}
      >
        <NetworkStatusBanner />
        <Outlet />
      </main>
      <MobileTabBar items={MOBILE_TABS} pathname={pathname} />
      <BlogAiAssistant />
    </div>
  );
}
