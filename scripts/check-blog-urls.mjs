#!/usr/bin/env node
/**
 * Build guard: blog slug → path/canonical helpers never emit `/blog//…`,
 * and every live sitemap blog URL is a single-slash www.feezo.app canonical.
 *
 * Usage:
 *   node scripts/check-blog-urls.mjs           # helpers + live sitemap + sample HEAD
 *   node scripts/check-blog-urls.mjs --offline # helpers only (no network)
 */
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ORIGIN = "https://www.feezo.app";
const offline = process.argv.includes("--offline");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Mirror of src/lib/seo/canonical.ts — keep in sync. */
function normalizeBlogSlug(slug) {
  if (!slug) return "";
  return String(slug)
    .trim()
    .replace(/^\/+/, "")
    .replace(/\/+$/, "")
    .replace(/\/{2,}/g, "/")
    .replace(/^blog\//i, "");
}

function blogPath(slug) {
  const clean = normalizeBlogSlug(slug);
  return clean ? `/blog/${clean}` : "/blog";
}

function blogCanonicalUrl(slug) {
  const clean = normalizeBlogSlug(slug);
  return clean ? `${ORIGIN}/blog/${clean}` : `${ORIGIN}/blog`;
}

function assertNoDoubleSlash(url, label) {
  if (/https?:\/\/.+\/\/|\/blog\/\//i.test(url) || url.includes("/blog//")) {
    throw new Error(`${label}: malformed double-slash URL → ${url}`);
  }
}

const cases = [
  ["plain", "whatsapp-fee-reminder-and-online-payment-link-schools"],
  ["leading-slash", "/whatsapp-fee-reminder-and-online-payment-link-schools"],
  ["trailing-slash", "whatsapp-fee-reminder-and-online-payment-link-schools/"],
  ["blog-prefix", "blog/school-fee-management-software-india"],
  ["double-slash-slug", "//setup-feezo-in-one-day"],
  ["wrapped", "/blog/setup-feezo-in-one-day/"],
];

const problems = [];

for (const [label, input] of cases) {
  const path = blogPath(input);
  const canonical = blogCanonicalUrl(input);
  try {
    assertNoDoubleSlash(path, `path(${label})`);
    assertNoDoubleSlash(canonical, `canonical(${label})`);
  } catch (err) {
    problems.push(err.message);
    continue;
  }
  if (!path.startsWith("/blog/") && path !== "/blog") {
    problems.push(`path(${label}): expected /blog/… got ${path}`);
  }
  if (!canonical.startsWith(`${ORIGIN}/blog/`)) {
    problems.push(`canonical(${label}): expected ${ORIGIN}/blog/… got ${canonical}`);
  }
  if (canonical.endsWith("/")) {
    problems.push(`canonical(${label}): trailing slash not allowed → ${canonical}`);
  }
}

// Source-of-truth: helpers exported from canonical.ts still exist.
const canonicalSrc = await readFile(join(root, "src/lib/seo/canonical.ts"), "utf8");
for (const name of ["normalizeBlogSlug", "blogPath", "blogCanonicalUrl"]) {
  if (!canonicalSrc.includes(`export function ${name}`)) {
    problems.push(`src/lib/seo/canonical.ts is missing export function ${name}`);
  }
}

if (problems.length) {
  console.error("[blog-urls] helper checks failed:\n  - " + problems.join("\n  - "));
  process.exit(1);
}

console.log(`[blog-urls] OK — ${cases.length} slug edge cases → single-slash canonicals`);

if (offline) {
  console.log("[blog-urls] skipped live sitemap (--offline)");
  process.exit(0);
}

let xml;
try {
  const res = await fetch(`${ORIGIN}/sitemap.xml`, {
    headers: { Accept: "application/xml,text/xml,*/*" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  xml = await res.text();
} catch (err) {
  console.error(`[blog-urls] could not fetch live sitemap: ${err.message}`);
  process.exit(1);
}

const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
const blogLocs = locs.filter((u) => /\/blog\//i.test(u));
if (blogLocs.length === 0) {
  console.error("[blog-urls] sitemap has no /blog/ entries");
  process.exit(1);
}

const bad = [];
for (const loc of blogLocs) {
  if (!loc.startsWith(`${ORIGIN}/blog/`)) {
    bad.push(`wrong origin/prefix: ${loc}`);
    continue;
  }
  // After the scheme (`https://`), path must not contain `//` and must not trail with `/`.
  const afterHost = loc.slice(ORIGIN.length);
  if (afterHost.includes("//") || loc.includes("/blog//") || /\/blog\/.+\/$/.test(loc)) {
    bad.push(`malformed: ${loc}`);
  }
}

if (bad.length) {
  console.error("[blog-urls] sitemap blog URLs invalid:\n  - " + bad.slice(0, 20).join("\n  - "));
  process.exit(1);
}

// Spot-check a handful of live posts (HEAD → GET fallback).
const sample = blogLocs.slice(0, Math.min(5, blogLocs.length));
const statusFails = [];
for (const url of sample) {
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 405 || res.status === 501) {
      res = await fetch(url, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
        headers: { Accept: "text/html" },
      });
    }
    if (res.status !== 200) {
      statusFails.push(`${url} → HTTP ${res.status}`);
    }
  } catch (err) {
    statusFails.push(`${url} → ${err.message}`);
  }
}

if (statusFails.length) {
  console.error("[blog-urls] live route checks failed:\n  - " + statusFails.join("\n  - "));
  process.exit(1);
}

console.log(
  `[blog-urls] OK — ${blogLocs.length} sitemap blog URLs clean; ${sample.length} live routes HTTP 200`,
);
