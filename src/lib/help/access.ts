import {
  sessionCanAccessFinanceView,
  sessionCanAccessSettings,
  sessionCanAccessSettingsTab,
  sessionHasAnyFinance,
  sessionHasPermission,
  type Session,
} from "@/lib/auth";
import { financeViewPath, isFinanceTab } from "@/lib/finance-tabs";
import type { HelpAccess, HelpGuide, HelpStep } from "@/lib/help/guides";

export function canUseHelpAccess(
  session: Session | null | undefined,
  access: HelpAccess | undefined,
): boolean {
  if (!access) return true;
  if (!session) return false;
  switch (access.kind) {
    case "permission":
      return sessionHasPermission(session, access.key);
    case "finance":
      return access.view
        ? sessionCanAccessFinanceView(session, access.view)
        : sessionHasAnyFinance(session);
    case "settings":
      return access.tab
        ? sessionCanAccessSettingsTab(session, access.tab)
        : sessionCanAccessSettings(session);
  }
}

/** Drop steps the viewer cannot act on (e.g. Collect for teachers without finance). */
export function filterHelpStepsForSession(
  steps: HelpStep[],
  session: Session | null | undefined,
): HelpStep[] {
  return steps.filter((step) => canUseHelpAccess(session, step.access));
}

/** Guide copy with session-filtered steps for Support UI and offline AI. */
export function guideForSession(
  guide: HelpGuide,
  session: Session | null | undefined,
): HelpGuide {
  return { ...guide, steps: filterHelpStepsForSession(guide.steps, session) };
}

/** Split an in-app href like `/tenant/finance/receive` for `navigate({ to, search })`. */
export function parseHelpHref(href: string): { to: string; search?: Record<string, string> } {
  const [pathRaw, query = ""] = href.split("?");
  let path = pathRaw || "/";
  const params = new URLSearchParams(query);
  const search = Object.fromEntries(params.entries());

  // Legacy `/tenant/finance?tab=receive` → `/tenant/finance/receive`
  if (path === "/tenant/finance" && isFinanceTab(search.tab)) {
    path = financeViewPath(search.tab);
    delete search.tab;
  }

  return { to: path, search: Object.keys(search).length ? search : undefined };
}
