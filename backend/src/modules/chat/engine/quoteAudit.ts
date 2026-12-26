import type { CachedCaseOpinionText } from "./tools/courtlistenerTurnState";
import { createQuoteLocator } from "./verifyCitations";

/**
 * Word-for-word audit of a quotation taken from a draft (the user's or
 * opposing counsel's) against a case's opinion texts.
 *
 * Unlike the assistant's own citation check, nothing here corrects the quote:
 * the result says whether the draft's words are the court's words, and when
 * they are not, shows the court's words beside them. A shorter piece of the
 * quote is never tried on its own, because a fragment matching says nothing
 * about the rest.
 */

export type QuoteAuditStatus =
  | "exact"
  | "exact_with_omissions_or_alterations"
  | "wording_differs"
  | "not_found"
  | "no_opinion_text";

export type OpinionRole =
  | "majority"
  | "lead"
  | "plurality"
  | "combined"
  | "concurrence"
  | "concurrence_in_part_dissent_in_part"
  | "dissent"
  | "other"
  | "unknown";

export type MatchedOpinion = {
  opinion_id: number | null;
  type: string | null;
  role: OpinionRole;
  author: string | null;
  source_excerpt: string;
};

export type QuoteAuditResult = {
  status: QuoteAuditStatus;
  quote_checked: string;
  opinions_checked: number;
  matched_opinions: MatchedOpinion[];
  warnings: string[];
};

export type Boundary = "start" | "omission" | "alteration";
export type Fragment = { text: string; boundary: Boundary };
type Location = { start: number; end: number; excerpt: string };
type Locate = (fragment: string, from: number) => Location | null;

// An alteration replaces a few characters ("[t]he", "[the defendant]"); an
// omission can skip pages of an opinion. Both stay bounded so fragments from
// unrelated passages are never chained into one "match".
const MAX_ALTERATION_GAP_CHARS = 60;
const MAX_OMISSION_GAP_CHARS = 20_000;
const MAX_CHAIN_ATTEMPTS = 64;
const SHORT_QUOTE_WORDS = 4;

const SEPARATOR = /(\.\s?\.\s?\.|…)|(\[[^\]\n]{0,80}\])/g;
const QUOTE_MARKS = /^["'“”‘’]+|["'“”‘’]+$/g;

const STATUS_RANK: Record<QuoteAuditStatus, number> = {
  exact: 4,
  exact_with_omissions_or_alterations: 3,
  wording_differs: 2,
  not_found: 1,
  no_opinion_text: 0,
};

/** CourtListener opinion types ("040dissent", "020lead", ...) as a role. */
export function opinionRole(type: string | null): OpinionRole {
  if (!type) return "unknown";
  const value = type.toLowerCase();
  if (value.includes("concurrenceinpart") || value.includes("dissentinpart")) {
    return "concurrence_in_part_dissent_in_part";
  }
  if (value.includes("dissent")) return "dissent";
  if (value.includes("concurrence")) return "concurrence";
  if (value.includes("plurality")) return "plurality";
  if (value.includes("lead")) return "lead";
  // CourtListener spells this type "015unamimous".
  if (value.includes("unanimous") || value.includes("unamimous")) {
    return "majority";
  }
  if (value.includes("combined")) return "combined";
  return "other";
}

/** Typographic differences that are not differences of wording. */
function canonicalChar(char: string): string {
  if (char === "‘" || char === "’" || char === "ʼ") return "'";
  if (char === "“" || char === "”") return '"';
  if (char === " ") return " ";
  return char;
}

/** Whitespace collapsed and quote marks unified, with a map back to `text`. */
export function canonicalWithMap(text: string): { canon: string; origIdx: number[] } {
  let canon = "";
  const origIdx: number[] = [];
  let inSpace = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = canonicalChar(text[index]);
    if (/\s/.test(char)) {
      if (!inSpace && canon.length > 0) {
        canon += " ";
        origIdx.push(index);
      }
      inSpace = true;
      continue;
    }
    inSpace = false;
    canon += char;
    origIdx.push(index);
  }
  return { canon, origIdx };
}

