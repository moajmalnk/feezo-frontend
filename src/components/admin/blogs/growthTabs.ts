export type GrowthTab =
  | "overview"
  | "traffic"
  | "indexing"
  | "crawl"
  | "authority"
  | "pagespeed"
  | "keywords"
  | "suggestions"
  | "competitors"
  | "sites";

export const GROWTH_TABS: { id: GrowthTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "traffic", label: "Traffic & GA4" },
  { id: "indexing", label: "Indexing" },
  { id: "crawl", label: "Crawl budget" },
  { id: "authority", label: "Authority & Backlinks" },
  { id: "pagespeed", label: "PageSpeed" },
  { id: "keywords", label: "Keywords" },
  { id: "suggestions", label: "Suggestions" },
  { id: "competitors", label: "Competitors" },
  { id: "sites", label: "Sites" },
];

export function isGrowthTab(value: string): value is GrowthTab {
  return GROWTH_TABS.some((t) => t.id === value);
}
