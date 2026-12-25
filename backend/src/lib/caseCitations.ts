// Finds the case citations in a document's text, so a cite check covers every
// one of them instead of the ones a model happened to notice.
//
// Modelled on eyecite (https://github.com/freelawproject/eyecite, Free Law
// Project, BSD-2-Clause) and built on the same reporters-db table. It covers
// full citations ("531 U.S. 98, 99"), hyphenated public-domain citations
// ("2021-NCSC-12") and short forms ("531 U.S. at 99"). It does not resolve
// "id." or "supra". It runs in this process: the draft's text goes nowhere.
import { impossibleCitation } from "./impossibleCitations";
import { REPORTER_ABBREVIATIONS } from "./reporterAbbreviations";

export type CaseCitation = {
  /** Clean "volume reporter page", ready for a citation lookup. */
  citation: string;
  /** Case name printed before the citation, when one could be read. */
  caseName: string | null;
  /** Year in the citation's closing parenthetical. */
  year: string | null;
  /** 1-based pages it appears on, for sources with page markers. */
  pages: number[];
  /** Full citations plus short forms that point at it. */
  occurrences: number;
  /** Westlaw and Lexis numbers, which public case-law databases do not index. */
  commercialDatabase: boolean;
  /** Set when no such volume, page or year can exist (impossibleCitations.ts). */
  impossible?: string;
};

export type CaseCitationReport = {
  citations: CaseCitation[];
  /** Short forms with no full citation to the same volume in the document. */
  unmatchedShortForms: string[];
};

const squash = (value: string) => value.replace(/\s+/g, "");

/** Spelling without spaces -> standard abbreviation; null when it is ambiguous. */
const REPORTERS = new Map<string, string | null>();
let longestReporter = 0;
for (const line of REPORTER_ABBREVIATIONS) {
  const [edition, ...variations] = line.split("|");
  for (const spelling of [edition, ...variations]) {
    const key = squash(spelling);
    const known = REPORTERS.get(key);
    // A standard abbreviation outranks another reporter's variant spelling.
    if (spelling === edition) REPORTERS.set(key, edition);
    else if (known === undefined) REPORTERS.set(key, edition);
    else if (known !== edition && !isEdition(key, known)) REPORTERS.set(key, null);
    longestReporter = Math.max(longestReporter, key.length);
  }
}
function isEdition(key: string, known: string | null) {
  return known !== null && squash(known) === key;
}

const MONTH = /^(?:Jan|Feb|Mar|Apr|May|Jun|June|Jul|July|Aug|Sep|Sept|Oct|Nov|Dec)\.?$/;
const VOLUME = /(?<![\w.$§-])(\d{1,4})(?=\s+[A-Z])/g;
const HYPHENATED = /(?<![\w-])((?:1[89]|20)\d{2})-([A-Z][A-Za-z. ]{0,14}?)-(\d{1,6})(?![\w-])/g;
const AFTER_REPORTER = /^(,?\s+at\s+(?:\*\s?)?|\s+)(\d{1,7}|_{2,})(?![\w%])/;
const PAGE_MARKER = /^\[Page (\d+)\]$/gm;
/** Pin cites and parallel separators between two citations of one case. */
const PARALLEL_GAP = /^(?:,\s*(?:at\s+)?\*?\d+(?:\s*[-–]\s*\d+)?(?:\s*n\.\s*\d+)?)*[,;]?\s*$/;
const NAME_WINDOW = 220;

/** Court codes used in "2021-NCSC-12" citations that reporters-db does not list. */
const PUBLIC_DOMAIN_COURTS = new Set(["NCSC", "NCCOA", "NCBC"]);

type Found = { start: number; end: number; volume: string; reporter: string; page: string; short: boolean };

/** The longest reporter abbreviation starting at `from`, spaces ignored. */
function reporterAt(text: string, from: number): { reporter: string; end: number } | null {
  let key = "";
  let best: { reporter: string; end: number } | null = null;
  for (let i = from; i < text.length && key.length <= longestReporter; i += 1) {
    const char = text[i];
    if (/\s/.test(char)) continue;
    key += char;
    const known = REPORTERS.get(key);
    if (known === undefined) continue;
    if (AFTER_REPORTER.test(text.slice(i + 1, i + 24))) {
      best = { reporter: known ?? text.slice(from, i + 1).replace(/\s+/g, " "), end: i + 1 };
    }
  }
  return best;
}

function findAll(text: string): Found[] {
  const found: Found[] = [];
  let until = 0;
  for (const match of text.matchAll(VOLUME)) {
    if (match.index < until) continue;
    const from = match.index + match[0].length;
    const start = from + /^\s+/.exec(text.slice(from, from + 40))![0].length;
    const reporter = reporterAt(text, start);
    if (!reporter || MONTH.test(text.slice(start, reporter.end))) continue;
    const tail = AFTER_REPORTER.exec(text.slice(reporter.end, reporter.end + 24))!;
    const end = reporter.end + tail[0].length;
    found.push({
      start: match.index, end, volume: match[1], reporter: reporter.reporter,
      page: tail[2], short: /\bat\b/.test(tail[1]),
    });
    until = end;
  }
  for (const match of text.matchAll(HYPHENATED)) {
    const court = squash(match[2]);
    if (!REPORTERS.has(court) && !PUBLIC_DOMAIN_COURTS.has(court)) continue;
    found.push({
      start: match.index, end: match.index + match[0].length,
      volume: match[1], reporter: match[2], page: match[3], short: false,
    });
  }
  return found.sort((a, b) => a.start - b.start);
}