function canonical(text: string): string {
  return canonicalWithMap(text).canon.trim();
}

/** Split a quote at ellipses and bracketed alterations. */
export function quoteFragments(quote: string): {
  fragments: Fragment[];
  hasOmissions: boolean;
  hasAlterations: boolean;
} {
  const fragments: Fragment[] = [];
  let hasOmissions = false;
  let hasAlterations = false;
  let pending: Boundary = "start";
  let last = 0;
  const push = (text: string) => {
    const trimmed = text.trim();
    if (!/[\p{L}\p{N}]/u.test(trimmed)) return;
    fragments.push({
      text: trimmed,
      boundary: fragments.length === 0 ? "start" : pending,
    });
    pending = "alteration";
  };
  for (const match of quote.matchAll(SEPARATOR)) {
    push(quote.slice(last, match.index));
    if (match[1]) {
      hasOmissions = true;
      pending = "omission";
    } else {
      hasAlterations = true;
      // An omission next to an alteration still allows the larger gap.
      if (pending !== "omission") pending = "alteration";
    }
    last = (match.index ?? 0) + match[0].length;
  }
  push(quote.slice(last));
  // Text joined without any separator never reaches here: a single fragment
  // has boundary "start".
  return { fragments, hasOmissions, hasAlterations };
}

/** Locate every fragment in order, each within its boundary's gap. */
function locateChain(fragments: Fragment[], locate: Locate, start = 0): Location[] | null {
  let attempts = 0;
  const search = (
    index: number,
    from: number,
    previousEnd: number | null,
  ): Location[] | null => {
    if (index === fragments.length) return [];
    const { text, boundary } = fragments[index];
    const maxGap =
      boundary === "omission" ? MAX_OMISSION_GAP_CHARS : MAX_ALTERATION_GAP_CHARS;
    let cursor = from;
    while (attempts < MAX_CHAIN_ATTEMPTS) {
      attempts += 1;
      const location = locate(text, cursor);
      if (!location) return null;
      if (previousEnd !== null && location.start - previousEnd > maxGap) {
        return null;
      }
      const rest = search(index + 1, location.end, location.end);
      if (rest) return [location, ...rest];
      cursor = location.start + 1;
    }
    return null;
  };
  return search(0, start, null);
}

/** Exact wording: only whitespace and curly-versus-straight quotes may differ. */
function exactLocator(source: string): Locate {
  const { canon, origIdx } = canonicalWithMap(source);
  return (fragment, from) => {
    const needle = canonical(fragment);
    if (!needle) return null;
    let low = 0;
    let high = origIdx.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (origIdx[mid] < from) low = mid + 1;
      else high = mid;
    }
    const position = canon.indexOf(needle, low);
    if (position < 0) return null;
    const start = origIdx[position];
    const end = origIdx[position + needle.length - 1] + 1;
    return { start, end, excerpt: source.slice(start, end) };
  };
}

function excerptOf(chain: Location[]): string {
  return chain.map((location) => location.excerpt.replace(/\s+/g, " ").trim()).join(" ... ");
}

export type QuoteMatch = { wording: "same" | "differs"; excerpt: string; start: number; end: number };

/**
 * The quote matcher both audits share, over one source text. Same wording
 * wins; otherwise the passage found by tolerant matching, whose words differ.
 * `from` finds later occurrences.
 */
export function createQuoteMatcher(source: string, scanned = false) {
  const exactLocate = exactLocator(source);
  const tolerantLocate = createQuoteLocator(source, scanned);
  const spanOf = (chain: Location[]) => ({
    excerpt: excerptOf(chain), start: chain[0].start, end: chain[chain.length - 1].end,
  });
  return (fragments: Fragment[], from = 0): QuoteMatch | null => {
    const exact = locateChain(fragments, exactLocate, from);
    if (exact) return { wording: "same", ...spanOf(exact) };
    const tolerant = locateChain(fragments, tolerantLocate, from);
    return tolerant && { wording: "differs", ...spanOf(tolerant) };
  };
}

export const trimQuoteMarks = (quote: string) => quote.trim().replace(QUOTE_MARKS, "").trim();

