import { UNREADABLE_SOURCES } from "./verifyCitations";
import {
  canonicalWithMap, createQuoteMatcher, quoteCautions, quoteFragments, trimQuoteMarks,
  type Fragment, type QuoteMatch,
} from "./quoteAudit";
import { pagedText, pageRange, pagesOfSpan, type PagedText } from "./recordPages";
import { normalizeWithMap } from "./tools/documentOps";

/**
 * Checks a draft's quotations against the matter's own documents: are these
 * the document's words, and are they on the page the draft cites? The idea is
 * Corpus Open's (https://github.com/teakesdev/corpus-open, Apache-2.0). The
 * matching is the one the case quote audit uses, so a quote is never corrected
 * or shortened to make it pass.
 */

export type RecordQuoteStatus =
  | "exact"
  | "exact_with_omissions_or_alterations"
  | "wording_differs"
  | "not_found"
  | "unchecked";

export type RecordPageCheck =
  | "on_cited_page"
  /** The cited number is printed on the page, though the file counts it differently. */
  | "on_printed_page"
  | "wrong_page"
  | "no_page_cited"
  | "file_has_no_pages";

export type RecordQuoteResult = {
  quote_checked: string;
  status: RecordQuoteStatus;
  cited_page?: string;
  page_check?: RecordPageCheck;
  /** Pages of the file, counted from 1, one entry per place the quote is. */
  found_on_pages?: string[];
  source_excerpt?: string;
  warnings: string[];
};

const MAX_PLACES = 20;
// Footers, footnotes and headers can sit between the two halves of a passage
// that runs over a page break.
const PAGE_EDGE_CHARS = 2_000;
const MIN_BROKEN_QUOTE_WORDS = 6;
const MIN_HALF_WORDS = 2;

const hasWords = (text: string) => /[\p{L}\p{N}]/u.test(text);

type Place = QuoteMatch & {
  pages: number[];
  /** Lines passed over at a page break, for a person to confirm. */
  skipped?: string;
};

/** Every place the quote is, keeping to the best wording found. */
function placesOf(
  match: ReturnType<typeof createQuoteMatcher>, fragments: Fragment[], pages: PagedText["pages"],
): Place[] {
  const places: Place[] = [];
  let from = 0;
  while (places.length < MAX_PLACES) {
    const found = match(fragments, from);
    if (!found || (places.length && found.wording !== places[0].wording)) break;
    places.push({ ...found, pages: pagesOfSpan(pages, found.start, found.end) });
    from = found.start + 1;
  }
  return places;
}

type Normalize = (text: string) => { norm: string; origIdx: number[] };
const SAME_WORDS: Normalize = (text) => {
  const { canon, origIdx } = canonicalWithMap(text);
  return { norm: canon, origIdx };
};
const TOLERANT: Normalize = (text) => normalizeWithMap(text, { stripPunctuation: true });

/** The largest count for which `fits` holds, when fitting n implies fitting n-1. */
function largest(max: number, fits: (count: number) => boolean): number {
  let low = 0;
  let high = max;
  while (low < high) {
    const mid = (low + high + 1) >>> 1;
    if (fits(mid)) low = mid;
    else high = mid - 1;
  }
  return low;
}

type Edge = { at: number; origIdx: number[]; padded: string };
type PageEdges = { tail: Edge; head: Edge }[];

/** The last and first characters of every page, padded so whole words match. */
function pageEdges({ body, pages }: PagedText, normalize: Normalize): PageEdges {
  const edge = (at: number, end: number): Edge => {
    const { norm, origIdx } = normalize(body.slice(at, end));
    return { at, origIdx, padded: ` ${norm} ` };
  };
  return pages.map(({ start, end }) => ({
    tail: edge(Math.max(start, end - PAGE_EDGE_CHARS), end),
    head: edge(start, Math.min(end, start + PAGE_EDGE_CHARS)),
  }));
}

/**
 * A passage split by a page break with a header, footer or footnote between.
 * Only whole lines are passed over, and they are reported: they could also be
 * words of the document that the draft left out.
 */
