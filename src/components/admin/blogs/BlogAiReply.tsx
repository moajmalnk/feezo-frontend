import type { ReactNode } from "react";

export type BlogAiUiBlock =
  | {
      type: "cards";
      items: Array<{ title: string; value?: string; subtitle?: string }>;
    }
  | {
      type: "table";
      title?: string;
      columns: string[];
      rows: Array<Array<string | number>>;
    }
  | {
      type: "chart";
      chartType: "bar" | "pie";
      title?: string;
      labels: string[];
      values: number[];
    };

type ReplyBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] };

const CHART_COLORS = ["#0F766E", "#F59E0B", "#3B82F6", "#8B5CF6", "#F43F5E", "#0D9488"];

function inlineNodes(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-slate-900">
          {inlineNodes(token.slice(2, -2))}
        </strong>,
      );
    } else {
      nodes.push(
        <code key={key} className="rounded bg-slate-100 px-1 py-0.5 text-[12px] text-[#0F766E]">
          {token.slice(1, -1)}
        </code>,
      );
    }
    key += 1;
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function cleanReply(raw: string): string {
  return raw
    .replace(/```json[\s\S]*?(?:```|$)/g, "")
    .replace(/```[\s\S]*$/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
}

export function extractBlogAiFence(raw: string): { text: string; blocks: BlogAiUiBlock[] } {
  const text = cleanReply(raw);
  const match = raw.match(/```json\s*([\s\S]*?)(?:```|$)/);
  if (!match) return { text, blocks: [] };
  try {
    const parsed = JSON.parse(match[1].trim()) as { text?: unknown; blocks?: unknown };
    const blocks = sanitizeBlogAiBlocks(parsed.blocks);
    const before = raw.split(/```json/)[0]?.replace(/\r\n/g, "\n").trim() ?? "";
    const fenced = typeof parsed.text === "string" ? parsed.text.trim() : "";
    return { text: before || fenced || text, blocks };
  } catch {
    return { text, blocks: [] };
  }
}

function asText(value: unknown, max = 80): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function sanitizeBlogAiBlocks(raw: unknown): BlogAiUiBlock[] {
  if (!Array.isArray(raw)) return [];
  const out: BlogAiUiBlock[] = [];
  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== "object") continue;
    const block = item as Record<string, unknown>;
    if (block.type === "cards" && Array.isArray(block.items)) {
      const items = block.items
        .slice(0, 8)
        .map((card) => {
          if (!card || typeof card !== "object") return null;
          const row = card as Record<string, unknown>;
          const title = asText(row.title, 40);
          if (!title) return null;
          return {
            title,
            value: asText(row.value, 24),
            subtitle: asText(row.subtitle, 80),
          };
        })
        .filter((card): card is { title: string; value: string; subtitle: string } => card !== null);
      if (items.length) out.push({ type: "cards", items });
      continue;
    }
    if (block.type === "table" && Array.isArray(block.columns) && Array.isArray(block.rows)) {
      const columns = block.columns.slice(0, 6).map((col) => asText(col, 32)).filter(Boolean);
      if (!columns.length) continue;
      const rows = block.rows.slice(0, 24).flatMap((row) => {
        if (!Array.isArray(row)) return [];
        const cells = columns.map((_, index) => {
          const cell = row[index];
          return typeof cell === "number" ? cell : asText(cell, 180);
        });
        return [cells];
      });
      out.push({
        type: "table",
        title: asText(block.title, 60),
        columns,
        rows,
      });
      continue;
    }
    if (block.type === "chart" && Array.isArray(block.labels) && Array.isArray(block.values)) {
      const labels = block.labels.slice(0, 8).map((label) => asText(label, 24)).filter(Boolean);
      if (!labels.length) continue;
      const values = block.values;
      out.push({
        type: "chart",
        chartType: block.chartType === "pie" ? "pie" : "bar",
        title: asText(block.title, 60),
        labels,
        values: labels.map((_, index) => Math.max(0, Number(values[index] ?? 0) || 0)),
      });
    }
  }
  return out;
}

