import { OCR_NOTICE } from "../../../lib/extraction/ocr";

/**
 * A document's extracted text as pages. PDF text carries a "[Page N]" line
 * before each page; other files have none and come back unpaginated.
 *
 * `body` is the document's own words: the page lines and the notices Mike adds
 * are left out, so a passage that runs over a page break is still one passage.
 */
export type PagedText = {
  body: string;
  /** Ascending; empty for a file without page markers. */
  pages: { page: number; start: number; end: number; scanned: boolean }[];
};

const PAGE_LINE = /^\[Page (\d+)\][^\S\n]*$/gm;
const NO_TEXT_NOTICE = /^\[[^\]\n]*(?:no text layer|Text recognition \(OCR\))[^\]\n]*\]\s*/;

/** Page markers in order. A line that breaks the sequence is document content. */
function pageMarkers(text: string) {
  const markers: { page: number; at: number; textAt: number }[] = [];
  for (const match of text.matchAll(PAGE_LINE)) {
    const page = Number(match[1]);
    if (page !== (markers.at(-1)?.page ?? 0) + 1) continue;
    markers.push({ page, at: match.index, textAt: match.index + match[0].length });
  }
  return markers;
}

export function pagedText(text: string): PagedText {
  const markers = pageMarkers(text);
  if (!markers.length) {
    let body = text;
    while (NO_TEXT_NOTICE.test(body)) body = body.replace(NO_TEXT_NOTICE, "");
    return { body, pages: [] };
  }
  let body = "";
  const pages: PagedText["pages"] = [];
  markers.forEach(({ page, textAt }, index) => {
    let content = text.slice(textAt, markers[index + 1]?.at ?? text.length).trim();
    const scanned = content.startsWith(OCR_NOTICE);
    if (scanned) content = content.slice(OCR_NOTICE.length).trim();
    if (body) body += "\n";
    const start = body.length;
    body += content;
    pages.push({ page, start, end: body.length, scanned });
  });
  return { body, pages };
}

/** The pages that the span [start, end) of `body` touches. */
export function pagesOfSpan(pages: PagedText["pages"], start: number, end: number): number[] {
  return pages.filter((page) => page.start < end && page.end > start).map(({ page }) => page);
}

/** "3" or "41-42" as [first, last]; null when there is no usable page. */
export function pageRange(value: unknown): [number, number] | null {
  const match = /^\s*(\d{1,6})(?:\s*[-–]\s*(\d{1,6}))?\s*$/.exec(
    typeof value === "number" || typeof value === "string" ? String(value) : "",
  );
  if (!match) return null;
  const first = Number(match[1]);
  const last = Number(match[2] ?? match[1]);
  return first >= 1 && last >= first ? [first, last] : null;
}

export const formatPages = (pages: number[]) =>
  pages.length > 1 ? `${pages[0]}-${pages[pages.length - 1]}` : String(pages[0]);
