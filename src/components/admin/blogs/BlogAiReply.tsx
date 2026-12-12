import type { ReactNode } from "react";

type ReplyBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] };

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
    .replace(/```json[\s\S]*?```/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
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

export function BlogAiReply({ text }: { text: string }) {
  const blocks = parseBlogAiReply(text);
  if (blocks.length === 0) return null;
  return (
    <div className="space-y-2.5 text-[13.5px] leading-6 text-slate-700">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return (
            <p key={index} className="pt-0.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#0F766E]">
              {block.text}
            </p>
          );
        }
        if (block.type === "list") {
          const ListTag = block.ordered ? "ol" : "ul";
          return (
            <ListTag key={index} className={block.ordered ? "list-decimal space-y-1.5 pl-5" : "list-disc space-y-1.5 pl-5"}>
              {block.items.map((item) => (
                <li key={item}>{inlineNodes(item)}</li>
              ))}
            </ListTag>
          );
        }
        return <p key={index}>{inlineNodes(block.text)}</p>;
      })}
    </div>
  );
}
