import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import { apiBaseUrl, getApiToken } from "@/lib/api/client";
import { formatInAppZone, formatNow, isBlankDate, parseAppInstant } from "@/lib/dates";
import { resolveMediaUrl } from "@/lib/media";
import {
  currentPayrollMonth,
  formatPayrollMonthLabel,
  resolvePaymentFeeLines,
  schoolInitials,
  type Payment,
  type SchoolDetails,
  type Staff,
  type Student,
} from "@/lib/tenant-store";
import { refreshSessionPdfCredit, sessionPdfCreditEnabled } from "@/lib/auth";
import {
  DEFAULT_BRAND_PRIMARY,
  DEFAULT_BRAND_SECONDARY,
  getActiveBrandPalette,
  lookFromInput,
  pdfFontName,
} from "@/lib/brand-theme";
import { defaultSealToPng, defaultSignatureSvg, svgMarkupToPng } from "@/lib/school-marks";
import { amountInWords } from "@/lib/amount-words";
import { isEmbeddedWebView, saveFile } from "@/lib/native-download";
import {
  getReceiptPrintCopies,
  getReceiptPrintLayout,
  type ReceiptPrintLayout,
} from "@/lib/receipt-layout";
import { formatDownloadFilename, slugYear, todayStamp } from "@/lib/download-names";
import { payrollSafeSalaryAmount } from "@/lib/staff-salary";
import {
  feeStatementHeadline,
  isScheduledFeeLedgerRow,
  resolveStudentLedgerStatus,
  uniqueStudentReceipts,
  type StudentLedgerRow,
  type StudentReceipt,
} from "@/lib/student-fees";
import {
  asciiCurrencyText,
  formatAmount,
  formatMoney,
  formatMoneyPdf,
  CURRENCY_TOKEN_SRC,
} from "@/lib/money";

function triggerDownload(blob: Blob, filename: string) {
  void saveFile(blob, filename);
}

export function downloadBlobFile(blob: Blob, filename: string) {
  triggerDownload(blob, filename);
}

export type PdfEmitAction = "download" | "print" | "preview";

function waitForPrintStart(frameWindow: Window): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    let fallback = 0;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(fallback);
      frameWindow.removeEventListener("beforeprint", finish);
      window.removeEventListener("beforeprint", finish);
      media?.removeEventListener("change", onMedia);
      resolve();
    };
    const onMedia = () => {
      if (media?.matches) finish();
    };
    const media = window.matchMedia?.("print");
    frameWindow.addEventListener("beforeprint", finish);
    window.addEventListener("beforeprint", finish);
    media?.addEventListener("change", onMedia);
    // Chrome PDF iframes sometimes skip beforeprint; treat print() as started shortly after.
    fallback = window.setTimeout(finish, 400);
  });
}

const PRINT_ROOT_CLASS = "feezo-printing";
const PDF_PRINT_SCALE = 2;

type PrintPageImage = {
  src: string;
  widthMm: number;
  heightMm: number;
};

function ensurePdfWorker() {
  if (!GlobalWorkerOptions.workerSrc) {
    GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }
}

function pdfPointsToMm(points: number) {
  return (points * 25.4) / 72;
}

function setPrintRootActive(active: boolean) {
  document.documentElement.classList.toggle(PRINT_ROOT_CLASS, active);
}

async function rasterizePdfBlob(blob: Blob): Promise<PrintPageImage[]> {
  ensurePdfWorker();
  const data = new Uint8Array(await blob.arrayBuffer());
  const loadingTask = getDocument({ data });
  const pdf = await loadingTask.promise;
  const pages: PrintPageImage[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: PDF_PRINT_SCALE });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const canvasContext = canvas.getContext("2d");
      if (!canvasContext) {
        throw new Error("Could not prepare the print page");
      }
      await page.render({ canvas, canvasContext, viewport }).promise;
      pages.push({
        src: canvas.toDataURL("image/png"),
        widthMm: pdfPointsToMm(baseViewport.width),
        heightMm: pdfPointsToMm(baseViewport.height),
      });
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }
  if (!pages.length) {
    throw new Error("Could not prepare the print page");
  }
  return pages;
}

function buildPrintHtml(pages: PrintPageImage[]) {
  const first = pages[0];
  const pageRules = pages
    .map(
      (page, index) =>
        `@page page${index + 1} { size: ${page.widthMm.toFixed(2)}mm ${page.heightMm.toFixed(2)}mm; margin: 0; }`,
    )
    .join("\n");
  const sheets = pages
    .map(
      (page, index) =>
        `<img class="sheet" style="page: page${index + 1}; width: ${page.widthMm.toFixed(2)}mm; height: ${page.heightMm.toFixed(2)}mm;" src="${page.src}" alt="" />`,
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8" /><title>Print</title>
    <style>
      ${pageRules}
      @page { size: ${first.widthMm.toFixed(2)}mm ${first.heightMm.toFixed(2)}mm; margin: 0; }
      html, body { margin: 0; padding: 0; background: #fff; }
      .sheet { display: block; break-after: page; page-break-after: always; }
      .sheet:last-child { break-after: auto; page-break-after: auto; }
    </style></head><body>${sheets}</body></html>`;
}

function waitForPrintImages(frameDoc: Document): Promise<void> {
  const images = Array.from(frameDoc.images);
  if (!images.length) return Promise.resolve();
  return Promise.all(
    images.map((image) =>
      image.complete
        ? Promise.resolve()
        : new Promise<void>((resolve, reject) => {
            image.addEventListener("load", () => resolve(), { once: true });
            image.addEventListener(
              "error",
              () => reject(new Error("Could not load the print page")),
              {
                once: true,
              },
            );
          }),
    ),
  ).then(() => undefined);
}

function printHtmlDocument(html: string, pageWidthMm: number, pageHeightMm: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.left = "0";
    iframe.style.top = "0";
    iframe.style.width = `${pageWidthMm}mm`;
    iframe.style.height = `${pageHeightMm}mm`;
    iframe.style.opacity = "0";
    iframe.style.pointerEvents = "none";
    iframe.style.border = "none";
    iframe.style.zIndex = "-1";

    let cleaned = false;
    let settled = false;
    let printStarted = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      setPrintRootActive(false);
      if (iframe.parentNode) document.body.removeChild(iframe);
    };

    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error instanceof Error ? error : new Error("Could not open the print dialog"));
    };

    const succeed = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    const startPrint = () => {
      if (printStarted || settled) return;
      printStarted = true;
      const frameWindow = iframe.contentWindow;
      const frameDoc = iframe.contentDocument;
      if (!frameWindow || !frameDoc) {
        fail(new Error("Could not open the print dialog"));
        return;
      }
      void waitForPrintImages(frameDoc)
        .then(() => {
          if (settled) return;
          frameWindow.addEventListener("afterprint", cleanup, { once: true });
          window.addEventListener("afterprint", cleanup, { once: true });
          window.requestAnimationFrame(() => {
            if (settled) return;
            const started = waitForPrintStart(frameWindow);
            try {
              frameWindow.focus();
              frameWindow.print();
            } catch (error) {
              fail(error);
              return;
            }
            void started.then(succeed);
          });
        })
        .catch(fail);
    };

    iframe.onload = () => startPrint();
    window.setTimeout(cleanup, 60_000);
    setPrintRootActive(true);
    document.body.appendChild(iframe);
    const frameDoc = iframe.contentDocument;
    if (!frameDoc) {
      fail(new Error("Could not open the print dialog"));
      return;
    }
    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();
    if (frameDoc.readyState === "complete") startPrint();
  });
}

export async function printJsPdf(doc: jsPDF, filename = "document.pdf"): Promise<void> {
  const blob = doc.output("blob");
  if (isEmbeddedWebView()) {
    const result = await saveFile(blob, filename, "print");
    if (result === "failed" || result === "aborted") {
      throw new Error("Could not open the print dialog");
    }
    return;
  }

  const pages = await rasterizePdfBlob(blob);
  await printHtmlDocument(buildPrintHtml(pages), pages[0].widthMm, pages[0].heightMm);
}

export function previewJsPdf(doc: jsPDF, filename = "document.pdf") {
  const blob = doc.output("blob");
  if (isEmbeddedWebView()) {
    void saveFile(blob, filename, "preview");
    return;
  }
  const url = URL.createObjectURL(blob);
  const tab = window.open(url, "_blank", "noopener,noreferrer");
  if (!tab) {
    URL.revokeObjectURL(url);
    throw new Error("Popup blocked");
  }
  tab.addEventListener("beforeunload", () => URL.revokeObjectURL(url), { once: true });
  setTimeout(() => URL.revokeObjectURL(url), 120_000);
}

/** Repeat the finished pages so one print job produces N identical copies. */
function repeatPdfForPrint(doc: jsPDF, copies: number) {
  const extra = Math.max(0, Math.floor(copies) - 1);
  if (extra === 0) return;
  const pageCount = doc.getNumberOfPages();
  const pages = doc.internal.pages as unknown as unknown[][];
  const snapshots = pages.slice(1, pageCount + 1).map((commands) => commands.slice());
  const sizes = snapshots.map((_, index) => {
    doc.setPage(index + 1);
    return {
      width: doc.internal.pageSize.getWidth(),
      height: doc.internal.pageSize.getHeight(),
    };
  });
  for (let copy = 0; copy < extra; copy++) {
    for (let index = 0; index < pageCount; index++) {
      const { width, height } = sizes[index];
      doc.addPage([width, height], width > height ? "l" : "p");
      pages[doc.getNumberOfPages()].push(...snapshots[index]);
    }
  }
}

export async function emitPdf(
  doc: jsPDF,
  filename: string,
  action: PdfEmitAction = "download",
): Promise<void> {
  if (action === "print") {
    await printJsPdf(doc, filename);
  } else if (action === "preview") {
    previewJsPdf(doc, filename);
  } else {
    await saveFile(doc.output("blob"), filename);
  }
}

function escapeCsvCell(value: string | number) {
  const text = String(value);
  if (text.includes(",") || text.includes('"') || text.includes("\n")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export type CsvSection = {
  title?: string;
  headers: string[];
  rows: (string | number)[][];
};

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  downloadCsvSections(filename, [{ headers, rows }]);
}

export function downloadCsvSections(filename: string, sections: CsvSection[]) {
  const lines: string[] = [];
  sections.forEach((section, index) => {
    if (index > 0) lines.push("");
    if (section.title) lines.push(escapeCsvCell(section.title));
    lines.push(section.headers.map(escapeCsvCell).join(","));
    for (const row of section.rows) {
      lines.push(row.map(escapeCsvCell).join(","));
    }
  });
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, filename);
}

function pdfSafe(text: string) {
  return asciiCurrencyText(String(text ?? ""))
    .replace(/[·•∙]/g, " | ")
    .replace(/[−–—]/g, "-")
    .replace(/\s*[→⇒➔➜➞]+\s*/g, " -> ")
    .replace(/\s*[←⇐]+\s*/g, " <- ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "");
}

export function truncatePdfCell(text: string, maxLen = 96) {
  const clean = pdfSafe(text).trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1))}…`;
}

type TablePdfColumnStyle = {
  cellWidth?: number;
  halign?: "left" | "center" | "right";
};

export type TablePdfRichCell = {
  content: string;
  colSpan?: number;
  rowSpan?: number;
  styles?: {
    halign?: "left" | "center" | "right";
    fontStyle?: "normal" | "bold" | "italic";
    fillColor?: [number, number, number];
    textColor?: [number, number, number];
  };
};

type TablePdfRowCell = string | number | TablePdfRichCell;

function normalizePdfTableCell(cell: TablePdfRowCell): string | TablePdfRichCell {
  if (typeof cell === "object" && cell !== null && "content" in cell) {
    return {
      ...cell,
      content: pdfSafe(cell.content),
    };
  }
  return pdfSafe(String(cell));
}

function fillTableColumnWidths(
  styles: Record<number, TablePdfColumnStyle>,
  columnCount: number,
  contentWidth: number,
): Record<number, TablePdfColumnStyle> {
  const next: Record<number, TablePdfColumnStyle> = {};
  for (let index = 0; index < columnCount; index += 1) {
    next[index] = { ...styles[index] };
  }

  const widths = Array.from({ length: columnCount }, (_, index) => next[index].cellWidth ?? 0);
  const assignedTotal = widths.reduce((sum, width) => sum + width, 0);
  const unassigned = widths
    .map((width, index) => (width > 0 ? -1 : index))
    .filter((index) => index >= 0);

  if (assignedTotal > contentWidth && assignedTotal > 0) {
    const scale = contentWidth / assignedTotal;
    for (let index = 0; index < columnCount; index += 1) {
      if (next[index].cellWidth) next[index].cellWidth = next[index].cellWidth! * scale;
    }
    return next;
  }

  const leftover = contentWidth - assignedTotal;
  if (leftover <= 0.2) return next;

  if (unassigned.length > 0) {
    const share = leftover / unassigned.length;
    for (const index of unassigned) {
      next[index].cellWidth = share;
    }
    return next;
  }

  let flexIndex = 0;
  let flexWidth = -1;
  for (let index = 0; index < columnCount; index += 1) {
    const align = next[index].halign ?? "left";
    const width = next[index].cellWidth ?? 0;
    if (align !== "right" && width >= flexWidth) {
      flexIndex = index;
      flexWidth = width;
    }
  }
  next[flexIndex].cellWidth = (next[flexIndex].cellWidth ?? 0) + leftover;
  return next;
}

function resolveTableColumnStyles(
  headers: string[],
  contentWidth: number,
  columnStyles?: Record<number, TablePdfColumnStyle>,
) {
  return fillTableColumnWidths(
    columnStyles ?? buildDefaultTableColumnStyles(headers, contentWidth),
    headers.length,
    contentWidth,
  );
}

function lastPdfTableY(doc: jsPDF) {
  return (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
}

function ensurePdfTableSpace(doc: jsPDF, startY: number, needed: number, margin: number) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (startY + needed <= pageHeight - 16) return startY;
  doc.addPage();
  return margin + 8;
}

function buildDefaultTableColumnStyles(
  headers: string[],
  contentWidth: number,
): Record<number, TablePdfColumnStyle> {
  const labels = headers.map((header) => header.toLowerCase());
  const fixedWidths: Record<number, number> = {};
  const styles: Record<number, TablePdfColumnStyle> = {};

  labels.forEach((label, index) => {
    if (
      ["id", "transaction", "ref", "voucher"].some((key) => label.includes(key)) ||
      label === "receipt"
    ) {
      fixedWidths[index] = 24;
      return;
    }
    if (["account", "name", "payee", "student", "staff"].some((key) => label.includes(key))) {
      fixedWidths[index] = 42;
      return;
    }
    if (label.includes("class") || label.includes("cls")) {
      fixedWidths[index] = 24;
      return;
    }
    if (label.includes("guardian")) {
      fixedWidths[index] = 30;
      return;
    }
    if (label === "due" || label.endsWith(" due")) {
      fixedWidths[index] = 24;
      styles[index] = { halign: "right" };
      return;
    }
    if (label.includes("category")) {
      fixedWidths[index] = 28;
      return;
    }
    if (["period", "month", "term"].some((key) => label.includes(key))) {
      fixedWidths[index] = 20;
      return;
    }
    if (label.includes("mode")) {
      fixedWidths[index] = 18;
      return;
    }
    if (label.includes("amount")) {
      fixedWidths[index] = 28;
      styles[index] = { halign: "right" };
      return;
    }
    if (["time", "date"].some((key) => label.includes(key))) {
      fixedWidths[index] = label.includes("time") ? 40 : 28;
      return;
    }
    if (label.includes("type")) {
      fixedWidths[index] = 34;
      return;
    }
    if (label.includes("line")) {
      fixedWidths[index] = 48;
      return;
    }
    if (label.includes("status")) {
      fixedWidths[index] = 22;
      return;
    }
    if (label.includes("role")) {
      fixedWidths[index] = 22;
      return;
    }
    if (label.includes("dept")) {
      fixedWidths[index] = 22;
      return;
    }
    if (label.includes("attn") || label.includes("attendance")) {
      fixedWidths[index] = 16;
      return;
    }
    if (
      [
        "basic",
        "gross",
        "payable",
        "allow",
        "debit",
        "credit",
        "balance",
        "income",
        "expense",
        "net",
        "collected",
        "outstanding",
        "assets",
        "liabilit",
        "equity",
        "receipt",
        "payment",
        "cleared",
        "uncleared",
        "difference",
        "statement",
      ].some((key) => label.includes(key))
    ) {
      fixedWidths[index] = label.includes("balance") || label.includes("statement") ? 28 : 22;
      styles[index] = { halign: "right" };
    }
  });

  const fixedTotal = Object.values(fixedWidths).reduce((sum, width) => sum + width, 0);
  const openIndexes = labels.map((_, index) => index).filter((index) => fixedWidths[index] == null);
  const growIndexes = openIndexes.filter((index) => {
    const label = labels[index] ?? "";
    return (
      label.includes("narration") ||
      label.includes("note") ||
      label.includes("remark") ||
      label.includes("particular")
    );
  });
  const companionIndexes = openIndexes.filter((index) => !growIndexes.includes(index));
  const companionWidth = 40;
  const reserved = companionIndexes.length * companionWidth;
  const growRoom = Math.max(36, contentWidth - fixedTotal - reserved);
  const growShare = growIndexes.length > 0 ? growRoom / growIndexes.length : 0;

  for (const index of companionIndexes) {
    styles[index] = {
      ...styles[index],
      cellWidth: companionWidth,
      halign: styles[index]?.halign ?? "left",
    };
  }
  for (const index of growIndexes) {
    styles[index] = {
      ...styles[index],
      cellWidth: growShare,
      halign: "left",
    };
  }

  Object.entries(fixedWidths).forEach(([index, width]) => {
    const columnIndex = Number(index);
    styles[columnIndex] = { ...styles[columnIndex], cellWidth: width };
  });

  if (headers.length === 2) {
    const amountIndex = labels.findIndex(
      (label) => label.includes("amount") || label.includes("rs."),
    );
    const labelIndex = amountIndex === 0 ? 1 : 0;
    const amountWidth = 42;
    if (amountIndex >= 0) {
      styles[amountIndex] = { ...styles[amountIndex], cellWidth: amountWidth, halign: "right" };
    }
    styles[labelIndex] = {
      ...styles[labelIndex],
      cellWidth: Math.max(48, contentWidth - amountWidth),
      halign: "left",
    };
  }

  return fillTableColumnWidths(styles, headers.length, contentWidth);
}

type TablePdfSummaryItem = {
  label: string;
  value: string;
};

function drawPdfSummaryStrip(
  doc: jsPDF,
  startY: number,
  margin: number,
  contentWidth: number,
  items: TablePdfSummaryItem[],
  brand: ReturnType<typeof getActiveBrandPalette>,
) {
  if (!items.length) return startY;
  const y = ensurePdfTableSpace(doc, startY, 22, margin);
  const columnWidth = contentWidth / items.length;
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, top: margin, bottom: 16 },
    tableWidth: contentWidth,
    head: [items.map((item) => pdfSafe(item.label))],
    body: [items.map((item) => pdfSafe(item.value))],
    theme: "grid",
    styles: {
      fontSize: 8,
      cellPadding: { top: 3.2, right: 3, bottom: 3.2, left: 3 },
      halign: "center",
      valign: "middle",
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: brand.softRgb,
      textColor: [71, 85, 105],
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "center",
      valign: "middle",
    },
    bodyStyles: {
      fontStyle: "bold",
      fontSize: 9,
      halign: "center",
    },
    columnStyles: Object.fromEntries(items.map((_, index) => [index, { cellWidth: columnWidth }])),
  });
  return lastPdfTableY(doc);
}

