// Flags case citations that cannot exist as written: a volume the reporter never
// reached, a page 0, or a year outside the reporter's run. A made-up citation
// often fails this, and it needs no lookup, so nothing leaves the process.
//
// Adapted from Corpus Open's citescreen.py
// (https://github.com/teakesdev/corpus-open, Apache-2.0), rewritten in
// TypeScript with its reporter table, last checked against its sources on
// 2026-11-10. That file records the source of every row.
//
// A wrong "cannot exist" is worse than a missed one, so an unknown reporter
// gives no answer, and a series still being printed is flagged only past a
// ceiling that grows by at least twice its fastest yearly growth.

type Series = {
  /** Earliest year of the series' opinions, taking the earliest any source gives. */
  first: number;
  /** A closed series: its last year and its last volume. */
  last?: number;
  volumes?: number;
  /** A series still printed: volumes known on `asOf`, and the yearly allowance. */
  known?: number;
  asOf?: string;
  perYear?: number;
};

const TABLE_CHECKED = Date.parse("2026-11-10");
const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;

/** Keyed by the standard abbreviation in reporterAbbreviations.ts. */
export const REPORTER_SERIES: Record<string, Series> = {
  "U.S.": { first: 1754, known: 606, asOf: "2025-07-01", perYear: 12 },
  "S. Ct.": { first: 1882, known: 144, asOf: "2024-07-01", perYear: 3 },
  "L. Ed.": { first: 1754, last: 1956, volumes: 100 },
  "L. Ed. 2d": { first: 1956 },
  "F.": { first: 1880, last: 1924, volumes: 300 },
  "F.2d": { first: 1924, last: 1993, volumes: 999 },
  "F.3d": { first: 1993, last: 2021, volumes: 999 },
  "F.4th": { first: 2021, known: 161, asOf: "2025-11-26", perYear: 90 },
  "F. Supp.": { first: 1932, last: 1998, volumes: 999 },
  "F. Supp. 2d": { first: 1988, last: 2014, volumes: 999 },
  "F. Supp. 3d": { first: 2014, known: 633, asOf: "2023-08-01", perYear: 200 },
  "F. App'x": { first: 2001, last: 2021, volumes: 861 },
  "F.R.D.": { first: 1938 },
  "B.R.": { first: 1979 },
  "A.2d": { first: 1938, last: 2010, volumes: 999 },
  "A.3d": { first: 2010 },
  "N.E.": { first: 1884, last: 1936, volumes: 200 },
  "N.E.2d": { first: 1936, last: 2013, volumes: 999 },
  "N.E.3d": { first: 2012 },
  "N.W.": { first: 1879, last: 1942, volumes: 300 },
  "N.W.2d": { first: 1941, last: 2024, volumes: 999 },
  "P.2d": { first: 1931, last: 2000, volumes: 999 },
  "P.3d": { first: 2000 },
  "S.E.": { first: 1887, last: 1939, volumes: 200 },
  "S.E.2d": { first: 1938 },
  "S.W.": { first: 1886, last: 1928, volumes: 300 },
  "S.W.2d": { first: 1928, last: 1999, volumes: 999 },
  "S.W.3d": { first: 1999 },
  "So.": { first: 1886, last: 1941, volumes: 200 },
  "So. 2d": { first: 1940, last: 2009, volumes: 999 },
  "So. 3d": { first: 2008 },
};

function highestVolume(series: Series, now: number): number | null {
  if (series.volumes !== undefined) return series.volumes;
  if (series.known === undefined) return null;
  const years = Math.max(0, now - Date.parse(series.asOf!)) / YEAR_MS;
  return series.known + Math.floor(series.perYear! * (years + 1));
}

/**
 * Why this citation cannot exist as written, or null when nothing rules it
 * out. `reporter` is the standard abbreviation; `year` is the one in the
 * citation's date parenthetical, when it has one.
 */
export function impossibleCitation(
  volume: string,
  reporter: string,
  page: string,
  year: string | null,
  now = Date.now(),
): string | null {
  const series = Object.hasOwn(REPORTER_SERIES, reporter) ? REPORTER_SERIES[reporter] : undefined;
  if (!series) return null;
  // A clock set in the past must not lower a ceiling.
  const today = Math.max(now, TABLE_CHECKED);
  if (Number(volume) === 0) return `${reporter} has no volume 0.`;
  // A page still blank ("___") is not a number, and is not page 0.
  if (/^0+$/.test(page)) return `${reporter} has no page 0.`;
  const highest = highestVolume(series, today);
  if (highest !== null && Number(volume) > highest) {
    return series.last !== undefined
      ? `${reporter} has no volume ${volume}: the series ended at volume ${series.volumes} in ${series.last}.`
      : `${reporter} has not reached volume ${volume}: it had about ${series.known} volumes in ${series.asOf!.slice(0, 4)}.`;
  }
  if (year === null) return null;
  // One year of margin at each end covers an opinion published late.
  if (Number(year) > new Date(today).getUTCFullYear()) return `The year ${year} has not come yet.`;
  if (Number(year) < series.first - 1) {
    return `${reporter} began in ${series.first}, so a case in it cannot be from ${year}.`;
  }
  if (series.last !== undefined && Number(year) > series.last + 1) {
    return `${reporter} ended in ${series.last}, so a case in it cannot be from ${year}.`;
  }
  return null;
}
