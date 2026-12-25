import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import tsConfigPaths from "vite-tsconfig-paths";

/** Stable id per deploy — prefer git SHA on Vercel, else timestamp. */
function resolveBuildId(): string {
  return (
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    process.env.CF_PAGES_COMMIT_SHA?.trim() ||
    process.env.COMMIT_REF?.trim() ||
    `b${Date.now().toString(36)}`
  );
}

/** Writes dist/version.json so clients can detect a new deploy without a full SW cycle. */
function appVersionPlugin(buildId: string): Plugin {
  const payload = JSON.stringify({ buildId, builtAt: new Date().toISOString() }, null, 0);
  return {
    name: "feezo-app-version",
    apply: "build",
    writeBundle(outputOptions) {
      const outDir = outputOptions.dir || resolve(process.cwd(), "dist");
      writeFileSync(resolve(outDir, "version.json"), payload, "utf8");
    },
  };
}

/**
 * Keep Vite CSS off the render-blocking critical path. Boot-shell styles in
 * index.html cover first paint; the full sheet applies as soon as it loads.
 * Also arm a timer fallback — Chrome can skip `onload` for cached preloads,
 * which would leave the SPA unstyled under a dismissed boot shell.
 */
function deferStylesheetPlugin(): Plugin {
  return {
    name: "feezo-defer-stylesheet",
    apply: "build",
    enforce: "post",
    transformIndexHtml(html) {
      return html.replace(
        /<link([^>]*\s)rel="stylesheet"([^>]*?)href="([^"]+\.css)"([^>]*)>/g,
        (_match, before, mid, href, after) =>
          `<link${before}rel="preload" as="style"${mid}href="${href}"${after} onload="this.onload=null;this.rel='stylesheet'">` +
          `<noscript><link rel="stylesheet" href="${href}"></noscript>` +
          `<script>!function(l){function a(){if(l&&l.rel!=="stylesheet")l.rel="stylesheet"}l&&(l.addEventListener("load",a),setTimeout(a,2500))}(document.querySelector('link[rel="preload"][as="style"][href="${href}"]'));</script>`,
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiProxyTarget = (env.VITE_API_BASE_URL?.trim() || "https://api.feezo.app").replace(
    /\/$/,
    "",
  );
  // Node's bundled CAs often fail on Windows (corp TLS inspection, AV HTTPS scan).
  // Browser/curl still trust the cert; only the Vite dev proxy needs relax unless forced.
  const apiProxySecure =
    apiProxyTarget.startsWith("https://") &&
    (mode !== "development" || env.VITE_API_PROXY_SECURE === "1");
  const buildId = resolveBuildId();

  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(mode === "production" ? buildId : "dev"),
      __BUILD_DATE__: JSON.stringify(
        (
          process.env.FEEZO_BUILD_DATE ||
          new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())
        ).slice(0, 10),
      ),
    },
    server: {
      host: "::",
      port: 8080,
      proxy: {
        // Must be listed before the catch-all `/api` proxy.
        "/api/bugricer-whatsapp": {
          target: "https://notifyapi.bugricer.com",
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/api\/bugricer-whatsapp/, "/wapp/api"),
        },
        // DEV JSON API: browser calls same-origin `/api/*`; Vite forwards to
        // VITE_API_BASE_URL (default https://api.feezo.app). Never local PHP.
        "/media/": {
          target: apiProxyTarget,
          changeOrigin: true,
          secure: apiProxySecure,
          rewrite: (path) => {
            const file = path.replace(/^\/media\//, "").split("?")[0] ?? "";
            return `/api/media.php?f=${encodeURIComponent(file)}`;
          },
        },
        // Feezo AI waits on Gemini / tool rounds; 30s proxy cut-off looks like a hung reply.
        "/api/ai": {
          target: apiProxyTarget,
          changeOrigin: true,
          secure: apiProxySecure,
          timeout: 120_000,
          proxyTimeout: 120_000,
        },
        "/api": {
          target: apiProxyTarget,
          changeOrigin: true,
          secure: apiProxySecure,
          timeout: 30_000,
          proxyTimeout: 30_000,
        },
      },
    },
    resolve: {
      alias: {
        "@": `${process.cwd()}/src`,
      },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-router",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-router",
        "@tanstack/react-query",
      ],
    },
    plugins: [
      tanstackRouter({
        target: "react",
        autoCodeSplitting: true,
      }),
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      viteReact(),
      appVersionPlugin(buildId),
      deferStylesheetPlugin(),
      VitePWA({
        // Custom SW: network-first navigations + navigation-safe shell fallback.
        // generateSW navigateFallback+/index.html redirect caused intermittent ERR_FAILED.
        strategies: "injectManifest",
        srcDir: "src",
        filename: "sw.ts",
        registerType: "prompt",
        includeAssets: ["favicon.svg", "icons/**/*"],
        // Use public/manifest.webmanifest and inject the <link> after load (index.html)
        // so the webmanifest stays off the LCP critical path.
        manifest: false,
        injectManifest: {
          globPatterns: ["**/*.{js,css,html,ico,svg,woff2,webp}", "icons/**/*.png"],
        },
        devOptions: {
          // Keep SW off in DEV by default — it was intercepting cross-origin API and
          // surfacing false CORS errors. Enable with VITE_PWA_DEV=1 when testing install.
          enabled: process.env.VITE_PWA_DEV === "1",
          suppressWarnings: true,
          type: "module",
        },
      }),
    ],
    build: {
      outDir: "dist",
      emptyOutDir: true,
      // Publish maps so Lighthouse/devtools can attribute production JS.
      sourcemap: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes("node_modules/@tanstack/react-router") ||
              id.includes("node_modules/@tanstack/react-query") ||
              id.includes("node_modules/@tanstack/query-core")
            ) {
              return "router";
            }
            if (
              id.includes("node_modules/motion") ||
              id.includes("node_modules/framer-motion") ||
              id.includes("node_modules/motion-dom") ||
              id.includes("node_modules/motion-utils")
            ) {
              return "motion";
            }
            return undefined;
          },
        },
      },
    },
  };
});