type TablePdfAppendTable = {
  title?: string;
  headers: string[];
  rows: TablePdfRowCell[][];
  emptyMessage?: string;
  striped?: boolean;
  columnStyles?: Record<number, TablePdfColumnStyle>;
};

function drawPdfSectionTitle(doc: jsPDF, title: string, y: number, margin: number) {
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafe(title), margin, y + 4);
  return y + 8;
}

function applyAlignedPdfTable(
  doc: jsPDF,
  options: {
    startY: number;
    margin: number;
    contentWidth: number;
    headers: string[];
    body: ReturnType<typeof normalizePdfTableCell>[][];
    brand: ReturnType<typeof getActiveBrandPalette>;
    fontSize: number;
    striped?: boolean;
    columnStyles?: Record<number, TablePdfColumnStyle>;
    /** Tighter horizontal padding when a sheet has many columns. */
    cellPadX?: number;
  },
) {
  const columnStyles = resolveTableColumnStyles(
    options.headers,
    options.contentWidth,
    options.columnStyles,
  );
  const padX = options.cellPadX ?? 3;
  autoTable(doc, {
    startY: options.startY,
    margin: { left: options.margin, right: options.margin, top: 16, bottom: 18 },
    tableWidth: options.contentWidth,
    head: [options.headers.map((header) => pdfSafe(header))],
    body: options.body,
    theme: "grid",
    styles: {
      fontSize: options.fontSize,
      cellPadding: { top: 2.2, right: padX, bottom: 2.2, left: padX },
      overflow: "linebreak",
      valign: "middle",
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: options.brand.primaryRgb,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: options.fontSize,
      valign: "middle",
    },
    ...(options.striped === false
      ? {}
      : { alternateRowStyles: { fillColor: options.brand.softRgb } }),
    columnStyles,
    showHead: "everyPage",
    didParseCell: (data) => {
      if (data.section !== "head") return;
      const align = columnStyles[data.column.index]?.halign;
      if (align) data.cell.styles.halign = align;
    },
  });
  return lastPdfTableY(doc);
}

function tablePdfBody(headers: string[], rows: TablePdfRowCell[][], emptyMessage?: string) {
  if (rows.length > 0) {
    return rows.map((row) => row.map((cell) => normalizePdfTableCell(cell)));
  }
  return [
    [
      {
        content: pdfSafe(emptyMessage ?? "No records for this period"),
        colSpan: headers.length,
        styles: {
          halign: "center" as const,
          fontStyle: "italic" as const,
          textColor: [100, 116, 139] as [number, number, number],
        },
      },
    ],
  ];
}

function drawPdfAppendTable(
  doc: jsPDF,
  startY: number,
  margin: number,
  contentWidth: number,
  table: TablePdfAppendTable,
  brand: ReturnType<typeof getActiveBrandPalette>,
) {
  let y = ensurePdfTableSpace(doc, startY, table.title ? 28 : 20, margin);
  if (table.title) y = drawPdfSectionTitle(doc, table.title, y, margin);
  const fontSize = table.headers.length > 4 ? 8 : 8.5;
  return applyAlignedPdfTable(doc, {
    startY: y,
    margin,
    contentWidth,
    headers: table.headers,
    body: tablePdfBody(table.headers, table.rows, table.emptyMessage),
    brand,
    fontSize,
    striped: table.striped,
    columnStyles: table.columnStyles,
  });
}

const PDF_CREDIT_SLATE: [number, number, number] = [100, 116, 139];
const PDF_CREDIT_TEAL: [number, number, number] = [15, 118, 110];

/**
 * Centered footer credit: "Powered by Feezo · www.feezo.app".
 * Draws nothing when this school has the credit turned off.
 * `box` limits the line to one panel (A5 receipts sit side by side).
 */
export function drawPdfFeezoCredit(
  doc: jsPDF,
  y: number,
  box?: { x: number; width: number },
): void {
  if (!sessionPdfCreditEnabled()) return;
  const pageWidth = doc.internal.pageSize.getWidth();
  const originX = box?.x ?? 0;
  const width = box?.width ?? pageWidth;
  const lead = "Powered by ";
  const brand = "Feezo";
  const mid = "  ·  ";
  const site = "www.feezo.app";
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  const leadW = doc.getTextWidth(lead);
  doc.setFont("helvetica", "bold");
  const brandW = doc.getTextWidth(brand);
  doc.setFont("helvetica", "normal");
  const midW = doc.getTextWidth(mid);
  const siteW = doc.getTextWidth(site);
  let x = originX + (width - (leadW + brandW + midW + siteW)) / 2;
  doc.setTextColor(...PDF_CREDIT_SLATE);
  doc.text(lead, x, y);
  x += leadW;
  doc.setFont("helvetica", "bold");
  doc.text(brand, x, y);
  x += brandW;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...PDF_CREDIT_SLATE);
  doc.text(mid, x, y);
  x += midW;
  doc.setTextColor(...PDF_CREDIT_TEAL);
  doc.text(site, x, y);
}

function stampTablePdfPages(
  doc: jsPDF,
  margin: number,
  brand: ReturnType<typeof getActiveBrandPalette>,
  title: string,
  footerLeft?: string,
  opts?: { skipFirstPageBar?: boolean },
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    if (!(opts?.skipFirstPageBar && page === 1)) {
      doc.setFillColor(...brand.primaryRgb);
      doc.rect(0, 0, pageWidth, 3, "F");
    }
    if (page > 1) {
      doc.setFont(pdfFontName(), "bold");
      doc.setFontSize(9);
      doc.setTextColor(...brand.primaryRgb);
      doc.text(pdfSafe(title), margin, 10);
    }
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    const pageLabel = `Page ${page} of ${pageCount}`;
    const pageLabelWidth = doc.getTextWidth(pageLabel);
    if (footerLeft) {
      const leftMax = Math.max(36, pageWidth - margin * 2 - pageLabelWidth - 6);
      const clipped = doc.splitTextToSize(pdfSafe(footerLeft), leftMax)[0];
      doc.text(clipped, margin, pageHeight - 10);
    }
    doc.text(pageLabel, pageWidth - margin, pageHeight - 10, { align: "right" });
    if (sessionPdfCreditEnabled()) drawPdfFeezoCredit(doc, pageHeight - 5.5);
  }
}

type TablePdfOptions = {
  filename: string;
  title: string;
  subtitle?: string;
  meta?: string;
  tableTitle?: string;
  headers: string[];
  rows: TablePdfRowCell[][];
  footer?: string;
  summaryItems?: TablePdfSummaryItem[];
  summaryPlacement?: "before" | "after";
  appendTables?: TablePdfAppendTable[];
  emptyMessage?: string;
  action?: PdfEmitAction;
  landscape?: boolean;
  striped?: boolean;
  columnStyles?: Record<number, TablePdfColumnStyle>;
  footerPlacement?: "after-main" | "end";
  /** Keep report PDFs on Feezo teal when a school brand colour would read as blue. */
  palette?: ReturnType<typeof getActiveBrandPalette>;
  /** School letterhead, logo, seal and signature for official report prints. */
  branding?: ReceiptBranding;
  schoolName?: string;
};

type ActiveReportBranding = {
  schoolName: string;
  branding: ReceiptBranding;
};

let activeReportBranding: ActiveReportBranding | null = null;

/** Keep printed reports in sync with Settings → School Details. */
export function setActiveReportBranding(next: ActiveReportBranding | null) {
  activeReportBranding = next;
}

function resolveTablePdfBranding(options: TablePdfOptions): {
  branding?: ReceiptBranding;
  schoolName: string;
} {
  const branding = options.branding ?? activeReportBranding?.branding;
  const schoolName = (options.schoolName || activeReportBranding?.schoolName || "").trim();
  return { branding, schoolName };
}

type ReportBrandAssets = {
  logo: PdfLogo | null;
  letterhead: PdfLogo | null;
  seal: PdfLogo | null;
  signature: PdfLogo | null;
};

async function loadReportBrandAssets(
  schoolName: string,
  branding?: ReceiptBranding,
): Promise<ReportBrandAssets> {
  const [logo, letterhead, seal, signature] = await Promise.all([
    loadLogoForPdf(branding?.logoUrl),
    loadLetterheadForPdf(branding?.letterheadUrl),
    loadReceiptSealPng(schoolName, branding),
    loadSchoolMarkPng(
      branding?.signatureUrl,
      defaultSignatureSvg(branding?.principalName || "", "#1E293B"),
      480,
      160,
    ),
  ]);
  return { logo, letterhead, seal, signature };
}

function drawReportLetterheadBanner(
  doc: jsPDF,
  pageWidth: number,
  letterhead: PdfLogo,
  landscape: boolean,
): number {
  const aspect = letterhead.width / Math.max(1, letterhead.height);
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxH = landscape ? 46 : 58;
  let drawW = pageWidth;
  let drawH = drawW / Math.max(0.2, aspect);
  if (drawH > maxH) {
    drawH = maxH;
    drawW = Math.min(pageWidth, drawH * aspect);
  }
  const x = (pageWidth - drawW) / 2;
  try {
    doc.addImage(letterhead.dataUrl, "PNG", x, 0, drawW, drawH);
  } catch {
    /* skip unreadable letterhead */
  }
  const bottom = drawH + 2.5;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.28);
  doc.line(0, bottom, pageWidth, bottom);
  return bottom + 5;
}

function drawReportSchoolHeader(
  doc: jsPDF,
  pageWidth: number,
  margin: number,
  schoolName: string,
  branding: ReceiptBranding | undefined,
  logo: PdfLogo | null,
  brand: ReturnType<typeof getActiveBrandPalette>,
): number {
  const displayName = pdfSafe(schoolName || "School");
  const initials = schoolInitials(displayName) || "SC";
  const logoSize = 18;
  const textX = margin + logoSize + 4;
  const textWidth = pageWidth - margin - textX;
  drawLogoPlate(doc, margin, 7, logo, initials, logoSize, logoSize);

  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(displayName.length > 36 ? 11 : 13);
  doc.setTextColor(...brand.primaryRgb);
  const nameLines = doc.splitTextToSize(displayName, textWidth) as string[];
  doc.text(nameLines, textX, 12.5);

  let textY = 12.5 + nameLines.length * 4.6;
  const address = pdfSafe(branding?.address || "").trim();
  const contactLine = [branding?.phone, branding?.email]
    .map((value) => pdfSafe(value || "").trim())
    .filter(Boolean)
    .join("  |  ");
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  if (address) {
    const addressLines = (doc.splitTextToSize(address, textWidth) as string[]).slice(0, 2);
    doc.text(addressLines, textX, textY);
    textY += addressLines.length * 3.4;
  }
  if (contactLine) {
    doc.text(contactLine, textX, textY);
    textY += 3.6;
  }

  const bottom = Math.max(7 + logoSize, textY) + 3;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.28);
  doc.line(margin, bottom, pageWidth - margin, bottom);
  return bottom + 6;
}

function drawReportSealBlock(
  doc: jsPDF,
  startY: number,
  margin: number,
  schoolName: string,
  branding: ReceiptBranding | undefined,
  assets: ReportBrandAssets,
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const sealSize = 26;
  const signW = 42;
  const signH = 14;
  const needed = sealSize + 12;
  let y = startY + 4;
  if (y + needed > pageHeight - 18) {
    doc.addPage();
    y = margin + 10;
  }

  if (assets.seal) {
    try {
      doc.addImage(assets.seal.dataUrl, "PNG", margin, y, sealSize, sealSize);
    } catch {
      /* skip unreadable seal */
    }
  }
  if (assets.signature) {
    try {
      doc.addImage(
        assets.signature.dataUrl,
        "PNG",
        pageWidth - margin - signW,
        y + (sealSize - signH) / 2,
        signW,
        signH,
      );
    } catch {
      /* skip unreadable signature */
    }
  }

  const labelY = y + sealSize + 4.2;
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const signatory = branding?.principalName?.trim();
  doc.text(
    signatory ? pdfSafe(signatory) : "Authorized Signatory",
    pageWidth - margin - signW / 2,
    labelY,
    { align: "center" },
  );
  if (schoolName) {
    doc.setFontSize(7.5);
    doc.text(pdfSafe(schoolName), margin, labelY);
  }
  return labelY + 4;
}