/** "Bush v. Gore" from "... as held in Bush v. Gore, " before a citation. */
function caseNameBefore(text: string, start: number): string | null {
  const before = text.slice(Math.max(0, start - NAME_WINDOW), start)
    .replace(/\[Page \d+\]/g, " ").replace(/[*_]/g, "").replace(/\s+/g, " ");
  if (!/,\s*$/.test(before)) return null;
  const name = before.replace(/,\s*$/, "");
  const word = String.raw`(?:[A-Z][\w.'’&-]*|&|of|the|and|for|ex|rel\.|de|la|d/b/a|\d+)`;
  const versus = new RegExp(
    String.raw`((?:[A-Z][\w.'’&-]*,? )(?:${word},? ){0,12}?)v(?:s)?\. ([A-Z][^;()"“”]{0,110})$`,
  ).exec(name);
  const inRe = /((?:In re|In the Matter of|Matter of|Ex parte|Estate of) [A-Z][^;()"“”]{0,90})$/.exec(name);
  const picked = versus ? `${versus[1].trim()} v. ${versus[2].trim()}` : inRe?.[1];
  // Signals and connecting words that ran into the name.
  return picked
    ?.replace(/^(?:(?:See|Accord|Cf\.|But|Compare|Contra|In|Under|And|Also|E\.g\.),?\s+(?:also,?\s+|generally,?\s+|e\.g\.,?\s+)?)+(?!re\b)/, "")
    .trim() || null;
}

/**
 * What may stand between a citation and its date parenthetical: pin cites and
 * parallel citations. Anything else means the next year is another case's.
 */
const BEFORE_DATE =
  /^(?:,\s*(?:at\s+)?\*?\d+(?:\s*[-–]\s*\*?\d+)?(?:\s*n\.\s*\d+)?|,\s*\d{1,4}(?:\s+[A-Z][A-Za-z.'’ \d]{0,18}?\s+|-[A-Z][A-Za-z. ]{0,14}-)\d{1,7})*\s*\(([^()]{0,60})\)/;
/** Court abbreviations, a month and a day: "(4th Cir. Mar. 3, 2020)". */
const DATE_WORD = /^(?:[A-Z][A-Za-z.'’&]*|\d{1,2}(?:st|nd|rd|th|d)\.?|\d{1,2},)$/;

/** The year of a court-and-date parenthetical, so "(applying § 1983)" is not one. */
function yearAfter(text: string, end: number): string | null {
  const inside = BEFORE_DATE.exec(text.slice(end, end + 200))?.[1].trim().split(/\s+/);
  const year = inside?.pop();
  if (!inside || !year || !/^(?:1[6-9]|20)\d{2}$/.test(year)) return null;
  return inside.every((word) => DATE_WORD.test(word) && word !== "No.") ? year : null;
}

export function extractCaseCitations(text: string): CaseCitationReport {
  const markers = [...text.matchAll(PAGE_MARKER)].map((m) => ({ at: m.index, page: Number(m[1]) }));
  let marker = -1;
  const byKey = new Map<string, CaseCitation>();
  const byVolume = new Map<string, CaseCitation>();
  const unmatched = new Set<string>();
  let previous: { end: number; name: string | null } | null = null;

  for (const cite of findAll(text)) {
    while (marker + 1 < markers.length && markers[marker + 1].at <= cite.start) marker += 1;
    const page = marker >= 0 ? markers[marker].page : null;
    const volumeKey = `${cite.volume} ${cite.reporter}`;
    const note = (entry: CaseCitation) => {
      entry.occurrences += 1;
      if (page !== null && !entry.pages.includes(page)) entry.pages.push(page);
    };
    if (cite.short) {
      const full = byVolume.get(volumeKey);
      if (full) note(full);
      else unmatched.add(text.slice(cite.start, cite.end).replace(/\s+/g, " "));
      previous = null;
      continue;
    }
    const hyphenated = text[cite.start + cite.volume.length] === "-";
    const separator = hyphenated ? "-" : " ";
    const citation = [cite.volume, cite.reporter, cite.page].join(separator);
    const name: string | null = previous && PARALLEL_GAP.test(text.slice(previous.end, cite.start))
      ? previous.name : caseNameBefore(text, cite.start);
    let entry = byKey.get(citation);
    if (!entry) {
      entry = {
        citation, caseName: null, year: null, pages: [], occurrences: 0,
        commercialDatabase: /\b(?:WL|LEXIS)\b/i.test(cite.reporter),
      };
      byKey.set(citation, entry);
    }
    entry.caseName ??= name;
    entry.year ??= yearAfter(text, cite.end);
    note(entry);
    if (!hyphenated && !entry.impossible) {
      const impossible = impossibleCitation(cite.volume, cite.reporter, cite.page, yearAfter(text, cite.end));
      if (impossible) entry.impossible = impossible;
    }
    byVolume.set(volumeKey, entry);
    previous = { end: cite.end, name };
  }
  return { citations: [...byKey.values()], unmatchedShortForms: [...unmatched] };
}