/** What to read again when a quote omits or alters words, or is very short. */
export function quoteCautions(
  quote: string,
  { hasOmissions, hasAlterations }: { hasOmissions: boolean; hasAlterations: boolean },
): string[] {
  const warnings: string[] = [];
  if (hasOmissions) {
    warnings.push(
      "The quote omits text (ellipsis). Read the omitted words and confirm the omission does not change the meaning.",
    );
  }
  if (hasAlterations) {
    warnings.push(
      "The quote has bracketed alterations. Compare each bracket with the source's words.",
    );
  }
  if (quote.split(/\s+/).filter(Boolean).length < SHORT_QUOTE_WORDS) {
    warnings.push(
      "The quote is very short, so a match says little about context. Read the surrounding passage.",
    );
  }
  return warnings;
}

function auditOpinion(
  opinion: CachedCaseOpinionText,
  fragments: Fragment[],
  edited: boolean,
): { status: QuoteAuditStatus; excerpt: string | null } {
  const match = createQuoteMatcher(opinion.text)(fragments);
  if (!match) return { status: "not_found", excerpt: null };
  if (match.wording === "differs") return { status: "wording_differs", excerpt: match.excerpt };
  return { status: edited ? "exact_with_omissions_or_alterations" : "exact", excerpt: match.excerpt };
}

/**
 * Audit `quote` against the given opinions (all of a case's opinions, or the
 * one the caller named). Reports every opinion that holds the best match, so
 * words found only in a dissent or concurrence are visible as such.
 */
export function auditCaseQuote(
  opinions: CachedCaseOpinionText[],
  rawQuote: string,
): QuoteAuditResult {
  const quote = trimQuoteMarks(rawQuote);
  const withText = opinions.filter((opinion) => opinion.text.trim());
  const warnings: string[] = [];
  const base = {
    quote_checked: quote,
    opinions_checked: withText.length,
  };
  if (!withText.length) {
    return {
      ...base,
      status: "no_opinion_text",
      matched_opinions: [],
      warnings: [
        "No opinion text was available, so this quote is unchecked, not verified.",
      ],
    };
  }

  const { fragments, hasOmissions, hasAlterations } = quoteFragments(quote);
  if (!fragments.length) {
    return {
      ...base,
      status: "not_found",
      matched_opinions: [],
      warnings: ["The quote has no words to check."],
    };
  }

  let best: QuoteAuditStatus = "not_found";
  let matched: MatchedOpinion[] = [];
  for (const opinion of withText) {
    const { status, excerpt } = auditOpinion(
      opinion,
      fragments,
      hasOmissions || hasAlterations,
    );
    if (status === "not_found" || excerpt === null) continue;
    const entry: MatchedOpinion = {
      opinion_id: opinion.opinion_id,
      type: opinion.type,
      role: opinionRole(opinion.type),
      author: opinion.author,
      source_excerpt: excerpt,
    };
    if (STATUS_RANK[status] > STATUS_RANK[best]) {
      best = status;
      matched = [entry];
    } else if (status === best) {
      matched.push(entry);
    }
  }

  warnings.push(...quoteCautions(quote, { hasOmissions, hasAlterations }));
  if (matched.length) {
    const roles = new Set(matched.map((opinion) => opinion.role));
    const separateOnly = [...roles].every(
      (role) =>
        role === "dissent" ||
        role === "concurrence" ||
        role === "concurrence_in_part_dissent_in_part",
    );
    if (separateOnly) {
      warnings.push(
        "These words appear only in a separate opinion (dissent or concurrence), not the opinion of the court.",
      );
    }
    if (roles.has("combined")) {
      warnings.push(
        "CourtListener holds this case as one combined text, which may include concurrences or dissents. Check which opinion the words come from.",
      );
    }
  }
  if (best === "wording_differs") {
    warnings.push(
      "The passage is in the opinion with different wording, capitalisation or punctuation. Use the opinion's words (source_excerpt), not the draft's.",
    );
  }

  return { ...base, status: best, matched_opinions: matched, warnings };
}