const FEEZO_REPORT_PALETTE = lookFromInput({
  primary: DEFAULT_BRAND_PRIMARY,
  secondary: DEFAULT_BRAND_SECONDARY,
});

/** Name, class, and division stay on every band of a wide sheet. */
function leadingStickyCount(headers: string[]): number {
  let count = 0;
  for (const header of headers) {
    const label = header.trim().toLowerCase();
    const sticky =
      label === "name" ||
      label.startsWith("name ") ||
      label === "class" ||
      label.startsWith("class ") ||
      label === "division" ||
      label === "div";
    if (!sticky) break;
    count += 1;
    if (count >= 3) break;
  }
  return count;
}

function stickyColumnWidth(label: string): number {
  const text = label.trim().toLowerCase();
  if (text.startsWith("name")) return 40;
  if (text.startsWith("class")) return 22;
  return 16;
}

/**
 * A full fee schedule has more columns than a landscape page can show.
 * Split value columns into bands that stay at least 20mm wide, and repeat
 * the student columns on each band.
 */
function tableColumnBands(headers: string[], contentWidth: number): number[][] {
  const all = headers.map((_, index) => index);
  const stickyCount = leadingStickyCount(headers);
  const valueCount = headers.length - stickyCount;
  if (valueCount <= 0) return [all];
  let stickyWidth = 0;
  for (let index = 0; index < stickyCount; index += 1) {
    stickyWidth += stickyColumnWidth(headers[index] ?? "");
  }
  const perBand = Math.max(1, Math.floor((contentWidth - stickyWidth) / 20));
  if (valueCount <= perBand) return [all];
  const sticky = Array.from({ length: stickyCount }, (_, index) => index);
  const bands: number[][] = [];
  for (let start = stickyCount; start < headers.length; start += perBand) {
    const values: number[] = [];
    const end = Math.min(headers.length, start + perBand);
    for (let index = start; index < end; index += 1) values.push(index);
    bands.push([...sticky, ...values]);
  }
  return bands;
}

function bandColumnStyles(
  headers: string[],
  contentWidth: number,
): Record<number, TablePdfColumnStyle> {
  const styles: Record<number, TablePdfColumnStyle> = {};
  const stickyWidths = headers.map((header) => {
    const label = header.trim().toLowerCase();
    if (
      label.startsWith("name") ||
      label.startsWith("class") ||
      label.startsWith("division") ||
      label === "div"
    ) {
      return stickyColumnWidth(header);
    }
    return 0;
  });
  const stickyTotal = stickyWidths.reduce((sum, width) => sum + width, 0);
  const valueCount = stickyWidths.filter((width) => width === 0).length;
  const valueWidth = valueCount > 0 ? (contentWidth - stickyTotal) / valueCount : contentWidth;
  headers.forEach((_, index) => {
    if ((stickyWidths[index] ?? 0) > 0) {
      styles[index] = { cellWidth: stickyWidths[index], halign: "left" };
    } else {
      styles[index] = { cellWidth: valueWidth, halign: "right" };
    }
  });
  return styles;
}

export async function downloadTablePdf({
  filename,
  title,
  subtitle,
  meta,
  tableTitle,
  headers,
  rows,
  footer,
  summaryItems,
  summaryPlacement = "after",
  appendTables,
  emptyMessage,
  action = "download",
  landscape,
  striped,
  columnStyles,
  footerPlacement = "end",
  palette,
  branding: brandingOption,
  schoolName: schoolNameOption,
}: TablePdfOptions) {
  await refreshSessionPdfCredit();
  const { branding, schoolName } = resolveTablePdfBranding({
    filename,
    title,
    headers,
    rows,
    branding: brandingOption,
    schoolName: schoolNameOption,
  });
  const branded = Boolean(branding || schoolName);
  const brandAssets = branded
    ? await loadReportBrandAssets(schoolName || "School", branding)
    : null;
  const brand = palette ?? getActiveBrandPalette();
  const colCount = headers.length;
  const useLandscape = landscape ?? colCount > 5;
  const doc = new jsPDF({
    orientation: useLandscape ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  const fontSize = colCount > 7 ? 7.5 : 8.5;

  let cursorY = 16;
  if (brandAssets) {
    cursorY = brandAssets.letterhead
      ? drawReportLetterheadBanner(doc, pageWidth, brandAssets.letterhead, useLandscape)
      : drawReportSchoolHeader(
          doc,
          pageWidth,
          margin,
          schoolName || "School",
          branding,
          brandAssets.logo,
          brand,
        );
    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(16);
    doc.setTextColor(...brand.primaryRgb);
    doc.text(pdfSafe(title), margin, cursorY);
    if (meta) {
      doc.setFont(pdfFontName(), "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafe(meta), pageWidth - margin, cursorY, { align: "right" });
    }
    if (subtitle) {
      cursorY += 7;
      doc.setFont(pdfFontName(), "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      const subtitleLines = doc.splitTextToSize(pdfSafe(subtitle), contentWidth);
      doc.text(subtitleLines, margin, cursorY);
      cursorY += subtitleLines.length * 4.5;
    } else {
      cursorY += 3;
    }
  } else {
    doc.setFillColor(...brand.primaryRgb);
    doc.rect(0, 0, pageWidth, 3, "F");
    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(16);
    doc.setTextColor(...brand.primaryRgb);
    doc.text(pdfSafe(title), margin, 16);
    if (meta) {
      doc.setFont(pdfFontName(), "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafe(meta), pageWidth - margin, 16, { align: "right" });
    }

    cursorY = 16;
    if (subtitle) {
      cursorY = 23;
      doc.setFont(pdfFontName(), "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      const subtitleLines = doc.splitTextToSize(pdfSafe(subtitle), contentWidth);
      doc.text(subtitleLines, margin, cursorY);
      cursorY += subtitleLines.length * 4.5;
    }
    cursorY += 3;
  }
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(margin, cursorY, pageWidth - margin, cursorY);
  cursorY += 6;

  const drawFooterNote = (startY: number) => {
    if (!footer) return startY;
    const y = ensurePdfTableSpace(doc, startY, 12, margin);
    doc.setFont(pdfFontName(), "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const lines = doc.splitTextToSize(pdfSafe(footer), contentWidth);
    doc.text(lines, margin, y + 2);
    return y + lines.length * 4 + 4;
  };

  if (summaryItems?.length && summaryPlacement === "before") {
    cursorY = drawPdfSummaryStrip(doc, cursorY, margin, contentWidth, summaryItems, brand) + 7;
  }
  if (tableTitle) {
    cursorY = ensurePdfTableSpace(doc, cursorY, 16, margin);
    cursorY = drawPdfSectionTitle(doc, tableTitle, cursorY, margin);
  }

  const bands = tableColumnBands(headers, contentWidth);
  const drawBand = (indexes: number[], startY: number) => {
    const bandHeaders = indexes.map((index) => headers[index] ?? "");
    const bandRows = rows.map((row) => indexes.map((index) => row[index] ?? ""));
    let y = startY;
    if (bands.length > 1) {
      const stickyCount = leadingStickyCount(headers);
      const labels = indexes.slice(stickyCount).map((index) => headers[index] ?? "");
      const caption =
        labels.length <= 1 ? (labels[0] ?? "") : `${labels[0]} – ${labels[labels.length - 1]}`;
      y = ensurePdfTableSpace(doc, y, 10, margin);
      doc.setFont(pdfFontName(), "bold");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(pdfSafe(caption), margin, y);
      y += 3.5;
    }
    return (
      applyAlignedPdfTable(doc, {
        startY: y,
        margin,
        contentWidth,
        headers: bandHeaders,
        body: tablePdfBody(bandHeaders, bandRows, emptyMessage),
        brand,
        fontSize: bandHeaders.length > 8 ? 7.5 : fontSize,
        striped,
        columnStyles: bands.length > 1 ? bandColumnStyles(bandHeaders, contentWidth) : columnStyles,
        cellPadX: bands.length > 1 ? 1.5 : undefined,
      }) + 6
    );
  };

  bands.forEach((indexes, bandIndex) => {
    if (bandIndex > 0) {
      doc.addPage();
      cursorY = 16;
    }
    cursorY = drawBand(indexes, cursorY);
  });

  if (summaryItems?.length && summaryPlacement !== "before") {
    cursorY = drawPdfSummaryStrip(doc, cursorY, margin, contentWidth, summaryItems, brand) + 6;
  }
  if (footer && footerPlacement === "after-main") {
    cursorY = drawFooterNote(cursorY);
  }
  for (const table of appendTables ?? []) {
    cursorY = drawPdfAppendTable(doc, cursorY, margin, contentWidth, table, brand) + 6;
  }
  if (footer && footerPlacement !== "after-main") {
    cursorY = drawFooterNote(cursorY);
  }
  if (brandAssets) {
    drawReportSealBlock(doc, cursorY, margin, schoolName, branding, brandAssets);
  }
  stampTablePdfPages(doc, margin, brand, title, subtitle, {
    skipFirstPageBar: Boolean(brandAssets),
  });
  await emitPdf(doc, filename, action);
}

export function printTablePdf(options: Omit<TablePdfOptions, "action">) {
  return downloadTablePdf({ ...options, action: "print" });
}

export { FEEZO_REPORT_PALETTE };

function formatReceiptIssuedAt(raw: string | undefined, fallback: string): string {
  const v = (raw ?? "").trim();
  if (!v || v === "-" || v === "—" || isBlankDate(v)) return fallback;
  if (/^today\b/i.test(v)) return fallback;
  if (/^yesterday\b/i.test(v)) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return formatInAppZone(d, { dateStyle: "medium", timeStyle: "short" });
  }
  const dt =
    parseAppInstant(v) ?? (v.match(/^\d{4}-\d{2}-\d{2}$/) ? new Date(`${v}T12:00:00+05:30`) : null);
  if (dt && !Number.isNaN(dt.getTime()) && dt.getFullYear() > 1970) {
    return formatInAppZone(dt, { dateStyle: "medium", timeStyle: "short" });
  }
  return pdfSafe(v);
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image load failed"));
    img.src = src;
  });
}

function canvasPng(img: HTMLImageElement, maxDim = 960) {
  const canvas = document.createElement("canvas");
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) throw new Error("empty image");
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(img, 0, 0, width, height);
  return { dataUrl: canvas.toDataURL("image/png"), width, height };
}

/** Flatten transparent seal/signature PNGs onto white so jsPDF soft-masks don't draw grey boxes. */
async function flattenPdfLogoOnWhite(logo: PdfLogo | null): Promise<PdfLogo | null> {
  if (!logo) return null;
  try {
    const img = await loadHtmlImage(logo.dataUrl);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, logo.width);
    canvas.height = Math.max(1, logo.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return logo;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return logo;
  }
}

async function fetchLogoAsPng(src: string, maxDim = 960) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const headers: Record<string, string> = {};
    const token = getApiToken();
    const base = apiBaseUrl();
    const crossOrigin =
      typeof window !== "undefined" &&
      (() => {
        try {
          return new URL(src, window.location.href).origin !== window.location.origin;
        } catch {
          return false;
        }
      })();
    if (token && !crossOrigin && (src.startsWith("/") || src.startsWith(base))) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(src, {
      signal: controller.signal,
      credentials: "omit",
      headers,
    });
    if (!res.ok) throw new Error(`logo ${res.status}`);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      return canvasPng(await loadHtmlImage(objectUrl), maxDim);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } finally {
    window.clearTimeout(timer);
  }
}

async function loadMediaForPdf(url?: string, maxDim = 960) {
  const original = url?.trim();
  if (!original) return null;
  const resolved = resolveMediaUrl(original);
  if (!resolved) return null;

  const candidates: string[] = [];
  if (original.startsWith("data:")) candidates.push(original);
  else {
    if (original.startsWith("/")) candidates.push(original);
    else if (original.startsWith("uploads/")) candidates.push(`/${original}`);
    if (resolved && !candidates.includes(resolved)) candidates.push(resolved);
  }

  for (const src of candidates) {
    try {
      if (src.startsWith("data:")) return canvasPng(await loadHtmlImage(src), maxDim);
      return await fetchLogoAsPng(src, maxDim);
    } catch {
      // try the next candidate
    }
  }

  if (resolved.startsWith("http://") || resolved.startsWith("https://")) {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      const loaded = await new Promise<HTMLImageElement>((resolve, reject) => {
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("cors image failed"));
        img.src = resolved;
      });
      return canvasPng(loaded, maxDim);
    } catch {
      return null;
    }
  }
  return null;
}

async function loadLogoForPdf(url?: string) {
  return loadMediaForPdf(url, 960);
}

async function loadLetterheadForPdf(url?: string) {
  return loadMediaForPdf(url, 1400);
}

function receiptLineDescription(line: { description: string; feePeriod?: string }): string {
  const label = pdfSafe(line.description || "Fee Payment");
  const period = pdfSafe(line.feePeriod ?? "").trim();
  if (!period || label.toLowerCase().includes(period.toLowerCase())) {
    return label;
  }
  return `${label} (${period})`;
}

function receiptLineItems(payment: Payment): { description: string; amount: number }[] {
  const lines = resolvePaymentFeeLines(payment);
  if (lines.length) {
    return lines.map((line) => ({
      description: receiptLineDescription(line),
      amount: line.amount,
    }));
  }

  return [
    {
      description: pdfSafe(payment.cat || "Fee Payment"),
      amount: payment.amount,
    },
  ];
}

/** Brand palette for printable finance docs (school primary / secondary). */
function receiptInk() {
  const brand = getActiveBrandPalette();
  return {
    teal: brand.primaryRgb,
    tealDeep: brand.secondaryRgb,
    headerTint: brand.softRgb,
    zebra: [248, 250, 252] as [number, number, number],
    ink: [15, 23, 42] as [number, number, number],
    muted: [100, 116, 139] as [number, number, number],
    line: [226, 232, 240] as [number, number, number],
    white: [255, 255, 255] as [number, number, number],
  };
}

export type ReceiptBranding = {
  logoUrl?: string;
  letterheadUrl?: string;
  sealUrl?: string;
  signatureUrl?: string;
  principalName?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  affiliationNo?: string;
  registrationNo?: string;
  studentContact?: string;
  studentPlace?: string;
  studentId?: string;
};

export function receiptBrandingFromSchool(
  school: Pick<
    SchoolDetails,
    | "logoUrl"
    | "letterheadUrl"
    | "sealUrl"
    | "signatureUrl"
    | "principalName"
    | "address"
    | "phone"
    | "email"
    | "website"
    | "affiliationNo"
    | "registrationNo"
  >,
  student?: Pick<Student, "id" | "phone" | "address">,
): ReceiptBranding {
  return {
    logoUrl: school.logoUrl,
    letterheadUrl: school.letterheadUrl,
    sealUrl: school.sealUrl,
    signatureUrl: school.signatureUrl,
    principalName: school.principalName,
    address: school.address,
    phone: school.phone,
    email: school.email,
    website: school.website,
    affiliationNo: school.affiliationNo,
    registrationNo: school.registrationNo,
    studentContact: student?.phone,
    studentPlace: student?.address,
    studentId: student?.id,
  };
}

