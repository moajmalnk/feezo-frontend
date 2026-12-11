#!/usr/bin/env node
/**
 * Build guard: SoftwareApplication offers in src/lib/seo/entity-graph.json must match the
 * list prices in src/lib/plan-catalog.ts, so structured-data prices never drift from /pricing.
 * Exits non-zero (failing `npm run build`) on mismatch.
 */
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const catalogSrc = await readFile(join(root, "src/lib/plan-catalog.ts"), "utf8");
const graph = JSON.parse(await readFile(join(root, "src/lib/seo/entity-graph.json"), "utf8"));

const block = catalogSrc.match(/PLAN_LIST_PRICES\s*=\s*\{([\s\S]*?)\}\s*as const/);
if (!block) {
  console.error("[entity-graph] PLAN_LIST_PRICES not found in src/lib/plan-catalog.ts");
  process.exit(1);
}
const monthly = [...block[1].matchAll(/monthlyInr:\s*(\d+)/g)].map((m) => Number(m[1]));
if (monthly.length === 0) {
  console.error("[entity-graph] no monthlyInr prices parsed from plan-catalog.ts");
  process.exit(1);
}

const expected = {
  lowPrice: String(Math.min(...monthly)),
  highPrice: String(Math.max(...monthly)),
  offerCount: String(monthly.length),
};
const aggregate = (graph.software?.offers ?? []).find((o) => o["@type"] === "AggregateOffer");
const problems = [];
if (!aggregate) problems.push("software.offers has no AggregateOffer");
for (const [key, value] of Object.entries(expected)) {
  if (aggregate && String(aggregate[key]) !== value) {
    problems.push(`AggregateOffer.${key} is ${aggregate[key]}, plan-catalog says ${value}`);
  }
}
for (const node of ["organization", "website", "software"]) {
  if (!graph[node]?.["@id"]) problems.push(`${node} is missing @id`);
}

if (problems.length) {
  console.error("[entity-graph] drift detected:\n  - " + problems.join("\n  - "));
  console.error("Update src/lib/seo/entity-graph.json to match src/lib/plan-catalog.ts.");
  process.exit(1);
}
console.log(
  `[entity-graph] OK — offers ${expected.lowPrice}–${expected.highPrice} INR × ${expected.offerCount} match plan-catalog`,
);
