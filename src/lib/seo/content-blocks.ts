/**
 * Shared, JSON-friendly content blocks for marketing pages.
 * Text may contain inline links written as [label](/path). The same data is rendered
 * by React (ContentSections.tsx) and by scripts/prerender-public-pages.mjs.
 */

export type ContentBlock =
  | { type: "p"; text: string }
  | { type: "h3"; text: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "table"; caption?: string; columns: string[]; rows: string[][] };

export type ContentSection = {
  id?: string;
  h2: string;
  blocks: ContentBlock[];
};

const INLINE_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

export type InlinePart =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string };

/** Split text into plain and [label](href) link parts. */
export function parseInlineLinks(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE_LINK)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ kind: "text", text: text.slice(last, index) });
    parts.push({ kind: "link", text: match[1], href: match[2] });
    last = index + match[0].length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}

/** Text with link markup removed (for JSON-LD and plain-text uses). */
export function stripInlineLinks(text: string): string {
  return text.replace(INLINE_LINK, "$1");
}