export function findReceiptStudent(students: Student[], payment: Payment): Student | undefined {
  if (payment.payerType === "external") return undefined;
  const name = payment.name.trim().toLowerCase();
  const named = students.filter((s) => s.name.trim().toLowerCase() === name);
  if (!named.length) return undefined;
  if (payment.className) {
    const matched = named.find((s) => s.cls === payment.className);
    if (matched) return matched;
  }
  return named[0];
}

async function createReceiptPdf(
  payment: Payment,
  schoolName: string,
  academicYear: string,
  branding?: ReceiptBranding,
): Promise<{ doc: jsPDF; filename: string }> {
  const [logo, letterhead] = await Promise.all([
    loadLogoForPdf(branding?.logoUrl),
    loadLetterheadForPdf(branding?.letterheadUrl),
  ]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const generatedAt = formatNow();
  const issuedAt = formatReceiptIssuedAt(payment.time, generatedAt);
  const amountFormatted = formatMoneyPdf(payment.amount);
  const displayName = pdfSafe(schoolName || "School");

  doc.setFillColor(...receiptInk().white);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  const headerBottom = letterhead
    ? drawUploadedLetterheadBanner(doc, pageWidth, letterhead, margin)
    : drawReceiptLetterheadHeader(doc, pageWidth, displayName, branding, logo);

  const barW = Math.min(contentWidth, 92);
  const barH = 10;
  const barX = (pageWidth - barW) / 2;
  const barY = headerBottom + 2;
  doc.setFillColor(...receiptInk().teal);
  doc.roundedRect(barX, barY, barW, barH, 2.4, 2.4, "F");
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(12);
  doc.setTextColor(...receiptInk().white);
  doc.text("Payment Receipt", pageWidth / 2, barY + 6.7, { align: "center" });

  let metaTop = barY + 18;
  if (academicYear) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...receiptInk().muted);
    doc.text(pdfSafe(academicYear), pageWidth / 2, barY + 14.2, { align: "center" });
    metaTop = barY + 20;
  }
  const labelWidth = 34;
  const valueX = margin + labelWidth;
  const leftMax = contentWidth * 0.52 - labelWidth;
  const metaRows = receiptPayerMetaRows(payment, branding);

  let metaY = metaTop;
  for (const [label, value] of metaRows) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...receiptInk().muted);
    doc.text(label, margin, metaY);
    doc.setTextColor(...receiptInk().ink);
    doc.text(":", margin + labelWidth - 4, metaY);
    doc.setFont(pdfFontName(), "bold");
    const valueLines = doc.splitTextToSize(value, leftMax) as string[];
    doc.text(valueLines, valueX, metaY);
    metaY += Math.max(6.2, valueLines.length * 4.6 + 1.6);
  }

  const rightX = pageWidth - margin;
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(16);
  doc.setTextColor(...receiptInk().ink);
  doc.text(pdfSafe(payment.id), rightX, metaTop, { align: "right" });
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().muted);
  doc.text(`Issued ${issuedAt}`, rightX, metaTop + 6.2, { align: "right" });
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...receiptInk().ink);
  doc.text(`Payment Mode: ${pdfSafe(payment.mode || "—")}`, rightX, metaTop + 12.6, {
    align: "right",
  });

  const tableStart = Math.max(metaY, metaTop + 18) + 4;
  const items = receiptLineItems(payment);
  const body: (string | number)[][] = items.map((item, index) => [
    String(index + 1),
    item.description,
    formatAmount(item.amount),
  ]);

  autoTable(doc, {
    startY: tableStart,
    margin: { left: margin, right: margin },
    tableWidth: contentWidth,
    head: [["Sl.No", "Description", "Amount"]],
    body,
    theme: "grid",
    styles: {
      fontSize: 10,
      cellPadding: { top: 3.6, right: 5, bottom: 3.6, left: 5 },
      lineColor: receiptInk().line,
      lineWidth: 0.18,
      textColor: receiptInk().ink,
      valign: "middle",
      minCellHeight: 8,
    },
    headStyles: {
      fillColor: receiptInk().teal,
      textColor: receiptInk().white,
      fontStyle: "bold",
      fontSize: 9.5,
      halign: "left",
      cellPadding: { top: 4.2, right: 5, bottom: 4.2, left: 5 },
    },
    alternateRowStyles: { fillColor: receiptInk().zebra },
    columnStyles: {
      0: { cellWidth: 22, halign: "center" },
      1: { cellWidth: contentWidth - 22 - 38 },
      2: { cellWidth: 38, halign: "right", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section === "head" && data.column.index === 2) {
        data.cell.styles.halign = "right";
      }
    },
  });

  const tableEnd = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const words = amountInWords(payment.amount);
  const boxW = 78;
  const boxH = 11;
  const boxX = pageWidth - margin - boxW;
  const boxY = tableEnd + 7;
  const wordsMax = contentWidth - boxW - 8;

  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().muted);
  const wordLines = doc.splitTextToSize(`Amount In Words: ${words}`, wordsMax) as string[];
  doc.text(wordLines, margin, boxY + 4.5);

  doc.setFillColor(...receiptInk().teal);
  doc.roundedRect(boxX, boxY, boxW, boxH, 1.4, 1.4, "F");
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().white);
  doc.text("Amount Received", boxX + 4, boxY + 7);
  doc.setFontSize(11);
  doc.text(amountFormatted, boxX + boxW - 4, boxY + 7.2, { align: "right" });

  const afterY = Math.max(boxY + boxH, boxY + wordLines.length * 4.2) + 10;

  await drawSealFooter(
    doc,
    pageWidth,
    pageHeight,
    margin,
    afterY,
    generatedAt,
    displayName,
    `For billing queries, contact the ${displayName} accounts office.`,
    afterY > pageHeight - margin - 70,
    branding,
  );

  return { doc, filename: receiptFilename(payment, schoolName, academicYear, branding) };
}

function receiptNarrationNote(payment: Payment): string {
  return pdfSafe(payment.narration || "")
    .replace(/Fee breakdown:.*$/i, "")
    .replace(
      new RegExp(String.raw`(?:^|\s*[·|]\s*)(?:Bank|Cash)\s+${CURRENCY_TOKEN_SRC}\s*[\d,]+`, "gi"),
      "",
    )
    .replace(/^[·|\s]+|[·|\s]+$/g, "")
    .trim();
}

function receiptPayerMetaRows(payment: Payment, branding?: ReceiptBranding): [string, string][] {
  const isExternal = payment.payerType === "external";
  const address =
    pdfSafe(payment.payerAddress || "") || pdfSafe(branding?.studentPlace || "") || "—";
  const contact =
    pdfSafe(payment.payerPhone || "") || pdfSafe(branding?.studentContact || "") || "—";
  const notes = receiptNarrationNote(payment);

  const rows: [string, string][] = isExternal
    ? [
        ["Payer Name", pdfSafe(payment.name)],
        ["Address", address],
        ["Contact Number", contact],
      ]
    : [
        ["Student Name", pdfSafe(payment.name)],
        ["Class & Div", pdfSafe(payment.className || "—")],
        ["Address", address],
        ["Contact Number", contact],
      ];

  if (notes) {
    rows.push(["Notes", notes]);
  }
  if (isExternal) {
    rows.push(["Payer Type", "External"]);
  }
  return rows;
}

function receiptFilename(
  payment: Payment,
  schoolName: string,
  academicYear: string,
  branding?: ReceiptBranding,
): string {
  return formatDownloadFilename("receipt", "pdf", {
    id: payment.id,
    studentId: branding?.studentId,
    name: payment.name,
    school: schoolName,
    year: slugYear(academicYear),
    date: todayStamp(),
  });
}

type A5ReceiptAssets = {
  logo: PdfLogo | null;
  letterhead: PdfLogo | null;
  seal: PdfLogo | null;
  signature: PdfLogo | null;
};

type A5ReceiptContext = {
  payment: Payment;
  schoolName: string;
  academicYear: string;
  branding?: ReceiptBranding;
  assets: A5ReceiptAssets;
  generatedAt: string;
  issuedAt: string;
};

/** A4 landscape split into two A5 portrait halves (148.5 × 210 mm each). */
const A5_PANEL_WIDTH = 297 / 2;

/**
 * Draw one A5 receipt inside a vertical half of an A4 landscape page.
 * Returns where the body ends and the pinned footer starts so callers can detect overflow.
 */
function drawA5ReceiptPanel(
  doc: jsPDF,
  frameX: number,
  copyLabel: string | null,
  ctx: A5ReceiptContext,
): { contentBottom: number; footerTop: number } {
  const ink = receiptInk();
  const { payment, branding, assets } = ctx;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const frameW = A5_PANEL_WIDTH;
  const m = 9;
  const left = frameX + m;
  const right = frameX + frameW - m;
  const contentW = frameW - m * 2;
  const centerX = frameX + frameW / 2;
  const displayName = pdfSafe(ctx.schoolName || "School");

  let y = 8;
  if (assets.letterhead) {
    const aspect = assets.letterhead.width / Math.max(1, assets.letterhead.height);
    let drawW = contentW;
    let drawH = drawW / aspect;
    if (drawH > 30) {
      drawH = 30;
      drawW = drawH * aspect;
    }
    doc.addImage(assets.letterhead.dataUrl, "PNG", centerX - drawW / 2, y, drawW, drawH);
    y += drawH + 3;
  } else {
    const bounds = pickLogoBounds(assets.logo);
    const logoW = Math.min(bounds.maxW * 0.62, contentW * 0.7);
    const logoH = bounds.maxH * 0.62;
    drawLogoPlate(
      doc,
      centerX - logoW / 2,
      y,
      assets.logo,
      schoolInitials(displayName) || "SC",
      logoW,
      logoH,
    );
    y += logoH + 4.6;

    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(displayName.length > 34 ? 10.5 : 13);
    doc.setTextColor(...ink.tealDeep);
    const nameLines = (doc.splitTextToSize(displayName, contentW * 0.95) as string[]).slice(0, 2);
    doc.text(nameLines, centerX, y, { align: "center" });
    y += nameLines.length * 4.8 + 0.4;

    const address = pdfSafe(branding?.address || "").toUpperCase();
    if (address) {
      doc.setFont(pdfFontName(), "normal");
      doc.setFontSize(6.4);
      doc.setTextColor(...ink.muted);
      const addressLines = (doc.splitTextToSize(address, contentW * 0.92) as string[]).slice(0, 2);
      doc.text(addressLines, centerX, y, { align: "center" });
      y += addressLines.length * 2.8 + 0.8;
    }

    const contactLine = [branding?.phone, branding?.email]
      .map((v) => pdfSafe(v || "").trim())
      .filter(Boolean)
      .join("  |  ");
    if (contactLine) {
      doc.setFont(pdfFontName(), "normal");
      doc.setFontSize(6.6);
      doc.setTextColor(...ink.tealDeep);
      doc.text(contactLine, centerX, y, { align: "center" });
      y += 3.6;
    }
    y += 1;
  }

  doc.setDrawColor(...ink.line);
  doc.setLineWidth(0.22);
  doc.line(left, y, right, y);
  y += 3.6;

  const barW = 58;
  const barH = 7.5;
  doc.setFillColor(...ink.teal);
  doc.roundedRect(centerX - barW / 2, y, barW, barH, 1.8, 1.8, "F");
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...ink.white);
  doc.text("Payment Receipt", centerX, y + 5.1, { align: "center" });

  if (copyLabel) {
    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(5.8);
    const pillW = doc.getTextWidth(copyLabel) + 5;
    const pillH = 5;
    const pillY = y + (barH - pillH) / 2;
    doc.setDrawColor(...ink.teal);
    doc.setLineWidth(0.3);
    doc.setFillColor(...ink.white);
    doc.roundedRect(right - pillW, pillY, pillW, pillH, 2.5, 2.5, "FD");
    doc.setTextColor(...ink.teal);
    doc.text(copyLabel, right - pillW / 2, pillY + 3.45, { align: "center" });
  }
  y += barH;

  if (ctx.academicYear) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(6.3);
    doc.setTextColor(...ink.muted);
    doc.text(pdfSafe(ctx.academicYear), centerX, y + 3.6, { align: "center" });
    y += 5;
  } else {
    y += 2;
  }

  const metaTop = y + 4;
  const labelW = 26;
  const leftValueMax = contentW * 0.58 - labelW;
  const metaRows = receiptPayerMetaRows(payment, branding);

  let metaY = metaTop;
  for (const [label, value] of metaRows) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(7);
    doc.setTextColor(...ink.muted);
    doc.text(label, left, metaY);
    doc.setTextColor(...ink.ink);
    doc.text(":", left + labelW - 2.5, metaY);
    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(7.6);
    const valueLines = (doc.splitTextToSize(value, leftValueMax) as string[]).slice(0, 2);
    doc.text(valueLines, left + labelW, metaY);
    metaY += Math.max(4.6, valueLines.length * 3.3 + 1.3);
  }

  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(...ink.ink);
  doc.text(pdfSafe(payment.id), right, metaTop, { align: "right" });
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(6.4);
  doc.setTextColor(...ink.muted);
  doc.text(`Issued ${ctx.issuedAt}`, right, metaTop + 4.6, { align: "right" });
  doc.setFontSize(7);
  doc.setTextColor(...ink.ink);
  doc.text(`Payment Mode: ${pdfSafe(payment.mode || "—")}`, right, metaTop + 9.2, {
    align: "right",
  });

  const items = receiptLineItems(payment);
  const amountColW = 28;
  const slColW = 13;
  autoTable(doc, {
    startY: Math.max(metaY, metaTop + 12) + 1.5,
    margin: { left, right: pageWidth - right },
    tableWidth: contentW,
    head: [["Sl.No", "Description", "Amount"]],
    body: items.map((item, index) => [
      String(index + 1),
      item.description,
      formatAmount(item.amount),
    ]),
    theme: "grid",
    styles: {
      fontSize: 7.8,
      cellPadding: { top: 2.2, right: 3, bottom: 2.2, left: 3 },
      lineColor: ink.line,
      lineWidth: 0.16,
      textColor: ink.ink,
      valign: "middle",
      minCellHeight: 6,
    },
    headStyles: {
      fillColor: ink.teal,
      textColor: ink.white,
      fontStyle: "bold",
      fontSize: 7.4,
      halign: "left",
      cellPadding: { top: 2.6, right: 3, bottom: 2.6, left: 3 },
    },
    alternateRowStyles: { fillColor: ink.zebra },
    columnStyles: {
      0: { cellWidth: slColW, halign: "center" },
      1: { cellWidth: contentW - slColW - amountColW },
      2: { cellWidth: amountColW, halign: "right", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section === "head" && data.column.index === 2) {
        data.cell.styles.halign = "right";
      }
    },
  });

  const tableEnd = lastPdfTableY(doc);
  const boxW = 54;
  const boxH = 8.5;
  const boxX = right - boxW;
  const boxY = tableEnd + 4.5;

  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(6.4);
  doc.setTextColor(...ink.muted);
  const wordLines = (
    doc.splitTextToSize(
      `Amount In Words: ${amountInWords(payment.amount)}`,
      contentW - boxW - 5,
    ) as string[]
  ).slice(0, 3);
  doc.text(wordLines, left, boxY + 3.4);

  doc.setFillColor(...ink.teal);
  doc.roundedRect(boxX, boxY, boxW, boxH, 1.2, 1.2, "F");
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(...ink.white);
  doc.text("Amount Received", boxX + 3, boxY + 5.5);
  doc.setFontSize(9);
  doc.text(formatMoneyPdf(payment.amount), boxX + boxW - 3, boxY + 5.7, { align: "right" });

  const contentBottom = Math.max(boxY + boxH, boxY + wordLines.length * 2.9) + 2;

  const stripH = 2;
  const creditGap = sessionPdfCreditEnabled() ? 3.2 : 0;
  const sealSize = 22;
  const signW = 36;
  const signH = 12;
  const lowestSealY = pageHeight - stripH - 4 - 4.2 - 3.2 - sealSize - creditGap;
  const sealY = Math.min(lowestSealY, contentBottom + 10);
  const labelY = sealY + sealSize + 3.2;
  const genY = labelY + 4.2;

  if (assets.seal) {
    try {
      doc.addImage(assets.seal.dataUrl, "PNG", left, sealY, sealSize, sealSize);
    } catch {
      /* skip unreadable seal */
    }
  }
  if (assets.signature) {
    try {
      doc.addImage(
        assets.signature.dataUrl,
        "PNG",
        right - signW,
        sealY + (sealSize - signH) / 2,
        signW,
        signH,
      );
    } catch {
      /* skip unreadable signature */
    }
  }

  doc.setFont(pdfFontName(), "normal");
  doc.setTextColor(...ink.muted);
  doc.setFontSize(6.6);
  const signatory = branding?.principalName?.trim();
  doc.text(signatory ? pdfSafe(signatory) : "Authorized Signatory", right - signW / 2, labelY, {
    align: "center",
  });

  doc.setFontSize(5.6);
  doc.text(`Generated ${ctx.generatedAt}`, left, genY);
  doc.text("Computer-generated receipt", right, genY, { align: "right" });
  if (creditGap > 0) {
    drawPdfFeezoCredit(doc, pageHeight - stripH - 2.2, { x: frameX, width: frameW });
  }

  doc.setFillColor(...ink.teal);
  doc.rect(frameX, pageHeight - stripH, frameW, stripH, "F");

  return { contentBottom, footerTop: lowestSealY - 2 };
}

