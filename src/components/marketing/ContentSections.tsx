import { Fragment } from "react";

import {
  MarketingPageH2,
  MarketingPageSection,
  SectionReveal,
} from "@/components/marketing/MarketingPageChrome";
import { parseInlineLinks, type ContentBlock, type ContentSection } from "@/lib/seo/content-blocks";

/** Renders text containing [label](/path) inline links. */
export function InlineText({ text }: { text: string }) {
  return (
    <>
      {parseInlineLinks(text).map((part, index) =>
        part.kind === "link" ? (
          <a
            key={`${part.href}-${index}`}
            href={part.href}
            className="font-semibold text-[var(--mkt-green-deep)] underline underline-offset-2"
          >
            {part.text}
          </a>
        ) : (
          <Fragment key={index}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

export function ContentBlocks({ blocks }: { blocks: readonly ContentBlock[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        if (block.type === "p") {
          return (
            <p
              key={index}
              className="mt-4 max-w-3xl text-[15px] leading-relaxed text-[var(--mkt-muted)] sm:text-[16px]"
            >
              <InlineText text={block.text} />
            </p>
          );
        }
        if (block.type === "h3") {
          return (
            <h3 key={index} className="mt-6 text-[17px] font-bold text-[var(--mkt-ink)]">
              {block.text}
            </h3>
          );
        }
        if (block.type === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={index}
              className={`mt-4 max-w-3xl space-y-2 pl-5 text-[15px] leading-relaxed text-[var(--mkt-muted)] sm:text-[16px] ${
                block.ordered ? "list-decimal" : "list-disc"
              }`}
            >
              {block.items.map((item) => (
                <li key={item}>
                  <InlineText text={item} />
                </li>
              ))}
            </Tag>
          );
        }
        return (
          <div
            key={index}
            className="mt-5 overflow-x-auto rounded-2xl border border-[var(--mkt-line)] bg-white"
          >
            <table
              className="w-full border-collapse text-left text-[14px]"
              style={{ minWidth: `${Math.max(480, block.columns.length * 150)}px` }}
            >
              {block.caption ? <caption className="sr-only">{block.caption}</caption> : null}
              <thead>
                <tr className="border-b border-[var(--mkt-line)] bg-[var(--mkt-soft)]/60">
                  {block.columns.map((col) => (
                    <th key={col} scope="col" className="px-4 py-3 font-bold text-[var(--mkt-ink)]">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row) => (
                  <tr key={row[0]} className="border-b border-[var(--mkt-line)] last:border-b-0">
                    {row.map((cell, cellIndex) =>
                      cellIndex === 0 ? (
                        <th
                          key={`${row[0]}-${cellIndex}`}
                          scope="row"
                          className="px-4 py-3 font-semibold text-[var(--mkt-ink)]"
                        >
                          {cell}
                        </th>
                      ) : (
                        <td
                          key={`${row[0]}-${cellIndex}`}
                          className="px-4 py-3 text-[var(--mkt-muted)]"
                        >
                          {cell}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </>
  );
}

/** One MarketingPageSection per content section, alternating soft backgrounds. */
export function ContentSectionList({
  sections,
  startSoft = false,
}: {
  sections: readonly ContentSection[];
  startSoft?: boolean;
}) {
  return (
    <>
      {sections.map((section, index) => (
        <MarketingPageSection
          key={section.h2}
          id={section.id}
          soft={startSoft ? index % 2 === 0 : index % 2 === 1}
          className="py-8 sm:py-10"
        >
          <SectionReveal>
            <MarketingPageH2>{section.h2}</MarketingPageH2>
            <ContentBlocks blocks={section.blocks} />
          </SectionReveal>
        </MarketingPageSection>
      ))}
    </>
  );
}
