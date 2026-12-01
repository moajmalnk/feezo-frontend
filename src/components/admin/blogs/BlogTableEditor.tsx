import { Columns3, Rows3, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { TableData } from "@/lib/api/blogs";
import { cn } from "@/lib/utils";

type Props = {
  value: TableData;
  onChange: (next: TableData) => void;
  onRemove: () => void;
};

function colLabel(index: number): string {
  let n = index;
  let label = "";
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}

function normalizeHeaderRow(table: TableData, enabled: boolean): TableData {
  return {
    ...table,
    rows: table.rows.map((row, ri) => ({
      cells: row.cells.map((cell, ci) => ({
        ...cell,
        isHeader: enabled
          ? ri === 0 || Boolean(cell.isHeader && ci === 0 && ri > 0)
          : Boolean(cell.isHeader && ri > 0 && ci === 0),
      })),
    })),
  };
}

function setFirstColumnHeaders(table: TableData, enabled: boolean): TableData {
  const headerRow = table.rows[0]?.cells.every((c) => c.isHeader) ?? false;
  return {
    ...table,
    rows: table.rows.map((row, ri) => ({
      cells: row.cells.map((cell, ci) => {
        if (ci === 0) {
          return { ...cell, isHeader: enabled || (headerRow && ri === 0) };
        }
        if (ri === 0) {
          return { ...cell, isHeader: headerRow };
        }
        return { ...cell, isHeader: false };
      }),
    })),
  };
}

export function BlogTableEditor({ value, onChange, onRemove }: Props) {
  const colCount = Math.max(1, value.rows[0]?.cells.length || 1);
  const rowCount = Math.max(1, value.rows.length);
  const headerRowOn = value.rows[0]?.cells.every((c) => c.isHeader) ?? false;
  const firstColHeaderOn =
    value.rows.length > 1 &&
    value.rows.slice(1).every((row) => Boolean(row.cells[0]?.isHeader));

  const updateCell = (ri: number, ci: number, content: string) => {
    onChange({
      ...value,
      rows: value.rows.map((row, rIdx) =>
        rIdx !== ri
          ? row
          : {
              cells: row.cells.map((cell, cIdx) =>
                cIdx === ci ? { ...cell, content } : cell,
              ),
            },
      ),
    });
  };

  const addRow = () => {
    onChange({
      ...value,
      rows: [
        ...value.rows,
        {
          cells: Array.from({ length: colCount }, (_, ci) => ({
            content: "",
            isHeader: firstColHeaderOn && ci === 0,
          })),
        },
      ],
    });
  };

  const addColumn = () => {
    onChange({
      ...value,
      rows: value.rows.map((row, ri) => ({
        cells: [
          ...row.cells,
          { content: "", isHeader: headerRowOn && ri === 0 },
        ],
      })),
    });
  };

  const removeRow = (ri: number) => {
    if (rowCount <= 1) return;
    const rows = value.rows.filter((_, i) => i !== ri);
    onChange(
      headerRowOn
        ? normalizeHeaderRow({ ...value, rows }, true)
        : { ...value, rows },
    );
  };

  const removeColumn = (ci: number) => {
    if (colCount <= 1) return;
    onChange({
      ...value,
      rows: value.rows.map((row) => ({
        cells: row.cells.filter((_, i) => i !== ci),
      })),
    });
  };

  return (
    <div className="max-w-full overflow-hidden rounded-2xl border border-[#E5E5E5] bg-[#F8FAFC]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] bg-white px-3 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 rounded-full"
            onClick={addRow}
          >
            <Rows3 className="mr-1.5 h-3.5 w-3.5" />
            Add row
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 rounded-full"
            onClick={addColumn}
          >
            <Columns3 className="mr-1.5 h-3.5 w-3.5" />
            Add column
          </Button>
          <span className="text-[11px] text-black/40">
            {rowCount} × {colCount}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 shrink-0 rounded-full text-red-600 hover:bg-red-50 hover:text-red-700"
          onClick={onRemove}
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
          Remove table
        </Button>
      </div>

      <div className="min-w-0 space-y-3 p-3">
        <div className="space-y-1.5">
          <Label className="text-[11px] uppercase tracking-wide text-black/45">
            Caption
          </Label>
          <Input
            value={value.caption || ""}
            onChange={(e) => onChange({ ...value, caption: e.target.value })}
            placeholder="Optional table caption shown above the table"
            className="rounded-xl bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-4 rounded-xl border border-[#E5E5E5] bg-white px-3 py-2.5">
          <label className="flex items-center gap-2 text-[13px] text-black/70">
            <Switch
              checked={headerRowOn}
              onCheckedChange={(on) => onChange(normalizeHeaderRow(value, on))}
            />
            Header row
          </label>
          <label className="flex items-center gap-2 text-[13px] text-black/70">
            <Switch
              checked={firstColHeaderOn}
              onCheckedChange={(on) => onChange(setFirstColumnHeaders(value, on))}
            />
            Header column
          </label>
        </div>

        <div className="max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-[#E5E5E5] bg-white [-webkit-overflow-scrolling:touch]">
          <table className="w-full min-w-[min(100%,520px)] border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC]">
                <th className="sticky left-0 z-[1] w-10 border-b border-[#EFEFEF] bg-[#F8FAFC] px-2 py-1.5" />
                {Array.from({ length: colCount }, (_, ci) => (
                  <th
                    key={ci}
                    className="min-w-[7.5rem] border-b border-l border-[#EFEFEF] px-2 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-black/40"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{colLabel(ci)}</span>
                      <button
                        type="button"
                        className="rounded p-0.5 text-black/25 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                        disabled={colCount <= 1}
                        onClick={() => removeColumn(ci)}
                        aria-label={`Remove column ${colLabel(ci)}`}
                        title="Remove column"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </th>
                ))}
                <th className="sticky right-0 z-[1] w-10 border-b border-l border-[#EFEFEF] bg-[#F8FAFC]" />
              </tr>
            </thead>
            <tbody>
              {value.rows.map((row, ri) => (
                <tr key={ri} className="align-top">
                  <td className="sticky left-0 z-[1] border-b border-[#F1F1F1] bg-white px-2 py-1.5 text-center text-[11px] font-semibold text-black/35">
                    {ri + 1}
                  </td>
                  {row.cells.map((cell, ci) => {
                    const isHeader = Boolean(cell.isHeader);
                    return (
                      <td
                        key={ci}
                        className={cn(
                          "min-w-[7.5rem] max-w-[14rem] border-b border-l border-[#F1F1F1] p-1.5",
                          isHeader && "bg-[#F4F5F7]",
                        )}
                      >
                        <Input
                          value={cell.content}
                          onChange={(e) => updateCell(ri, ci, e.target.value)}
                          placeholder={
                            isHeader
                              ? ri === 0
                                ? `Column ${colLabel(ci)}`
                                : "Row label"
                              : "Cell"
                          }
                          className={cn(
                            "h-9 w-full min-w-0 rounded-lg border-black/10 bg-white text-[13px]",
                            isHeader && "font-semibold",
                          )}
                        />
                      </td>
                    );
                  })}
                  <td className="sticky right-0 z-[1] border-b border-l border-[#F1F1F1] bg-white px-1 py-1.5 text-center">
                    <button
                      type="button"
                      className="rounded p-1 text-black/25 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                      disabled={rowCount <= 1}
                      onClick={() => removeRow(ri)}
                      aria-label={`Remove row ${ri + 1}`}
                      title="Remove row"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="min-w-0 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-black/40">
            Preview
          </p>
          <figure className="feezo-blog-table !mt-0 max-w-full">
            {value.caption?.trim() ? (
              <figcaption className="feezo-blog-table__caption">
                {value.caption}
              </figcaption>
            ) : null}
            <div className="feezo-blog-table__scroll">
              <table>
                {headerRowOn ? (
                  <thead>
                    <tr>
                      {value.rows[0].cells.map((cell, ci) => (
                        <th key={ci} scope="col">
                          {cell.content.trim() || "—"}
                        </th>
                      ))}
                    </tr>
                  </thead>
                ) : null}
                <tbody>
                  {(headerRowOn ? value.rows.slice(1) : value.rows).map(
                    (row, ri) => (
                      <tr key={ri}>
                        {row.cells.map((cell, ci) => {
                          const Tag = cell.isHeader ? "th" : "td";
                          return (
                            <Tag
                              key={ci}
                              scope={cell.isHeader ? "row" : undefined}
                            >
                              {cell.content.trim() || (
                                <span className="text-black/25">—</span>
                              )}
                            </Tag>
                          );
                        })}
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          </figure>
        </div>
      </div>
    </div>
  );
}
