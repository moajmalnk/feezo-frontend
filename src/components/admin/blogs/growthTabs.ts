export type GrowthTab = "overview" | "keywords" | "suggestions" | "competitors" | "sites";

export const GROWTH_TABS: { id: GrowthTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "keywords", label: "Keywords" },
  { id: "suggestions", label: "Suggestions" },
  { id: "competitors", label: "Competitors" },
  { id: "sites", label: "Sites" },
];

export function isGrowthTab(value: string): value is GrowthTab {
  return GROWTH_TABS.some((t) => t.id === value);
}