function inventoryBlocks(published: number, drafts: number, total: number, featured: number): BlogAiUiBlock[] {
  return [
    {
      type: "cards",
      items: [
        { title: "Published", value: String(published), subtitle: "Live blog posts" },
        { title: "Drafts", value: String(drafts), subtitle: "Unpublished posts" },
        { title: "Total", value: String(total), subtitle: "CMS posts" },
        { title: "Featured", value: String(featured), subtitle: "Featured posts" },
      ],
    },
    {
      type: "chart",
      chartType: "bar",
      title: "Blog inventory",
      labels: ["Published", "Drafts", "Featured"],
      values: [published, drafts, featured],
    },
    {
      type: "table",
      title: "Blog count",
      columns: ["Metric", "Count"],
      rows: [
        ["Published", published],
        ["Drafts", drafts],
        ["Total", total],
        ["Featured", featured],
      ],
    },
  ];
}

export function inferBlogAiBlocks(raw: string): BlogAiUiBlock[] {
  const text = cleanReply(raw);
  const count = text.match(
    /Feezo currently has (\d+) published blogs and (\d+) drafts?, (\d+) posts in total\. (\d+) are featured/i,
  );
  if (count) {
    return inventoryBlocks(Number(count[1]), Number(count[2]), Number(count[3]), Number(count[4]));
  }

  const gate = text.match(/Publish gate has (\d+) failing checks?/i);
  if (gate) {
    const failed = Number(gate[1]);
    const passed = Math.max(0, 19 - failed);
    return [
      {
        type: "cards",
        items: [
          { title: "Passed", value: String(passed), subtitle: "Gate checks" },
          { title: "Failed", value: String(failed), subtitle: "Need a fix" },
          { title: "Total", value: "19", subtitle: "Publish rules" },
        ],
      },
      {
        type: "chart",
        chartType: "bar",
        title: "Publish gate",
        labels: ["Passed", "Failed"],
        values: [passed, failed],
      },
    ];
  }

  const tableLines = text.split("\n").filter((line) => line.includes("|"));
  if (tableLines.length >= 2) {
    const rows = tableLines
      .map((line) =>
        line
          .split("|")
          .map((cell) => cell.trim())
          .filter((cell, index, all) => !(index === 0 && cell === "") && !(index === all.length - 1 && cell === "")),
      )
      .filter((row) => row.length > 1 && !row.every((cell) => /^:?-{3,}:?$/.test(cell)));
    if (rows.length >= 2) {
      return [
        {
          type: "table",
          title: "Result",
          columns: rows[0],
          rows: rows.slice(1),
        },
      ];
    }
  }

  return [];
}

export function parseBlogAiReply(raw: string): ReplyBlock[] {
  const lines = cleanReply(raw).split("\n");
  const blocks: ReplyBlock[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    const text = paragraph.join(" ").replace(/\s+/g, " ").trim();
    paragraph = [];
    if (text) blocks.push({ type: "paragraph", text });
  };
  const flushList = () => {
    if (list?.items.length) blocks.push({ type: "list", ordered: list.ordered, items: list.items });
    list = null;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }
    if (trimmed.includes("|") && trimmed.split("|").length >= 3) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", text: heading[1].replace(/\*\*/g, "").trim() });
      continue;
    }
    const ordered = trimmed.match(/^\d+[.)]\s+(.+)$/);
    const bullet = trimmed.match(/^[-*]\s+(.+)$/);
    if (ordered || bullet) {
      flushParagraph();
      const orderedList = Boolean(ordered);
      if (!list || list.ordered !== orderedList) {
        flushList();
        list = { ordered: orderedList, items: [] };
      }
      list.items.push((ordered?.[1] ?? bullet?.[1] ?? "").trim());
      continue;
    }
    if (list) {
      list.items[list.items.length - 1] = `${list.items[list.items.length - 1]} ${trimmed}`.replace(/\s+/g, " ");
      continue;
    }
    paragraph.push(trimmed);
  }
  flushParagraph();
  flushList();
  return blocks;
}

function BlogAiCards({ items }: { items: Array<{ title: string; value?: string; subtitle?: string }> }) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {items.map((card) => (
        <div
          key={`${card.title}-${card.value}`}
          className="rounded-xl border border-[#0F766E]/15 bg-gradient-to-br from-[#0F766E]/10 to-white px-2.5 py-2"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0F766E]">{card.title}</p>
          {card.value ? <p className="mt-0.5 text-lg font-semibold leading-6 text-slate-900">{card.value}</p> : null}
          {card.subtitle ? <p className="text-[11px] leading-4 text-slate-500">{card.subtitle}</p> : null}
        </div>
      ))}
    </div>
  );
}