function acrossPageBreak(
  { body, pages }: PagedText,
  quote: string,
  edgesFor: (normalize: Normalize) => PageEdges,
): Place | null {
  for (const [wording, normalize] of [["same", SAME_WORDS], ["differs", TOLERANT]] as const) {
    const words = normalize(quote).norm.split(" ").filter(Boolean);
    if (words.length < MIN_BROKEN_QUOTE_WORDS) return null;
    const edges = edgesFor(normalize);
    const first = (count: number) => ` ${words.slice(0, count).join(" ")} `;
    const last = (count: number) => ` ${words.slice(words.length - count).join(" ")} `;
    const max = words.length - MIN_HALF_WORDS;
    // The padding shifts a position by one, at each end.
    const span = ({ at, origIdx }: Edge, pos: number, found: string): [number, number] =>
      [at + origIdx[pos], at + origIdx[pos + found.length - 3] + 1];
    for (let i = 0; i + 1 < pages.length; i += 1) {
      const { tail } = edges[i];
      const { head } = edges[i + 1];
      if (!tail.padded.includes(first(MIN_HALF_WORDS))) continue;
      const before = largest(max, (count) => tail.padded.includes(first(count)));
      const after = words.length - before;
      const headPos = head.padded.indexOf(last(after));
      if (headPos < 0) continue;
      const [start, tailEnd] = span(tail, tail.padded.lastIndexOf(first(before)), first(before));
      const [headStart, end] = span(head, headPos, last(after));
      if (!/^[^\S\n]*\n/.test(body.slice(tailEnd, pages[i].end + 1))) continue;
      if (headStart > head.at && !/\n[^\S\n]*$/.test(body.slice(head.at, headStart))) continue;
      const clean = (from: number, to: number) => body.slice(from, to).replace(/\s+/g, " ").trim();
      return {
        wording, start, end, pages: [pages[i].page, pages[i + 1].page],
        skipped: clean(tailEnd, headStart),
        excerpt: `${clean(start, tailEnd)} [page break] ${clean(headStart, end)}`,
      };
    }
  }
  return null;
}

/** Whether a page's first or last lines print `number` as its page number. */
function printsPageNumber(pageText: string, number: number): boolean {
  const lines = pageText.split("\n").map((line) => line.trim()).filter(Boolean);
  return [...lines.slice(0, 3), ...lines.slice(-3)].some((line) => {
    const printed =
      /^[-–—\s]*(?:page\s+|p\.\s*)?(\d{1,6})(?:\s+of\s+\d+)?[-–—\s]*$/i.exec(line) ??
      /\bpage\s+(\d{1,6})(?:\s+of\s+\d+)?$/i.exec(line);
    return !!printed && Number(printed[1]) === number;
  });
}

function checkPage(
  text: PagedText, places: Place[], citedPage: unknown,
): { page_check: RecordPageCheck; warning?: string } {
  if (!text.pages.length) {
    return {
      page_check: "file_has_no_pages",
      warning: "This file has no fixed pages, so the page was not checked. Check it against the filed PDF.",
    };
  }
  const cited = pageRange(citedPage);
  if (!cited) return { page_check: "no_page_cited" };
  const inRange = (page: number) => page >= cited[0] && page <= cited[1];
  if (places.some((place) => place.pages.some(inRange))) {
    // The words can be on the page cited and still run on to the next one.
    const contained = places.some((place) => place.pages.every(inRange));
    return {
      page_check: "on_cited_page",
      ...(contained ? {} : { warning: "The passage continues on a page the cite leaves out." }),
    };
  }
  const printed = places.some((place) => place.pages.some((number) => {
    const page = text.pages.find((candidate) => candidate.page === number)!;
    const content = text.body.slice(page.start, page.end);
    for (let n = cited[0]; n <= Math.min(cited[1], cited[0] + 20); n += 1) {
      if (printsPageNumber(content, n)) return true;
    }
    return false;
  }));
  return printed
    ? {
        page_check: "on_printed_page",
        warning: "The cite matches the number printed on the page, not the page count of the file. Confirm which numbering the draft uses.",
      }
    : {
        page_check: "wrong_page",
        warning: "The words are in the document, but not on the cited page. found_on_pages counts the file's pages from 1; if the draft cites printed, Bates or transcript page numbers, compare with the page itself before calling it an error.",
      };
}