function drawA5CutGuide(doc: jsPDF) {
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(...receiptInk().muted);
  doc.setLineWidth(0.2);
  doc.setLineDashPattern([1.6, 1.4], 0);
  doc.line(A5_PANEL_WIDTH, 5, A5_PANEL_WIDTH, pageHeight - 5);
  doc.setLineDashPattern([], 0);
}

/**
 * A4 landscape sheet holding A5 receipts: two copies side by side, or a single copy on
 * the right half. Returns null when the receipt has too many lines to fit an A5 panel.
 */
async function createA5ReceiptPdf(
  payment: Payment,
  schoolName: string,
  academicYear: string,
  layout: Exclude<ReceiptPrintLayout, "a4-portrait">,
  branding?: ReceiptBranding,
): Promise<jsPDF | null> {
  const displayName = pdfSafe(schoolName || "School");
  const [logo, letterhead, seal, signature] = await Promise.all([
    loadLogoForPdf(branding?.logoUrl),
    loadLetterheadForPdf(branding?.letterheadUrl),
    loadReceiptSealPng(displayName, branding),
    loadSchoolMarkPng(
      branding?.signatureUrl,
      defaultSignatureSvg(branding?.principalName || "", "#1E293B"),
      480,
      160,
    ),
  ]);
  const generatedAt = formatNow();
  const ctx: A5ReceiptContext = {
    payment,
    schoolName,
    academicYear,
    branding,
    assets: { logo, letterhead, seal, signature },
    generatedAt,
    issuedAt: formatReceiptIssuedAt(payment.time, generatedAt),
  };

  const probe = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const fit = drawA5ReceiptPanel(probe, A5_PANEL_WIDTH, "STUDENT COPY", {
    ...ctx,
    assets: { ...ctx.assets, seal: null, signature: null },
  });
  if (probe.getNumberOfPages() > 1 || fit.contentBottom > fit.footerTop) return null;

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  paintPdfPageBackground(doc, doc.internal.pageSize.getWidth(), doc.internal.pageSize.getHeight());
  if (layout === "a5-duplicate") {
    drawA5ReceiptPanel(doc, 0, "OFFICE COPY", ctx);
    drawA5ReceiptPanel(doc, A5_PANEL_WIDTH, "STUDENT COPY", ctx);
  } else {
    drawA5ReceiptPanel(doc, A5_PANEL_WIDTH, null, ctx);
  }
  drawA5CutGuide(doc);
  return doc;
}

async function createReceiptPdfForLayout(
  payment: Payment,
  schoolName: string,
  academicYear: string,
  branding: ReceiptBranding | undefined,
  layout: ReceiptPrintLayout,
): Promise<{ doc: jsPDF; filename: string }> {
  if (layout !== "a4-portrait") {
    const doc = await createA5ReceiptPdf(payment, schoolName, academicYear, layout, branding);
    if (doc) {
      return { doc, filename: receiptFilename(payment, schoolName, academicYear, branding) };
    }
  }
  return createReceiptPdf(payment, schoolName, academicYear, branding);
}

/** Shareable copy for parents — always a single full-page receipt. */
export async function buildReceiptPdfBlob(
  payment: Payment,
  schoolName: string,
  academicYear: string,
  branding?: ReceiptBranding,
): Promise<{ blob: Blob; filename: string }> {
  await refreshSessionPdfCredit();
  const { doc, filename } = await createReceiptPdf(payment, schoolName, academicYear, branding);
  return { blob: doc.output("blob"), filename };
}

/**
 * Print uses this device's paper layout. Download and preview always emit a
 * full-page A4 receipt so the saved PDF is not a half-blank landscape sheet.
 */
export async function downloadReceiptPdf(
  payment: Payment,
  schoolName: string,
  academicYear: string,
  branding?: ReceiptBranding,
  action: PdfEmitAction = "download",
  layout: ReceiptPrintLayout = action === "print" ? getReceiptPrintLayout() : "a4-portrait",
) {
  await refreshSessionPdfCredit();
  const { doc, filename } = await createReceiptPdfForLayout(
    payment,
    schoolName,
    academicYear,
    branding,
    layout,
  );
  if (action === "print") repeatPdfForPrint(doc, getReceiptPrintCopies());
  await emitPdf(doc, filename, action);
}

export async function printReceiptPdf(
  payment: Payment,
  schoolName: string,
  academicYear: string,
  branding?: ReceiptBranding,
) {
  return downloadReceiptPdf(payment, schoolName, academicYear, branding, "print");
}

export async function showReceiptPdf(
  payment: Payment,
  schoolName: string,
  academicYear: string,
  branding?: ReceiptBranding,
) {
  return downloadReceiptPdf(payment, schoolName, academicYear, branding, "preview");
}

const MONTH_ABBR = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatPayDateNumeric(raw: string | undefined, fallbackIssued: string): string {
  const v = (raw ?? "").trim();
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso && Number(iso[1]) > 1970) {
    return `${iso[3]}/${iso[2]}/${iso[1]}`;
  }
  const issued = formatReceiptIssuedAt(raw, fallbackIssued);
  const named = issued.match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
  if (named) {
    const idx = MONTH_ABBR.findIndex((m) => m.toLowerCase() === named[2].toLowerCase());
    if (idx >= 0) {
      return `${named[1].padStart(2, "0")}/${String(idx + 1).padStart(2, "0")}/${named[3]}`;
    }
  }
  const dmy = issued.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (dmy) return `${dmy[1].padStart(2, "0")}/${dmy[2].padStart(2, "0")}/${dmy[3]}`;
  return issued.split(",")[0]?.trim() || fallbackIssued.split(",")[0]?.trim() || fallbackIssued;
}

function payPeriodFromDescription(desc: string): string {
  const iso = desc.match(/\b(20\d{2})-(\d{2})\b/);
  if (iso) return formatPayrollMonthLabel(`${iso[1]}-${iso[2]}`);
  const named = desc.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d{2})\b/i,
  );
  if (named) {
    const month = named[1].charAt(0).toUpperCase() + named[1].slice(1).toLowerCase();
    return `${month} ${named[2]}`;
  }
  return formatPayrollMonthLabel(currentPayrollMonth());
}

function padSlipRows(
  items: { label: string; amount: number }[],
  minRows = 4,
): (string | number)[][] {
  const rows = items.map((item, index) => [
    String(index + 1),
    item.label,
    formatAmount(item.amount),
  ]);
  if (!rows.length) rows.push(["", "Nil", "0"]);
  while (rows.length < minRows) rows.push(["", "", ""]);
  return rows;
}

type PdfLogo = { dataUrl: string; width: number; height: number };

type LogoSlot = {
  width: number;
  height: number;
  drawW: number;
  drawH: number;
  offsetX: number;
  offsetY: number;
};

function pickLogoBounds(logo: PdfLogo | null): { maxW: number; maxH: number } {
  if (!logo) return { maxW: 24, maxH: 24 };
  const aspect = logo.width / Math.max(1, logo.height);
  if (aspect >= 1.35) return { maxW: 58, maxH: 18 };
  if (aspect <= 0.75) return { maxW: 20, maxH: 28 };
  return { maxW: 26, maxH: 26 };
}

function logoSlotMetrics(logo: PdfLogo | null, maxW: number, maxH: number, pad = 1.8): LogoSlot {
  const innerW = Math.max(1, maxW - pad * 2);
  const innerH = Math.max(1, maxH - pad * 2);
  if (!logo) {
    return { width: maxW, height: maxH, drawW: 0, drawH: 0, offsetX: pad, offsetY: pad };
  }
  const scale = Math.min(innerW / logo.width, innerH / logo.height);
  const drawW = logo.width * scale;
  const drawH = logo.height * scale;
  return {
    width: maxW,
    height: maxH,
    drawW,
    drawH,
    offsetX: pad + (innerW - drawW) / 2,
    offsetY: pad + (innerH - drawH) / 2,
  };
}

function drawLogoPlate(
  doc: jsPDF,
  x: number,
  y: number,
  logo: PdfLogo | null,
  initials: string,
  maxW: number,
  maxH: number,
  opts?: {
    plateFill?: [number, number, number];
    stroke?: boolean;
    fallbackFill?: [number, number, number];
  },
): LogoSlot {
  const slot = logoSlotMetrics(logo, maxW, maxH);
  const plateFill = opts?.plateFill ?? receiptInk().white;
  doc.setFillColor(...plateFill);
  if (opts?.stroke !== false) {
    doc.setDrawColor(...receiptInk().line);
    doc.setLineWidth(0.22);
    doc.roundedRect(x, y, slot.width, slot.height, 2.2, 2.2, "FD");
  } else {
    doc.roundedRect(x, y, slot.width, slot.height, 2.2, 2.2, "F");
  }

  if (logo) {
    doc.addImage(logo.dataUrl, "PNG", x + slot.offsetX, y + slot.offsetY, slot.drawW, slot.drawH);
  } else {
    const inset = 1.6;
    doc.setFillColor(...(opts?.fallbackFill ?? receiptInk().teal));
    doc.roundedRect(
      x + inset,
      y + inset,
      slot.width - inset * 2,
      slot.height - inset * 2,
      1.8,
      1.8,
      "F",
    );
    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(initials.length > 2 ? 9 : 11);
    doc.setTextColor(...receiptInk().white);
    doc.text(initials, x + slot.width / 2, y + slot.height / 2 + 1.2, { align: "center" });
  }
  return slot;
}

function drawUploadedLetterheadBanner(
  doc: jsPDF,
  pageWidth: number,
  letterhead: PdfLogo,
  _margin: number,
): number {
  const aspect = letterhead.width / Math.max(1, letterhead.height);
  const drawW = pageWidth;
  const drawH = drawW / aspect;
  doc.addImage(letterhead.dataUrl, "PNG", 0, 0, drawW, drawH);
  const bottom = drawH + 3.5;
  doc.setDrawColor(...receiptInk().line);
  doc.setLineWidth(0.28);
  doc.line(0, bottom, pageWidth, bottom);
  return bottom + 4.5;
}

function drawDocumentTitleBar(
  doc: jsPDF,
  pageWidth: number,
  contentWidth: number,
  title: string,
  startY: number,
): number {
  const barW = Math.min(contentWidth, Math.max(88, title.length * 4.5 + 30));
  const barH = 10;
  const barX = (pageWidth - barW) / 2;
  doc.setFillColor(...receiptInk().teal);
  doc.roundedRect(barX, startY, barW, barH, 2.4, 2.4, "F");
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(12);
  doc.setTextColor(...receiptInk().white);
  doc.text(title, pageWidth / 2, startY + 6.7, { align: "center" });
  return startY + barH;
}

function drawReceiptLetterheadHeader(
  doc: jsPDF,
  pageWidth: number,
  schoolName: string,
  branding: ReceiptBranding | undefined,
  logo: PdfLogo | null,
  compact = false,
): number {
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const displayName = pdfSafe(schoolName || "School");
  const initials = schoolInitials(displayName) || "SC";
  const bounds = pickLogoBounds(logo);
  const logoScale = compact ? 0.72 : 1;
  const maxW = bounds.maxW * logoScale;
  const maxH = bounds.maxH * logoScale;
  const logoW = Math.min(maxW, contentWidth * 0.78);
  const logoX = (pageWidth - logoW) / 2;
  let cursorY = compact ? 8 : 10;

  drawLogoPlate(doc, logoX, cursorY, logo, initials, logoW, maxH);
  cursorY += maxH + (compact ? 4.5 : 5.5);

  doc.setFont(pdfFontName(), "bold");
  const nameSize = displayName.length > 34 ? 14 : 18;
  doc.setFontSize(compact ? nameSize - 2.5 : nameSize);
  doc.setTextColor(...receiptInk().tealDeep);
  const nameLines = doc.splitTextToSize(displayName, contentWidth * 0.92) as string[];
  doc.text(nameLines, pageWidth / 2, cursorY, { align: "center" });
  cursorY += nameLines.length * (compact ? 5.6 : 6.6) + 2.2;

  const address = pdfSafe(branding?.address || "").toUpperCase();
  if (address) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(8);
    doc.setTextColor(...receiptInk().muted);
    const addressLines = doc.splitTextToSize(address, contentWidth * 0.9) as string[];
    doc.text(addressLines, pageWidth / 2, cursorY, { align: "center" });
    cursorY += addressLines.length * 3.7 + 1.4;
  }

  const contactLine = [branding?.phone, branding?.email]
    .map((v) => pdfSafe(v || "").trim())
    .filter(Boolean)
    .join("  |  ");
  if (contactLine) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...receiptInk().tealDeep);
    doc.text(contactLine, pageWidth / 2, cursorY, { align: "center" });
    cursorY += 5.5;
  }

  cursorY += compact ? 1.5 : 2.5;
  doc.setDrawColor(...receiptInk().line);
  doc.setLineWidth(0.25);
  doc.line(margin, cursorY, pageWidth - margin, cursorY);
  return cursorY + (compact ? 3.5 : 5);
}