function BlogAiTable({ block }: { block: Extract<BlogAiUiBlock, { type: "table" }> }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {block.title ? (
        <p className="border-b border-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700">{block.title}</p>
      ) : null}
      <div className="max-h-80 overflow-auto">
        <table className="w-full min-w-[520px] text-left text-[11px]">
          <thead className="sticky top-0 bg-slate-50">
            <tr>
              {block.columns.map((col) => (
                <th key={col} className="px-2.5 py-1.5 font-semibold text-slate-500">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-t border-slate-100">
                {block.columns.map((_, cellIndex) => (
                  <td key={cellIndex} className="max-w-[280px] break-words px-2.5 py-1.5 align-top text-slate-800">
                    {row[cellIndex] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BlogAiChart({ block }: { block: Extract<BlogAiUiBlock, { type: "chart" }> }) {
  const max = Math.max(1, ...block.values);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2.5" role="img" aria-label={block.title || "Result diagram"}>
      {block.title ? <p className="mb-2 text-[11px] font-semibold text-slate-700">{block.title}</p> : null}
      <div className="space-y-1.5">
        {block.labels.map((label, index) => {
          const value = block.values[index] ?? 0;
          const width = `${Math.max(value > 0 ? 8 : 0, Math.round((value / max) * 100))}%`;
          return (
            <div key={`${label}-${index}`} className="grid grid-cols-[72px_1fr_28px] items-center gap-2">
              <span className="truncate text-[11px] text-slate-500">{label}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <span
                  className="block h-full rounded-full"
                  style={{ width, backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                />
              </span>
              <span className="text-right text-[11px] font-semibold text-slate-800">{value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BlogAiVisualBlocks({ blocks }: { blocks: BlogAiUiBlock[] }) {
  return (
    <div className="space-y-2">
      {blocks.map((block, index) => {
        if (block.type === "cards") return <BlogAiCards key={index} items={block.items} />;
        if (block.type === "table") return <BlogAiTable key={index} block={block} />;
        return <BlogAiChart key={index} block={block} />;
      })}
    </div>
  );
}

export function BlogAiReply({ text, blocks }: { text: string; blocks?: unknown }) {
  const extracted = extractBlogAiFence(text);
  const visual = sanitizeBlogAiBlocks(blocks);
  const shown = extracted.text || text;
  const inferred = visual.length ? visual : extracted.blocks.length ? extracted.blocks : inferBlogAiBlocks(shown);
  const prose = parseBlogAiReply(shown).filter((block) => {
    if (!inferred.length) return true;
    if (block.type === "paragraph" && /Feezo currently has \d+ published blogs/i.test(block.text)) return false;
    return true;
  });
  if (!inferred.length && prose.length === 0) return null;
  return (
    <div className="space-y-2.5 text-[13.5px] leading-6 text-slate-700">
      {inferred.length ? <BlogAiVisualBlocks blocks={inferred} /> : null}
      {prose.map((block, index) => {
        if (block.type === "heading") {
          return (
            <p key={index} className="pt-0.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#0F766E]">
              {block.text}
            </p>
          );
        }
        if (block.type === "list") {
          if (block.ordered) {
            return (
              <div key={index} className="space-y-1.5">
                {block.items.map((item, itemIndex) => {
                  const mark = item.match(/^(Did|Not did)\s+[—-]\s+(.+)$/i);
                  const did = mark?.[1].toLowerCase() === "did";
                  const body = mark?.[2] ?? item;
                  return (
                    <div key={`${itemIndex}-${item}`} className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
                      <div className="flex items-center gap-2">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0F766E]">
                          Step {itemIndex + 1}
                        </p>
                        {mark ? (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                              did ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {did ? "Did" : "Not did"}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[13px] leading-5 text-slate-800">{inlineNodes(body)}</p>
                    </div>
                  );
                })}
              </div>
            );
          }
          return (
            <div key={index} className="space-y-1.5">
              {block.items.map((item) => (
                <div key={item} className="rounded-xl border border-rose-100 bg-rose-50/70 px-2.5 py-2 text-[13px] leading-5 text-slate-800">
                  {inlineNodes(item)}
                </div>
              ))}
            </div>
          );
        }
        return <p key={index}>{inlineNodes(block.text)}</p>;
      })}
    </div>
  );
}
