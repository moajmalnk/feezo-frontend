import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bot,
  CreditCard,
  HelpCircle,
  LifeBuoy,
  Mail,
  Settings,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type PlatformSettingsItem = {
  id: string;
  label: string;
  detail: string;
  href: string;
  Icon: LucideIcon;
  tone: string;
};

const SETTINGS_ITEMS: PlatformSettingsItem[] = [
  {
    id: "plans",
    label: "Subscription plans",
    detail: "Catalog prices and feature flags",
    href: "/super-admin/plans",
    Icon: CreditCard,
    tone: "bg-slate-100 text-slate-800",
  },
  {
    id: "contact",
    label: "Support contact",
    detail: "Email & WhatsApp schools see in Settings",
    href: "/super-admin/support/contact",
    Icon: Mail,
    tone: "bg-sky-50 text-sky-700",
  },
  {
    id: "help",
    label: "Help answers",
    detail: "FAQ content for Customer Support",
    href: "/super-admin/support/help",
    Icon: HelpCircle,
    tone: "bg-violet-50 text-violet-700",
  },
  {
    id: "auto-reply",
    label: "Auto reply",
    detail: "WhatsApp auto-reply events",
    href: "/super-admin/support/auto-reply",
    Icon: Bot,
    tone: "bg-amber-50 text-amber-800",
  },
  {
    id: "settlement",
    label: "Settlement setup",
    detail: "Cashfree vendor & school payouts",
    href: "/super-admin/support/settlement-setup",
    Icon: Wallet,
    tone: "bg-emerald-50 text-emerald-700",
  },
  {
    id: "support",
    label: "Support inbox",
    detail: "Open tickets and replies",
    href: "/super-admin/support",
    Icon: LifeBuoy,
    tone: "bg-teal-50 text-[#0F766E]",
  },
];

/**
 * Control-plane shortcuts (Support sections & billing).
 * Opens a popover — never a placeholder toast.
 */
export function PlatformSettingsMenu() {
  const [open, setOpen] = useState(false);
  const subtitle = useMemo(
    () => "Platform configuration · pick a section to open",
    [],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-platform-settings-trigger
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#E5E5E5] bg-white text-black/55 transition-colors hover:bg-black hover:text-white sm:h-10 sm:w-10"
          aria-label="Platform settings"
        >
          <Settings className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="z-[250] w-[min(22rem,calc(100vw-1.5rem))] gap-0 overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white p-0 shadow-[0_20px_60px_-28px_rgba(0,0,0,0.35)]"
      >
        <div className="border-b border-[#E5E5E5] px-4 py-3">
          <div className="text-[13px] font-semibold text-black">Platform settings</div>
          <div className="mt-0.5 text-[11.5px] text-black/45">{subtitle}</div>
        </div>

        <ul className="max-h-[min(24rem,60vh)] divide-y divide-[#E5E5E5]/80 overflow-y-auto py-1">
          {SETTINGS_ITEMS.map((item) => {
            const Icon = item.Icon;
            return (
              <li key={item.id}>
                <Link
                  to={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[#F4F6F9]"
                >
                  <span
                    className={cn(
                      "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full",
                      item.tone,
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-black">{item.label}</span>
                    <span className="mt-0.5 block text-[11.5px] text-black/45">{item.detail}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}