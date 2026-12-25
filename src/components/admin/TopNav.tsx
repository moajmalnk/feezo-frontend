import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Home, LogOut, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ADMIN_NAV, type ViewKey } from "@/components/admin/admin-nav";
import { GlobalSearch } from "@/components/admin/GlobalSearch";
import { PlatformNotificationsMenu } from "@/components/admin/PlatformNotificationsMenu";
import { PlatformSettingsMenu } from "@/components/admin/PlatformSettingsMenu";
import { FeezoBrand } from "@/components/brand/FeezoBrand";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";

function deriveActive(pathname: string): ViewKey {
  // Prefer the longest matching path so /leads does not lose to a shorter prefix.
  const match = [...ADMIN_NAV]
    .sort((a, b) => b.to.length - a.to.length)
    .find((n) => pathname === n.to || pathname.startsWith(`${n.to}/`));
  return match?.key ?? (pathname.startsWith("/super-admin/leads") ? "leads" : "overview");
}

export function TopNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = deriveActive(pathname);
  const { session, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    const name = session?.displayName ?? "Super Admin";
    logout();
    toast.success("Signed out · session cleared", { description: `Goodbye, ${name}` });
    navigate({ to: "/login", replace: true });
  };

  const initials =
    session?.displayName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ?? "SA";

  const activeLabel = ADMIN_NAV.find((n) => n.key === active)?.label ?? "Overview";

  return (
    <header
      data-super-admin-header
      className="sticky top-0 z-30 w-full max-w-[100vw] overflow-x-clip bg-[#F4F6F9]/92 px-3 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-xl sm:px-4 sm:pt-[calc(1rem+env(safe-area-inset-top))] lg:border-b lg:border-[#E5E5E5]/60 lg:bg-[#F4F6F9]/92 lg:px-6 lg:pb-3 lg:pt-[calc(1.25rem+env(safe-area-inset-top))] lg:backdrop-blur-xl"
    >
      <div className="mobile-app-rail mx-auto flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-white/70 bg-white/88 px-2.5 py-2 shadow-[0_14px_44px_-32px_rgba(0,0,0,0.45)] sm:gap-3 sm:px-3 sm:py-2.5 lg:max-w-[1480px] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
        <Link to="/super-admin/overview" className="flex min-w-0 flex-1 items-center overflow-hidden">
          <FeezoBrand
            subtitle={activeLabel}
            markClassName="h-9 w-9 sm:h-10 sm:w-10"
            className="lg:hidden"
          />
          <FeezoBrand
            subtitle="Control Plane"
            markClassName="h-10 w-10"
            className="hidden lg:flex"
          />
        </Link>

        <nav className="hidden min-w-0 shrink items-center gap-0.5 overflow-x-auto rounded-full border border-[#E5E5E5] bg-white p-1 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-12px_rgba(0,0,0,0.1)] [scrollbar-width:none] lg:flex xl:gap-1 [&::-webkit-scrollbar]:hidden">
          {ADMIN_NAV.map((n) => {
            const isActive = active === n.key;
            return (
              <Link
                key={n.key}
                to={n.to}
                className={`relative rounded-full px-3 py-2 text-[12.5px] font-medium transition-all xl:px-5 xl:text-[13px] ${isActive ? "bg-black text-white shadow-sm" : "text-black/65 hover:text-black"
                  }`}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="relative z-10 flex shrink-0 items-center gap-1 sm:gap-1.5">
          <GlobalSearch />
          <PlatformNotificationsMenu />

          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black text-[11px] font-semibold text-white transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-black/30 sm:h-10 sm:w-10 sm:text-[12px]"
                aria-label="Account menu"
              >
                {initials}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={8}
              collisionPadding={12}
              className="z-[250] w-[min(15rem,calc(100vw-2rem))] rounded-lg"
            >
              <DropdownMenuLabel className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[12px] font-semibold text-black">
                  {session?.displayName ?? "Super Admin"}
                </span>
                <span className="truncate font-mono text-[10.5px] text-black/55">
                  {session?.email ?? "—"}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href="/data-deletion">
                  <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete my account
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/">
                  <Home className="mr-2 h-3.5 w-3.5" /> Home page
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleLogout}
                className="text-[#EF4444] focus:text-[#EF4444]"
              >
                <LogOut className="mr-2 h-3.5 w-3.5" /> Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <PlatformSettingsMenu />
        </div>
      </div>
    </header>
  );
}