/** One checker per document, so its text is indexed once for all its quotes. */
export function createRecordQuoteChecker(source: string) {
  const text = pagedText(UNREADABLE_SOURCES.has(source) ? "" : source);
  const scanned = text.pages.some((page) => page.scanned);
  const match = createQuoteMatcher(text.body, scanned);
  const readable = hasWords(text.body);
  const blankPages = text.pages
    .filter((page) => !hasWords(text.body.slice(page.start, page.end)))
    .map(({ page }) => page);

  // Built at the first quote that needs them, once per way of matching.
  const edges = new Map<Normalize, PageEdges>();
  const edgesFor = (normalize: Normalize) => {
    const known = edges.get(normalize) ?? pageEdges(text, normalize);
    edges.set(normalize, known);
    return known;
  };

  return (rawQuote: string, citedPage?: unknown): RecordQuoteResult => {
    const quote = trimQuoteMarks(rawQuote);
    const cited = pageRange(citedPage);
    const base = { quote_checked: quote, ...(cited ? { cited_page: String(citedPage).trim() } : {}) };
    if (!readable) {
      return {
        ...base, status: "unchecked",
        warnings: ["No text could be read from this document, so the quote is unchecked, not verified."],
      };
    }
    const { fragments, hasOmissions, hasAlterations } = quoteFragments(quote);
    if (!fragments.length) {
      return { ...base, status: "unchecked", warnings: ["The quote has no words to check."] };
    }
    let places = placesOf(match, fragments, text.pages);
    if (places[0]?.wording !== "same" && fragments.length === 1) {
      const broken = acrossPageBreak(text, quote, edgesFor);
      if (broken && (!places.length || broken.wording === "same")) places = [broken];
    }

    if (!places.length) {
      const blankCited = cited
        ? blankPages.filter((page) => page >= cited[0] && page <= cited[1])
        : [];
      if (blankCited.length) {
        return {
          ...base, status: "unchecked",
          warnings: [`No text could be read from page ${blankCited.join(", ")}, so the quote is unchecked, not verified.`],
        };
      }
      return {
        ...base, status: "not_found",
        warnings: [
          ...(blankPages.length
            ? [`${blankPages.length} page(s) of this document have no readable text, so the quote could be on one of them: ${blankPages.slice(0, 20).join(", ")}.`]
            : []),
          ...(scanned
            ? ["Part of this document was read by text recognition, which makes mistakes. Compare the quote with the page image."]
            : []),
        ],
      };
    }

    const [first] = places;
    const page = checkPage(text, places, citedPage);
    const warnings = quoteCautions(quote, { hasOmissions, hasAlterations });
    if (page.warning) warnings.push(page.warning);
    if (first.wording === "differs") {
      warnings.push("The document has this passage with different words, capitals, punctuation or spelling. Use the document's words (source_excerpt), not the draft's.");
    }
    if (places.some((place) => place.pages.some((number) => text.pages[number - 1]?.scanned))) {
      warnings.push("This page was read by text recognition. Compare the quote with the page image.");
    }
    if (first.skipped !== undefined) {
      warnings.push(`The quote runs over a page break, and these lines between its two halves are not in it: "${first.skipped}". Confirm they are a header, footer or footnote and not words the draft left out.`);
    }
    const edited = hasOmissions || hasAlterations || first.skipped !== undefined;
    return {
      ...base,
      status: first.wording === "differs"
        ? "wording_differs"
        : edited ? "exact_with_omissions_or_alterations" : "exact",
      page_check: page.page_check,
      ...(text.pages.length
        ? { found_on_pages: [...new Set(places.map(({ pages }) =>
            pages.length > 1 ? `${pages[0]}-${pages[pages.length - 1]}` : String(pages[0])))] }
        : {}),
      source_excerpt: first.excerpt,
      warnings,
    };
  };
}

export type DraftQuotation = {
  quote: string;
  /** 1-based page of the draft, when the draft has pages. */
  page?: number;
  /** The text just after the quote, where its citation usually is. */
  followed_by: string;
};

// A straight quote mark opens only where a word starts, so inch marks and
// closing marks do not pair up with the next quotation.
const QUOTATION = /“([^“”]{1,2000})”|(?<![\p{L}\p{N}.,;:!?'’)])"(?=\S)((?:[^"\n]|\n(?!\s*\n)){1,2000})"/gu;
const MIN_QUOTATION_WORDS = 4;
const FOLLOWING_CHARS = 160;

/** Every quotation in a draft, found by its quote marks and not by reading. */
export function listDraftQuotations(source: string): { quotations: DraftQuotation[]; short: number } {
  const { body, pages } = pagedText(source);
  const quotations: DraftQuotation[] = [];
  let short = 0;
  for (const match of body.matchAll(QUOTATION)) {
    const quote = (match[1] ?? match[2]).replace(/\s+/g, " ").trim();
    if (quote.split(" ").length < MIN_QUOTATION_WORDS) {
      short += 1;
      continue;
    }
    const end = match.index + match[0].length;
    const [page] = pagesOfSpan(pages, match.index, end);
    quotations.push({
      quote,
      ...(page ? { page } : {}),
      followed_by: body.slice(end, end + FOLLOWING_CHARS).replace(/\s+/g, " ").trim(),
    });
  }
  return { quotations, short };
}