function drawOfficialDocHeader(
  doc: jsPDF,
  pageWidth: number,
  schoolName: string,
  branding: ReceiptBranding | undefined,
  logo: PdfLogo | null,
  badge: string,
): number {
  const margin = 16;
  const displayName = pdfSafe(schoolName || "School");
  const initials = schoolInitials(displayName) || "SC";
  const { maxW, maxH } = pickLogoBounds(logo);
  const logoX = margin;
  const textX = margin + maxW + 8;
  const textWidth = pageWidth - margin - textX;

  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(displayName.length > 32 ? 15 : 20);
  const nameLines = doc.splitTextToSize(displayName, textWidth) as string[];
  const address = pdfSafe(branding?.address || "").toUpperCase();
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.2);
  const addressLines = address ? (doc.splitTextToSize(address, textWidth) as string[]) : [];
  const contactLine = [branding?.phone, branding?.email]
    .map((v) => pdfSafe(v || "").trim())
    .filter(Boolean)
    .join("  |  ");

  let textBottom = 11 + 7;
  textBottom += nameLines.length * 7.2;
  if (addressLines.length) textBottom += addressLines.length * 4.2 + 1.2;
  if (contactLine) textBottom += 5;
  const textBlockH = textBottom - 11;
  const logoY = 11 + Math.max(0, (textBlockH - maxH) / 2);
  const headerH = Math.max(logoY + maxH + 12, textBottom + 12);

  doc.setFillColor(...receiptInk().teal);
  doc.roundedRect(0, -10, pageWidth, headerH + 10, 6, 6, "F");
  doc.setFillColor(...receiptInk().tealDeep);
  doc.rect(0, headerH - 1.2, pageWidth, 1.2, "F");

  drawLogoPlate(doc, logoX, logoY, logo, initials, maxW, maxH, {
    stroke: false,
    fallbackFill: receiptInk().tealDeep,
  });

  let cursorY = logoY + 7;
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(displayName.length > 32 ? 15 : 20);
  doc.setTextColor(...receiptInk().white);
  doc.text(nameLines, textX, cursorY);
  cursorY += nameLines.length * 7.2;

  if (addressLines.length) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(204, 251, 241);
    doc.text(addressLines, textX, cursorY);
    cursorY += addressLines.length * 4.2 + 1.2;
  }
  if (contactLine) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...receiptInk().white);
    doc.text(contactLine, textX, cursorY);
  }

  const badgeW = Math.min(96, Math.max(56, badge.length * 3.6 + 22));
  const badgeH = 10;
  const badgeX = (pageWidth - badgeW) / 2;
  const badgeY = headerH - 5;
  doc.setFillColor(243, 244, 246);
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2.6, 2.6, "F");
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(...receiptInk().tealDeep);
  doc.text(badge, pageWidth / 2, badgeY + 6.8, { align: "center" });

  return badgeY + badgeH + 10;
}

function drawMetaPairs(
  doc: jsPDF,
  rows: [string, string][],
  startY: number,
  margin: number,
  leftMax: number,
): number {
  let y = startY;
  const labelWidth = 30;
  const valueX = margin + labelWidth;
  for (const [label, value] of rows) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(9);
    doc.setTextColor(...receiptInk().muted);
    doc.text(label, margin, y);
    doc.setTextColor(...receiptInk().ink);
    doc.text(":", margin + labelWidth - 4, y);
    doc.setFont(pdfFontName(), "bold");
    const lines = doc.splitTextToSize(value, leftMax) as string[];
    doc.text(lines, valueX, y);
    y += Math.max(6, lines.length * 4.4 + 1.4);
  }
  return y;
}

async function loadSchoolMarkPng(
  url: string | undefined,
  fallbackSvg: string,
  width: number,
  height: number,
): Promise<PdfLogo | null> {
  let mark: PdfLogo | null = null;
  if (url?.trim()) {
    mark = await loadLogoForPdf(url);
  }
  if (!mark) {
    try {
      mark = await svgMarkupToPng(fallbackSvg, width, height);
    } catch {
      return null;
    }
  }
  return flattenPdfLogoOnWhite(mark);
}

async function loadReceiptSealPng(
  schoolName: string,
  branding?: ReceiptBranding,
): Promise<PdfLogo | null> {
  if (branding?.sealUrl?.trim()) {
    const custom = await loadLogoForPdf(branding.sealUrl);
    if (custom) return flattenPdfLogoOnWhite(custom);
  }
  const logo = branding?.logoUrl ? await loadLogoForPdf(branding.logoUrl) : null;
  try {
    const seal = await defaultSealToPng(schoolName, {
      details: branding?.address,
      logoDataUrl: logo?.dataUrl,
    });
    return flattenPdfLogoOnWhite(seal);
  } catch {
    return null;
  }
}

type SealFooterAttestation = {
  title: string;
  subtitle?: string;
  summaryLines?: [string, string][];
};

function paintPdfPageBackground(doc: jsPDF, pageWidth: number, pageHeight: number) {
  doc.setFillColor(...receiptInk().white);
  doc.rect(0, 0, pageWidth, pageHeight, "F");
}

function drawAttestationHeader(
  doc: jsPDF,
  pageWidth: number,
  margin: number,
  contentWidth: number,
  attestation: SealFooterAttestation,
  startY: number,
): number {
  let y = startY;
  doc.setDrawColor(...receiptInk().line);
  doc.setLineWidth(0.25);
  doc.line(margin, y, pageWidth - margin, y);
  y += 10;

  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(13);
  doc.setTextColor(...receiptInk().tealDeep);
  doc.text(attestation.title, pageWidth / 2, y, { align: "center" });
  y += 6;

  if (attestation.subtitle) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(9);
    doc.setTextColor(...receiptInk().muted);
    doc.text(attestation.subtitle, pageWidth / 2, y, { align: "center" });
    y += 8;
  }

  if (attestation.summaryLines?.length) {
    const boxW = Math.min(contentWidth, 118);
    const boxX = margin + (contentWidth - boxW) / 2;
    const boxH = 8 + attestation.summaryLines.length * 6.2;
    doc.setDrawColor(...receiptInk().line);
    doc.setLineWidth(0.2);
    doc.setFillColor(...receiptInk().zebra);
    doc.roundedRect(boxX, y, boxW, boxH, 2, 2, "FD");
    y = drawMetaPairs(doc, attestation.summaryLines, y + 5, boxX + 5, boxW - 10) + 4;
  }

  return y;
}

function estimateAttestationHeight(attestation: SealFooterAttestation): number {
  let height = 16;
  if (attestation.subtitle) height += 8;
  if (attestation.summaryLines?.length) {
    height += 8 + attestation.summaryLines.length * 6.2 + 4;
  }
  return height;
}

function footerBlockHeight(compact: boolean): number {
  const sealSize = compact ? 30 : 38;
  return sealSize + (compact ? 10 : 22);
}

function attestationVariants(base?: SealFooterAttestation): (SealFooterAttestation | undefined)[] {
  if (!base) return [undefined];
  const variants: SealFooterAttestation[] = [base];
  if (base.summaryLines?.length) {
    variants.push({ title: base.title, subtitle: base.subtitle });
  }
  return variants;
}

function measureFooterBlock(
  attestation: SealFooterAttestation | undefined,
  compact: boolean,
): number {
  const attestationHeight = attestation ? estimateAttestationHeight(attestation) : 0;
  const attestationGap = attestation ? 8 : 0;
  return attestationHeight + attestationGap + footerBlockHeight(compact);
}

function pickFooterLayout(
  startY: number,
  bottomLimit: number,
  attestation?: SealFooterAttestation,
  preferCompact = false,
): { attestation?: SealFooterAttestation; compact: boolean; y: number } | null {
  const gapBefore = 6;
  const compactOrder: boolean[] = preferCompact ? [true, false] : [false, true];
  for (const variant of attestationVariants(attestation)) {
    for (const useCompact of compactOrder) {
      const blockHeight = measureFooterBlock(variant, useCompact);
      if (startY + gapBefore + blockHeight <= bottomLimit) {
        return {
          attestation: variant,
          compact: useCompact,
          y: startY + gapBefore,
        };
      }
    }
  }
  return null;
}

async function drawSealFooter(
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  margin: number,
  startY: number,
  generatedAt: string,
  schoolName: string,
  queryLine: string,
  compact = false,
  branding?: ReceiptBranding,
  attestation?: SealFooterAttestation,
) {
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - margin - 4;

  const layout =
    pickFooterLayout(startY, bottomLimit, attestation, compact) ??
    (() => {
      doc.addPage();
      paintPdfPageBackground(doc, pageWidth, pageHeight);
      const freshY = margin + 8;
      return (
        pickFooterLayout(freshY, bottomLimit, attestation, compact) ?? {
          attestation: attestationVariants(attestation).at(-1),
          compact: true,
          y: freshY,
        }
      );
    })();

  let y = layout.y;
  const useCompact = layout.compact;
  const resolvedAttestation = layout.attestation;

  if (resolvedAttestation) {
    y = drawAttestationHeader(doc, pageWidth, margin, contentWidth, resolvedAttestation, y);
    y += 8;
  }

  const sealSize = useCompact ? 30 : 38;
  const signW = useCompact ? 48 : 58;
  const signH = sealSize * 0.55;

  const [seal, signature] = await Promise.all([
    loadReceiptSealPng(schoolName, branding),
    loadSchoolMarkPng(
      branding?.signatureUrl,
      defaultSignatureSvg(branding?.principalName || "", "#1E293B"),
      480,
      160,
    ),
  ]);

  if (seal) {
    try {
      doc.addImage(seal.dataUrl, "PNG", margin, y, sealSize, sealSize);
    } catch {
      /* skip unreadable seal */
    }
  }
  if (signature) {
    try {
      doc.addImage(
        signature.dataUrl,
        "PNG",
        pageWidth - margin - signW,
        y + (sealSize - signH) / 2,
        signW,
        signH,
      );
    } catch {
      /* skip unreadable signature */
    }
  }

  doc.setFont(pdfFontName(), "normal");
  doc.setTextColor(...receiptInk().muted);
  const labelY = y + sealSize + 4.5;
  doc.setFontSize(useCompact ? 8 : 8.5);
  const signatory = branding?.principalName?.trim();
  doc.text(
    signatory ? pdfSafe(signatory) : "Authorized Signatory",
    pageWidth - margin - signW / 2,
    labelY,
    { align: "center" },
  );
  doc.setFontSize(useCompact ? 7 : 7.5);
  if (!useCompact) {
    doc.text(`Document generated on ${generatedAt}`, margin, labelY + 8);
    doc.text(queryLine.replace("{school}", schoolName), margin, labelY + 12.5);
  } else {
    doc.text(`Generated ${generatedAt}`, margin, labelY + 8);
  }
  doc.setFillColor(...receiptInk().teal);
  doc.rect(0, pageHeight - 3.2, pageWidth, 3.2, "F");
  drawPdfFeezoCredit(doc, pageHeight - 8);
}

export type DisbursalDoc = {
  id: string;
  payee: string;
  desc: string;
  amount: number;
  mode: string;
  time: string;
  payeeType?: string;
  status?: string;
};

export type SalarySlipStaff = {
  id: string;
  name: string;
  role?: string;
  dept?: string;
  basicSalary?: number;
  additionalAllowances?: number;
};

function buildSalaryComponents(staff: SalarySlipStaff | null | undefined, netPaid: number) {
  const basic = payrollSafeSalaryAmount(staff?.basicSalary || 0);
  const allowances = payrollSafeSalaryAmount(staff?.additionalAllowances || 0);
  const earnings: { label: string; amount: number }[] = [];
  if (basic > 0) earnings.push({ label: "Basic", amount: basic });
  if (allowances > 0) earnings.push({ label: "Allowances", amount: allowances });
  const gross = earnings.reduce((sum, row) => sum + row.amount, 0);
  const deductions: { label: string; amount: number }[] = [];
  if (gross > 0 && netPaid < gross) {
    deductions.push({
      label: "Loss of pay (LOP / unpaid leave & absence)",
      amount: gross - netPaid,
    });
  } else if (gross > 0 && netPaid > gross) {
    earnings.push({ label: "Arrears / additional", amount: netPaid - gross });
  }
  if (!earnings.length) {
    earnings.push({ label: "Salary", amount: netPaid });
  }
  const earningsTotal = earnings.reduce((sum, row) => sum + row.amount, 0);
  const deductionsTotal = deductions.reduce((sum, row) => sum + row.amount, 0);
  return {
    earnings,
    deductions,
    earningsTotal,
    deductionsTotal,
    net: netPaid,
  };
}

