import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";

import { syncClientStateToCurrentBuild } from "@/lib/app-version";
import { dismissBootShell } from "@/lib/boot-shell";
import { unregisterServiceWorkersOnDisallowedHosts } from "@/lib/pwa-host";
import { router } from "@/router";
import { applyWorkspaceThemeMode, peekStoredThemeMode } from "@/lib/workspace-theme";

import "./styles.css";

// After a deploy, a page loaded from the previous build can request route chunks
// that no longer exist. Reload once per path to pick up the new build instead of
// rendering the error boundary (which Googlebot indexes as a soft 404).
window.addEventListener("vite:preloadError", (event) => {
  const key = `feezo-chunk-reload:${window.location.pathname}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

syncClientStateToCurrentBuild();
applyWorkspaceThemeMode(peekStoredThemeMode());
void unregisterServiceWorkersOnDisallowedHosts();

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element #root not found");
}

function mount(container: HTMLElement) {
  createRoot(container).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
  // Signal prerendered #seo-content can hide once the SPA has mounted.
  queueMicrotask(() => {
    window.dispatchEvent(new Event("feezo:hydrated"));
  });
}

// Edge-rendered article/profile in #root: load the route chunk first so createRoot
// swaps it for the same content instead of an empty pending frame.
if (rootElement.querySelector(":scope > main.feezo-ssr-article")) {
  void router
    .load()
    .catch(() => undefined)
    .finally(() => mount(rootElement));
} else {
  mount(rootElement);
}

// Last-resort clear if route code never calls dismiss (chunk/network failure).
// Marketing home waits longer — premature dismiss blanks the page on slow 3G
// while the landing chunk is still pending.
const marketingHome = Boolean(
  (window as Window & { __feezoIsMarketingHome?: boolean }).__feezoIsMarketingHome,
);
window.setTimeout(() => dismissBootShell({ force: true }), marketingHome ? 15000 : 6000);