export async function downloadSalarySlipPdf(
  payment: DisbursalDoc,
  schoolName: string,
  branding?: ReceiptBranding,
  staff?: SalarySlipStaff | null,
  academicYear?: string,
  action: PdfEmitAction = "download",
) {
  await refreshSessionPdfCredit();
  const [logo, letterhead] = await Promise.all([
    loadLogoForPdf(branding?.logoUrl),
    loadLetterheadForPdf(branding?.letterheadUrl),
  ]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const generatedAt = formatNow();
  const issuedAt = formatReceiptIssuedAt(payment.time, generatedAt);
  const payDate = formatPayDateNumeric(payment.time, generatedAt);
  const payPeriod = payPeriodFromDescription(payment.desc || "");
  const components = buildSalaryComponents(staff, payment.amount);
  const displayName = pdfSafe(schoolName || "School");

  doc.setFillColor(...receiptInk().white);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  const metaTop = letterhead
    ? drawDocumentTitleBar(
        doc,
        pageWidth,
        contentWidth,
        "Salary Slip",
        drawUploadedLetterheadBanner(doc, pageWidth, letterhead, margin) + 3,
      ) + 8
    : drawOfficialDocHeader(doc, pageWidth, displayName, branding, logo, "Salary Slip");

  const leftRows: [string, string][] = [
    ["Employee Name", pdfSafe(staff?.name || payment.payee)],
    ["Employee Id", pdfSafe(staff?.id || "—")],
    ...(staff?.role ? [["Designation", pdfSafe(staff.role)] as [string, string]] : []),
    ...(staff?.dept ? [["Department", pdfSafe(staff.dept)] as [string, string]] : []),
    ["Pay Period", pdfSafe(payPeriod)],
    ["Pay Date", payDate],
  ];
  const leftEnd = drawMetaPairs(doc, leftRows, metaTop, margin, contentWidth * 0.5 - 32);

  const rightX = pageWidth - margin;
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(14);
  doc.setTextColor(...receiptInk().ink);
  doc.text(pdfSafe(payment.id), rightX, metaTop, { align: "right" });
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().muted);
  doc.text(`Issued ${issuedAt}`, rightX, metaTop + 6, { align: "right" });
  doc.setFontSize(9.5);
  doc.setTextColor(...receiptInk().ink);
  doc.text(`Payment Mode: ${pdfSafe(payment.mode || "—")}`, rightX, metaTop + 12.2, {
    align: "right",
  });

  const tableStart = Math.max(leftEnd, metaTop + 18) + 4;
  const gap = 6;
  const colW = (contentWidth - gap) / 2;
  const minRows = Math.max(4, components.earnings.length, components.deductions.length || 1);

  autoTable(doc, {
    startY: tableStart,
    margin: { left: margin, right: pageWidth - margin - colW },
    tableWidth: colW,
    head: [["Sl.No", "Earnings", "Amount"]],
    body: padSlipRows(components.earnings, minRows),
    foot: [["", "Total Earnings", formatMoneyPdf(components.earningsTotal)]],
    theme: "grid",
    styles: {
      fontSize: 9,
      cellPadding: { top: 3.2, right: 4, bottom: 3.2, left: 4 },
      lineColor: receiptInk().line,
      lineWidth: 0.18,
      textColor: receiptInk().ink,
      valign: "middle",
      minCellHeight: 7.4,
    },
    headStyles: {
      fillColor: receiptInk().teal,
      textColor: receiptInk().white,
      fontStyle: "bold",
      fontSize: 8.5,
    },
    footStyles: {
      fillColor: receiptInk().headerTint,
      textColor: receiptInk().tealDeep,
      fontStyle: "bold",
      fontSize: 9,
    },
    alternateRowStyles: { fillColor: receiptInk().zebra },
    columnStyles: {
      0: { cellWidth: 16, halign: "center" },
      1: { cellWidth: colW - 16 - 28 },
      2: { cellWidth: 28, halign: "right", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if ((data.section === "head" || data.section === "foot") && data.column.index === 2) {
        data.cell.styles.halign = "right";
      }
    },
  });
  const earningsEnd = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  autoTable(doc, {
    startY: tableStart,
    margin: { left: margin + colW + gap, right: margin },
    tableWidth: colW,
    head: [["Sl.No", "Deductions", "Amount"]],
    body: padSlipRows(components.deductions, minRows),
    foot: [["", "Total Deductions", formatMoneyPdf(components.deductionsTotal)]],
    theme: "grid",
    styles: {
      fontSize: 9,
      cellPadding: { top: 3.2, right: 4, bottom: 3.2, left: 4 },
      lineColor: receiptInk().line,
      lineWidth: 0.18,
      textColor: receiptInk().ink,
      valign: "middle",
      minCellHeight: 7.4,
    },
    headStyles: {
      fillColor: receiptInk().teal,
      textColor: receiptInk().white,
      fontStyle: "bold",
      fontSize: 8.5,
    },
    footStyles: {
      fillColor: receiptInk().headerTint,
      textColor: receiptInk().tealDeep,
      fontStyle: "bold",
      fontSize: 9,
    },
    alternateRowStyles: { fillColor: receiptInk().zebra },
    columnStyles: {
      0: { cellWidth: 16, halign: "center" },
      1: { cellWidth: colW - 16 - 28 },
      2: { cellWidth: 28, halign: "right", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if ((data.section === "head" || data.section === "foot") && data.column.index === 2) {
        data.cell.styles.halign = "right";
      }
    },
  });
  const deductionsEnd = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const tablesEnd = Math.max(earningsEnd, deductionsEnd);

  const words = amountInWords(components.net);
  const boxW = 86;
  const boxH = 16;
  const boxX = pageWidth - margin - boxW;
  const boxY = tablesEnd + 8;
  const wordsMax = contentWidth - boxW - 8;

  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().muted);
  const wordLines = doc.splitTextToSize(`Amount In Words: ${words}`, wordsMax) as string[];
  doc.text(wordLines, margin, boxY + 6);

  doc.setFillColor(...receiptInk().teal);
  doc.roundedRect(boxX, boxY, boxW, boxH, 1.6, 1.6, "F");
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(8);
  doc.setTextColor(...receiptInk().white);
  doc.text("Total Net Payable", boxX + 4, boxY + 5.5);
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(204, 251, 241);
  doc.text("Gross Earnings - Total Deductions", boxX + 4, boxY + 9.4);
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(12);
  doc.setTextColor(...receiptInk().white);
  doc.text(formatMoneyPdf(components.net), boxX + boxW - 4, boxY + 13.2, { align: "right" });

  let afterY = Math.max(boxY + boxH, boxY + wordLines.length * 4.2) + 8;
  const note = pdfSafe(payment.desc || "").trim();
  if (note) {
    doc.setFont(pdfFontName(), "italic");
    doc.setFontSize(8);
    doc.setTextColor(...receiptInk().muted);
    const noteLines = doc.splitTextToSize(`Particulars: ${note}`, contentWidth) as string[];
    doc.text(noteLines, margin, afterY);
    afterY += noteLines.length * 4 + 4;
  }

  await drawSealFooter(
    doc,
    pageWidth,
    pageHeight,
    margin,
    afterY,
    generatedAt,
    displayName,
    `For payroll queries, contact the ${displayName} accounts office.`,
    false,
    branding,
  );

  emitPdf(
    doc,
    formatDownloadFilename("salarySlip", "pdf", {
      id: payment.id,
      name: staff?.name || payment.payee,
      school: schoolName,
      year: academicYear ? slugYear(academicYear) : undefined,
      date: todayStamp(),
    }),
    action,
  );
}

export async function printSalarySlipPdf(
  payment: DisbursalDoc,
  schoolName: string,
  branding?: ReceiptBranding,
  staff?: SalarySlipStaff | null,
  academicYear?: string,
) {
  return downloadSalarySlipPdf(payment, schoolName, branding, staff, academicYear, "print");
}

export type VoucherBillTo = {
  name?: string;
  address?: string;
  phone?: string;
  extra?: string;
};

export async function downloadPaymentVoucherPdf(
  payment: DisbursalDoc,
  schoolName: string,
  branding?: ReceiptBranding,
  billTo?: VoucherBillTo | null,
  academicYear?: string,
  action: PdfEmitAction = "download",
) {
  await refreshSessionPdfCredit();
  const [logo, letterhead] = await Promise.all([
    loadLogoForPdf(branding?.logoUrl),
    loadLetterheadForPdf(branding?.letterheadUrl),
  ]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const generatedAt = formatNow();
  const issuedAt = formatReceiptIssuedAt(payment.time, generatedAt);
  const displayName = pdfSafe(schoolName || "School");
  const amountFormatted = formatMoneyPdf(payment.amount);
  const leftMax = contentWidth * 0.52;
  const payeeName = pdfSafe(billTo?.name || payment.payee || "—");
  const payeeAddress = pdfSafe(billTo?.address || "").trim() || "—";
  const payeePhone = pdfSafe(billTo?.phone || "").trim() || "—";

  doc.setFillColor(...receiptInk().white);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  const metaTop = letterhead
    ? drawDocumentTitleBar(
        doc,
        pageWidth,
        contentWidth,
        "Payment Voucher",
        drawUploadedLetterheadBanner(doc, pageWidth, letterhead, margin) + 3,
      ) + 8
    : drawOfficialDocHeader(doc, pageWidth, displayName, branding, logo, "Payment Voucher");

  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(10);
  doc.setTextColor(...receiptInk().ink);
  doc.text("Bill To :", margin, metaTop);

  let billY = metaTop + 6.4;
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(12.5);
  const nameLines = doc.splitTextToSize(payeeName, leftMax) as string[];
  doc.text(nameLines, margin, billY);
  billY += nameLines.length * 5.4 + 0.6;

  doc.setFontSize(10);
  const addrLines = doc.splitTextToSize(payeeAddress, leftMax) as string[];
  doc.text(addrLines, margin, billY);
  billY += addrLines.length * 4.6;
  doc.text(payeePhone, margin, billY);
  billY += 4.8;

  const rightX = pageWidth - margin;
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(16);
  doc.setTextColor(...receiptInk().ink);
  doc.text(pdfSafe(payment.id), rightX, metaTop, { align: "right" });
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().muted);
  doc.text(`Issued ${issuedAt}`, rightX, metaTop + 6.4, { align: "right" });
  doc.setFontSize(9.5);
  doc.setTextColor(...receiptInk().ink);
  doc.text(`Payment Mode : ${pdfSafe(payment.mode || "—")}`, rightX, metaTop + 13, {
    align: "right",
  });

  const tableStart = Math.max(billY, metaTop + 20) + 6;
  const description = pdfSafe(payment.desc || payment.payeeType || "Other");
  autoTable(doc, {
    startY: tableStart,
    margin: { left: margin, right: margin },
    tableWidth: contentWidth,
    head: [["Sl.No", "Description", "Amount"]],
    body: [
      ["1", description, formatAmount(payment.amount)],
      ["", "", ""],
      ["", "", ""],
      ["", "", ""],
    ],
    theme: "grid",
    styles: {
      fontSize: 10,
      cellPadding: { top: 4, right: 5, bottom: 4, left: 5 },
      lineColor: receiptInk().line,
      lineWidth: 0.18,
      textColor: receiptInk().ink,
      valign: "middle",
      minCellHeight: 9,
    },
    headStyles: {
      fillColor: receiptInk().teal,
      textColor: receiptInk().white,
      fontStyle: "bold",
      fontSize: 9.5,
      cellPadding: { top: 4.4, right: 5, bottom: 4.4, left: 5 },
    },
    alternateRowStyles: { fillColor: receiptInk().zebra },
    columnStyles: {
      0: { cellWidth: 22, halign: "center" },
      1: { cellWidth: contentWidth - 22 - 42 },
      2: { cellWidth: 42, halign: "right", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section === "head" && data.column.index === 2) {
        data.cell.styles.halign = "right";
      }
    },
  });

  const tableEnd = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const words = amountInWords(payment.amount);
  const boxW = 88;
  const boxH = 12;
  const boxX = pageWidth - margin - boxW;
  const boxY = tableEnd + 8;
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().muted);
  const wordLines = doc.splitTextToSize(
    `Amount In Words: ${words}`,
    contentWidth - boxW - 10,
  ) as string[];
  doc.text(wordLines, margin, boxY + 5);
  doc.setFillColor(...receiptInk().teal);
  doc.roundedRect(boxX, boxY, boxW, boxH, 1.2, 1.2, "F");
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(9);
  doc.setTextColor(...receiptInk().white);
  doc.text("Total Amount", boxX + 5, boxY + 7.6);
  doc.setFontSize(12);
  doc.text(amountFormatted, boxX + boxW - 5, boxY + 7.8, { align: "right" });

  await drawSealFooter(
    doc,
    pageWidth,
    pageHeight,
    margin,
    Math.max(boxY + boxH, boxY + wordLines.length * 4.2) + 10,
    generatedAt,
    displayName,
    `For accounts queries, contact the ${displayName} accounts office.`,
    true,
    branding,
  );

  emitPdf(
    doc,
    formatDownloadFilename("voucher", "pdf", {
      id: payment.id,
      name: billTo?.name || payment.payee,
      school: schoolName,
      year: academicYear ? slugYear(academicYear) : undefined,
      date: todayStamp(),
    }),
    action,
  );
}

export async function printPaymentVoucherPdf(
  payment: DisbursalDoc,
  schoolName: string,
  branding?: ReceiptBranding,
  billTo?: VoucherBillTo | null,
  academicYear?: string,
) {
  return downloadPaymentVoucherPdf(payment, schoolName, branding, billTo, academicYear, "print");
}

export type StudentFeeReportInput = {
  student: Pick<Student, "id" | "name" | "cls" | "phone" | "guardian" | "address">;
  guardian?: string;
  schoolName: string;
  academicYear: string;
  statement: {
    totalFee: number;
    totalPaid: number;
    totalDue: number;
    ledger: StudentLedgerRow[];
    receipts: StudentReceipt[];
    tuition?: {
      totalFee: number;
      totalPaid: number;
      totalDue: number;
      ledger: StudentLedgerRow[];
    };
    vehicle?: {
      applicable: boolean;
      routeLabel?: string;
      pickup?: string;
      drop?: string;
      shift?: string;
      totalFee: number;
      totalPaid: number;
      totalDue: number;
      ledger: StudentLedgerRow[];
    };
  };
  branding?: ReceiptBranding;
};

type FeeStatementLayout = {
  tableFont: number;
  headFont: number;
  cellPad: number;
  cardH: number;
  cardValueFont: number;
  sectionGap: number;
  metaColumns: 1 | 2;
  compactHeader: boolean;
};

/** Ordered from most spacious to densest; the first one that fits on a single page wins. */
const FEE_STATEMENT_LAYOUTS: FeeStatementLayout[] = [
  {
    tableFont: 8.5,
    headFont: 8,
    cellPad: 2.8,
    cardH: 22,
    cardValueFont: 12,
    sectionGap: 8,
    metaColumns: 1,
    compactHeader: false,
  },
  {
    tableFont: 8,
    headFont: 7.8,
    cellPad: 2,
    cardH: 18,
    cardValueFont: 11,
    sectionGap: 6,
    metaColumns: 2,
    compactHeader: false,
  },
  {
    tableFont: 7.6,
    headFont: 7.4,
    cellPad: 1.5,
    cardH: 16,
    cardValueFont: 10.5,
    sectionGap: 5,
    metaColumns: 2,
    compactHeader: true,
  },
];

/** Layout used when even the densest variant needs more than one page. */
const FEE_STATEMENT_MULTIPAGE_LAYOUT = FEE_STATEMENT_LAYOUTS[1];

/** Space reserved at the top of continuation pages for the running header. */
const FEE_STATEMENT_CONTINUATION_TOP = 20;

function feeStatementSectionStart(doc: jsPDF, startY: number, margin: number, need: number) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (startY + need <= pageHeight - margin - 6) return startY;
  doc.addPage();
  paintPdfPageBackground(doc, doc.internal.pageSize.getWidth(), pageHeight);
  return FEE_STATEMENT_CONTINUATION_TOP + 4;
}

function appendFeeLedgerTable(
  doc: jsPDF,
  margin: number,
  contentWidth: number,
  title: string,
  rows: StudentLedgerRow[],
  startY: number,
  layout: FeeStatementLayout,
): number {
  if (rows.length === 0) return startY;
  const y = feeStatementSectionStart(doc, startY, margin, 24);
  doc.setFont(pdfFontName(), "bold");
  doc.setFontSize(10);
  doc.setTextColor(...receiptInk().tealDeep);
  doc.text(title, margin, y);
  autoTable(doc, {
    startY: y + 4,
    margin: {
      top: FEE_STATEMENT_CONTINUATION_TOP,
      left: margin,
      right: margin,
      bottom: margin + 6,
    },
    tableWidth: contentWidth,
    showHead: "everyPage",
    rowPageBreak: "avoid",
    head: [["Date", "Description", "Due Date", "Charge", "Paid", "Balance", "Status"]],
    body: rows.map((row) => {
      // Recompute from amounts so PDF never shows Partially Paid when Paid is 0.
      const status =
        row.status === "On Break"
          ? "On Break"
          : resolveStudentLedgerStatus(row.charge, row.paid, row.dueIso || row.due);
      return [
        pdfSafe(row.date),
        pdfSafe(row.desc),
        pdfSafe(row.due),
        formatAmount(row.charge),
        formatAmount(row.paid),
        formatAmount(row.balance),
        pdfSafe(status),
      ];
    }),
    theme: "grid",
    styles: {
      fontSize: layout.tableFont,
      cellPadding: {
        top: layout.cellPad,
        right: 3,
        bottom: layout.cellPad,
        left: 3,
      },
      lineColor: receiptInk().line,
      lineWidth: 0.18,
      textColor: receiptInk().ink,
      valign: "middle",
    },
    headStyles: {
      fillColor: receiptInk().teal,
      textColor: receiptInk().white,
      fontStyle: "bold",
      fontSize: layout.headFont,
    },
    alternateRowStyles: { fillColor: receiptInk().zebra },
    columnStyles: {
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
    },
  });
  const finalY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  return finalY + layout.sectionGap;
}

type FeeStatementRenderContext = {
  input: StudentFeeReportInput;
  guardian: string;
  displayName: string;
  generatedAt: string;
  logo: PdfLogo | null;
  letterhead: PdfLogo | null;
};

/** Draws everything above the seal/signature block. Returns the Y where the body ends. */
function renderFeeStatementBody(
  doc: jsPDF,
  ctx: FeeStatementRenderContext,
  layout: FeeStatementLayout,
): number {
  const { student, academicYear, statement, branding } = ctx.input;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  paintPdfPageBackground(doc, pageWidth, pageHeight);

  const headerBottom = ctx.letterhead
    ? drawUploadedLetterheadBanner(doc, pageWidth, ctx.letterhead, margin)
    : drawReceiptLetterheadHeader(
        doc,
        pageWidth,
        ctx.displayName,
        branding,
        ctx.logo,
        layout.compactHeader,
      );

  const barY =
    drawDocumentTitleBar(doc, pageWidth, contentWidth, "Student Fee Statement", headerBottom + 2) +
    5.5;
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().muted);
  const subtitle =
    layout.metaColumns === 2
      ? `Academic Year: ${pdfSafe(academicYear)}   |   Generated ${ctx.generatedAt}`
      : `Academic Year: ${pdfSafe(academicYear)}`;
  doc.text(subtitle, pageWidth / 2, barY, { align: "center" });

  const metaTop = barY + (layout.metaColumns === 2 ? 7 : 8);
  const contact = pdfSafe(student.phone?.trim() || branding?.studentContact || "—");
  const identityRows: [string, string][] = [
    ["Student Name", pdfSafe(student.name)],
    ["Student ID", pdfSafe(student.id)],
    ["Class", pdfSafe(student.cls || "—")],
  ];
  const familyRows: [string, string][] = [
    ["Guardian", pdfSafe(ctx.guardian)],
    ["Contact", contact],
  ];
  if (statement.vehicle?.applicable) {
    identityRows.push([
      "Transport Route",
      pdfSafe(
        statement.vehicle.routeLabel ||
          [statement.vehicle.pickup, statement.vehicle.drop].filter(Boolean).join(" → ") ||
          "School bus",
      ),
    ]);
    if (statement.vehicle.shift) {
      familyRows.push([
        "Transport Shift",
        pdfSafe(
          statement.vehicle.shift === "morning"
            ? "Morning"
            : statement.vehicle.shift === "evening"
              ? "Evening"
              : "Both shifts",
        ),
      ]);
    }
  }

  let metaEnd: number;
  if (layout.metaColumns === 2) {
    const colW = contentWidth / 2;
    const leftEnd = drawMetaPairs(doc, identityRows, metaTop, margin, colW - 34);
    const rightEnd = drawMetaPairs(doc, familyRows, metaTop, margin + colW + 4, colW - 38);
    metaEnd = Math.max(leftEnd, rightEnd);
  } else {
    metaEnd = drawMetaPairs(
      doc,
      [...identityRows, ...familyRows],
      metaTop,
      margin,
      contentWidth * 0.52,
    );
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...receiptInk().muted);
    doc.text(`Generated ${ctx.generatedAt}`, pageWidth - margin, metaTop, { align: "right" });
  }

  const headlineLedger = [
    ...(statement.tuition?.ledger ?? statement.ledger),
    ...(statement.vehicle?.applicable ? (statement.vehicle.ledger ?? []) : []),
  ];
  const headlineReceipts = uniqueStudentReceipts(statement.receipts);
  const headline = feeStatementHeadline(headlineLedger, headlineReceipts);

  const summaryTop = metaEnd + (layout.metaColumns === 2 ? 3 : 6);
  const colGap = 4;
  const cardW = (contentWidth - colGap * 2) / 3;
  const summaryItems = [
    { label: "Total Fee", value: formatMoneyPdf(headline.totalFee) },
    { label: "Total Paid", value: formatMoneyPdf(headline.totalPaid) },
    { label: "Total Due", value: formatMoneyPdf(headline.totalDue) },
  ];
  summaryItems.forEach((item, index) => {
    const x = margin + index * (cardW + colGap);
    doc.setDrawColor(...receiptInk().line);
    doc.setLineWidth(0.22);
    doc.roundedRect(x, summaryTop, cardW, layout.cardH, 2, 2, "S");
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(8);
    doc.setTextColor(...receiptInk().muted);
    doc.text(item.label.toUpperCase(), x + 4, summaryTop + layout.cardH * 0.28);
    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(layout.cardValueFont);
    if (index === 2 && headline.totalDue > 0) {
      doc.setTextColor(185, 28, 28);
    } else {
      doc.setTextColor(...receiptInk().ink);
    }
    doc.text(item.value, x + 4, summaryTop + layout.cardH * 0.68);
  });

  let y = summaryTop + layout.cardH + layout.sectionGap - 1;
  if (headline.unallocatedPaid > 0) {
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(8);
    doc.setTextColor(...receiptInk().muted);
    const creditNote = `${formatMoneyPdf(headline.unallocatedPaid)} received against vehicle or other heads is included in Total Paid and deducted from Total Due. It is not allocated to the academic lines below.`;
    const creditLines = doc.splitTextToSize(creditNote, contentWidth);
    doc.text(creditLines, margin, y);
    y += creditLines.length * 4 + 3;
  }

  const tuitionLedger = (statement.tuition?.ledger ?? statement.ledger).filter(
    isScheduledFeeLedgerRow,
  );
  y = appendFeeLedgerTable(doc, margin, contentWidth, "Academic Fees", tuitionLedger, y, layout);

  const vehicleLedger = (statement.vehicle?.ledger ?? []).filter(isScheduledFeeLedgerRow);
  if (statement.vehicle?.applicable && vehicleLedger.length > 0) {
    y = appendFeeLedgerTable(
      doc,
      margin,
      contentWidth,
      "Vehicle / Transport Fees",
      vehicleLedger,
      y,
      layout,
    );
  }

  if (headlineReceipts.length > 0) {
    y = feeStatementSectionStart(doc, y, margin, 22);
    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(10);
    doc.setTextColor(...receiptInk().tealDeep);
    doc.text("Payment History", margin, y);
    autoTable(doc, {
      startY: y + 4,
      margin: {
        top: FEE_STATEMENT_CONTINUATION_TOP,
        left: margin,
        right: margin,
        bottom: margin + 6,
      },
      tableWidth: contentWidth,
      showHead: "everyPage",
      rowPageBreak: "avoid",
      head: [["Receipt", "Date", "Category", "Mode", "Amount"]],
      body: headlineReceipts.map((row) => [
        pdfSafe(row.id),
        pdfSafe(row.date),
        pdfSafe(row.period ? `${row.cat || "Fee"} · ${row.period}` : row.cat || "Fee"),
        pdfSafe(row.mode),
        formatAmount(row.amount),
      ]),
      theme: "grid",
      styles: {
        fontSize: layout.tableFont,
        cellPadding: {
          top: layout.cellPad,
          right: 3,
          bottom: layout.cellPad,
          left: 3,
        },
        lineColor: receiptInk().line,
        textColor: receiptInk().ink,
      },
      headStyles: {
        fillColor: receiptInk().headerTint,
        textColor: receiptInk().tealDeep,
        fontStyle: "bold",
        fontSize: layout.headFont,
      },
      alternateRowStyles: { fillColor: receiptInk().zebra },
      columnStyles: {
        4: { halign: "right", fontStyle: "bold" },
      },
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
  }

  return y;
}

/** Running header on continuation pages, page numbers and brand strip on every page. */
function stampFeeStatementPages(
  doc: jsPDF,
  margin: number,
  student: Pick<Student, "id" | "name">,
  schoolName: string,
) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    if (page > 1) {
      doc.setFont(pdfFontName(), "bold");
      doc.setFontSize(9);
      doc.setTextColor(...receiptInk().tealDeep);
      doc.text("Student Fee Statement", margin, 11);
      doc.setFont(pdfFontName(), "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...receiptInk().muted);
      doc.text(
        `${pdfSafe(student.name)}  ·  ${pdfSafe(student.id)}  ·  ${schoolName}`,
        pageWidth - margin,
        11,
        { align: "right" },
      );
      doc.setDrawColor(...receiptInk().line);
      doc.setLineWidth(0.25);
      doc.line(margin, 14, pageWidth - margin, 14);
    }
    if (pageCount > 1) {
      doc.setFont(pdfFontName(), "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...receiptInk().muted);
      doc.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 6.5, {
        align: "right",
      });
    }
    drawPdfFeezoCredit(doc, pageHeight - 8);
    doc.setFillColor(...receiptInk().teal);
    doc.rect(0, pageHeight - 3.2, pageWidth, 3.2, "F");
  }
}

export async function downloadStudentFeeReportPdf(
  input: StudentFeeReportInput,
  action: PdfEmitAction = "download",
) {
  await refreshSessionPdfCredit();
  const { student, schoolName, academicYear, branding } = input;
  const [logo, letterhead] = await Promise.all([
    loadLogoForPdf(branding?.logoUrl),
    loadLetterheadForPdf(branding?.letterheadUrl),
  ]);
  const margin = 16;
  const displayName = pdfSafe(schoolName || "School");
  const ctx: FeeStatementRenderContext = {
    input,
    guardian: input.guardian?.trim() || student.guardian?.trim() || "—",
    displayName,
    generatedAt: formatNow(),
    logo,
    letterhead,
  };

  const fitsOnePage = (layout: FeeStatementLayout) => {
    const probe = new jsPDF({ unit: "mm", format: "a4" });
    const endY = renderFeeStatementBody(probe, ctx, layout);
    if (probe.getNumberOfPages() > 1) return false;
    const bottomLimit = probe.internal.pageSize.getHeight() - margin - 4;
    return pickFooterLayout(endY, bottomLimit) !== null;
  };
  const layout =
    FEE_STATEMENT_LAYOUTS.find((candidate) => fitsOnePage(candidate)) ??
    FEE_STATEMENT_MULTIPAGE_LAYOUT;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const bodyEnd = renderFeeStatementBody(doc, ctx, layout);

  await drawSealFooter(
    doc,
    pageWidth,
    pageHeight,
    margin,
    bodyEnd,
    ctx.generatedAt,
    displayName,
    `This statement is issued for parent reference. For fee queries, contact ${displayName}.`,
    layout !== FEE_STATEMENT_LAYOUTS[0],
    branding,
  );
  stampFeeStatementPages(doc, margin, student, displayName);

  emitPdf(
    doc,
    formatDownloadFilename("studentFeeReport", "pdf", {
      report: "student-fee",
      id: student.id,
      studentId: student.id,
      name: student.name,
      school: schoolName,
      year: slugYear(academicYear),
      date: todayStamp(),
    }),
    action,
  );
}

export type StaffPayrollReportInput = {
  staff: Pick<Staff, "id" | "name" | "role" | "dept"> & { phone?: string };
  schoolName: string;
  payrollMonth: string;
  payrollMonthLabel: string;
  statement: {
    totalPayable: number;
    totalPaid: number;
    totalDue: number;
    ledger: {
      monthLabel: string;
      attendanceLabel: string;
      payable: number;
      paid: number;
      outstanding: number;
      status: string;
    }[];
    payments: {
      id: string;
      date: string;
      amount: number;
      mode: string;
      description: string;
      status: string;
      month: string | null;
    }[];
  };
  branding?: ReceiptBranding;
};

export async function downloadStaffPayrollReportPdf(
  input: StaffPayrollReportInput,
  action: PdfEmitAction = "download",
) {
  await refreshSessionPdfCredit();
  const { staff, schoolName, payrollMonthLabel, statement, branding } = input;
  const payrollTitle = "Staff Payroll Statement";
  const logo = await loadLogoForPdf(branding?.logoUrl);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const generatedAt = formatNow();
  const displayName = pdfSafe(schoolName || "School");

  doc.setFillColor(...receiptInk().white);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  const periodTop = drawOfficialDocHeader(
    doc,
    pageWidth,
    displayName,
    branding,
    logo,
    payrollTitle,
  );
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().muted);
  doc.text(`Payroll period: ${pdfSafe(payrollMonthLabel)}`, pageWidth / 2, periodTop, {
    align: "center",
  });

  const metaTop = periodTop + 8;
  const leftRows: [string, string][] = [
    ["Employee Name", pdfSafe(staff.name)],
    ["Employee ID", pdfSafe(staff.id)],
    ["Designation", pdfSafe(staff.role || "—")],
    ["Department", pdfSafe(staff.dept || "—")],
    ["Contact", pdfSafe(staff.phone?.trim() || "—")],
  ];
  const leftEnd = drawMetaPairs(doc, leftRows, metaTop, margin, contentWidth * 0.52);

  const rightX = pageWidth - margin;
  doc.setFont(pdfFontName(), "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...receiptInk().muted);
  doc.text(`Generated ${generatedAt}`, rightX, metaTop, { align: "right" });

  const summaryTop = leftEnd + 6;
  const colGap = 4;
  const colW = (contentWidth - colGap * 2) / 3;
  const summaryItems = [
    { label: "Total Payable", value: formatMoneyPdf(statement.totalPayable) },
    { label: "Total Paid", value: formatMoneyPdf(statement.totalPaid) },
    { label: "Total Due", value: formatMoneyPdf(statement.totalDue) },
  ];
  summaryItems.forEach((item, index) => {
    const x = margin + index * (colW + colGap);
    doc.setDrawColor(...receiptInk().line);
    doc.setLineWidth(0.22);
    doc.roundedRect(x, summaryTop, colW, 22, 2, 2, "S");
    doc.setFont(pdfFontName(), "normal");
    doc.setFontSize(8);
    doc.setTextColor(...receiptInk().muted);
    doc.text(item.label.toUpperCase(), x + 4, summaryTop + 6);
    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(12);
    if (index === 2 && statement.totalDue > 0) {
      doc.setTextColor(185, 28, 28);
    } else {
      doc.setTextColor(...receiptInk().ink);
    }
    doc.text(item.value, x + 4, summaryTop + 14.5);
  });

  let tableStart = summaryTop + 28;
  if (statement.ledger.length > 0) {
    autoTable(doc, {
      startY: tableStart,
      margin: { left: margin, right: margin },
      tableWidth: contentWidth,
      head: [["Month", "Attendance", "Payable", "Paid", "Outstanding", "Status"]],
      body: statement.ledger.map((row) => [
        pdfSafe(row.monthLabel),
        pdfSafe(row.attendanceLabel),
        formatAmount(row.payable),
        formatAmount(row.paid),
        formatAmount(row.outstanding),
        pdfSafe(row.status),
      ]),
      theme: "grid",
      styles: {
        fontSize: 8.5,
        cellPadding: { top: 2.8, right: 3, bottom: 2.8, left: 3 },
        lineColor: receiptInk().line,
        lineWidth: 0.18,
        textColor: receiptInk().ink,
        valign: "middle",
      },
      headStyles: {
        fillColor: receiptInk().teal,
        textColor: receiptInk().white,
        fontStyle: "bold",
        fontSize: 8,
      },
      alternateRowStyles: { fillColor: receiptInk().zebra },
      columnStyles: {
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
      },
    });
    tableStart = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  if (statement.payments.length > 0) {
    doc.setFont(pdfFontName(), "bold");
    doc.setFontSize(10);
    doc.setTextColor(...receiptInk().tealDeep);
    doc.text("Salary Payment History", margin, tableStart);
    tableStart += 5;
    autoTable(doc, {
      startY: tableStart,
      margin: { left: margin, right: margin },
      tableWidth: contentWidth,
      head: [["Receipt", "Date", "Description", "Mode", "Status", "Amount"]],
      body: statement.payments.map((row) => [
        pdfSafe(row.id),
        pdfSafe(row.date),
        pdfSafe(row.description),
        pdfSafe(row.mode),
        pdfSafe(row.status),
        formatAmount(row.amount),
      ]),
      theme: "grid",
      styles: {
        fontSize: 8.5,
        cellPadding: { top: 2.8, right: 3, bottom: 2.8, left: 3 },
        lineColor: receiptInk().line,
        textColor: receiptInk().ink,
      },
      headStyles: {
        fillColor: receiptInk().headerTint,
        textColor: receiptInk().tealDeep,
        fontStyle: "bold",
        fontSize: 8,
      },
      alternateRowStyles: { fillColor: receiptInk().zebra },
      columnStyles: {
        5: { halign: "right", fontStyle: "bold" },
      },
    });
    tableStart = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  }

  await drawSealFooter(
    doc,
    pageWidth,
    pageHeight,
    margin,
    tableStart,
    generatedAt,
    displayName,
    `This payroll statement is issued for employee records. For salary queries, contact ${displayName}.`,
    tableStart > pageHeight - margin - 95,
    branding,
    {
      title: "Official Verification",
      subtitle: "Employee payroll statement",
      summaryLines: [
        ["Employee", pdfSafe(staff.name)],
        ["Employee ID", pdfSafe(staff.id)],
        ["Pay Period", pdfSafe(input.payrollMonthLabel)],
        ["Total Due", formatMoneyPdf(statement.totalDue)],
      ],
    },
  );

  emitPdf(
    doc,
    formatDownloadFilename("reports", "pdf", {
      report: "staff-payroll",
      id: staff.id,
      name: staff.name,
      school: schoolName,
      date: todayStamp(),
    }),
    action,
  );
}
