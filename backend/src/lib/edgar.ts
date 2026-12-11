// SEC EDGAR company lookup, for business-client intake and conflict checks.
//
// Adapted from stella's business-registries EDGAR client
// (https://github.com/stella/stella, packages/business-registries/src/edgar,
// Copyright the stella authors, Apache-2.0; see CREDITS.md). Changes: merged
// into one module with plain fetch instead of stella's registry HTTP layer,
// added a name/ticker search over the SEC's company_tickers.json, and kept
// the state of incorporation and links to each filing.
//
// The SEC requires every request to identify its caller with a User-Agent of
// the form "<App name> <contact email>"; anonymous or generic agents get 403
// and risk the host being blocked. The deployment provides it through
// EDGAR_USER_AGENT, and the lookup is offered only when it is set.
// See https://www.sec.gov/os/accessing-edgar-data.

const SUBMISSIONS_BASE = "https://data.sec.gov/submissions";
const TICKERS_URL = "https://www.sec.gov/files/company_tickers.json";
const ARCHIVES_BASE = "https://www.sec.gov/Archives/edgar/data";
const BROWSE_URL = "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=";

const REQUEST_TIMEOUT_MS = 15_000;
const TICKERS_TTL_MS = 24 * 60 * 60 * 1000;
const RECENT_FILINGS_LIMIT = 10;
const SEARCH_LIMIT = 10;
/** A filer whose latest filing is older than this needs a closer look. */
const STALE_FILING_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export class EdgarError extends Error {
  constructor(
    message: string,
    readonly kind: "not_configured" | "invalid_input" | "upstream",
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "EdgarError";
  }
}

export type EdgarFetch = (url: string, init: RequestInit) => Promise<Response>;

export type EdgarOptions = {
  userAgent?: string | null;
  fetch?: EdgarFetch;
  signal?: AbortSignal;
  now?: number;
};

/** The configured User-Agent, or null when the lookup is not set up. */
export function edgarUserAgent(): string | null {
  const value = process.env.EDGAR_USER_AGENT?.trim();
  return value ? value : null;
}

export function edgarConfigured(): boolean {
  return edgarUserAgent() !== null;
}

// ---------------------------------------------------------------------------
// CIK handling (from stella's validation.ts)
// ---------------------------------------------------------------------------
// A CIK is a 1-10 digit number with no checksum. The submissions endpoint
// wants it zero-padded to 10 digits; elsewhere the zeros are dropped.

export function normalizeCik(input: string): string {
  const digits = input
    .trim()
    .replace(/^cik#?/iu, "")
    .replace(/\s/gu, "")
    .replace(/^0+/u, "");
  return digits.length === 0 ? "0" : digits;
}

export function validateCik(input: string): boolean {
  const normalized = normalizeCik(input);
  return /^\d{1,10}$/u.test(normalized) && normalized !== "0";
}

export function padCik(input: string): string {
  return normalizeCik(input).padStart(10, "0");
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

type RawAddress = {
  street1?: string | null;
  street2?: string | null;
  city?: string | null;
  stateOrCountry?: string | null;
  stateOrCountryDescription?: string | null;
  zipCode?: string | null;
  country?: string | null;
};

type RawRecentFilings = {
  accessionNumber?: string[];
  filingDate?: string[];
  reportDate?: string[];
  form?: string[];
  primaryDocument?: string[];
  primaryDocDescription?: string[];
};

type RawSubmission = {
  cik: string;
  name: string;
  entityType?: string;
  sic?: string;
  sicDescription?: string;
  tickers?: string[];
  exchanges?: string[];
  ein?: string;
  fiscalYearEnd?: string;
  stateOfIncorporation?: string;
  stateOfIncorporationDescription?: string;
  phone?: string;
  website?: string;
  addresses?: { mailing?: RawAddress; business?: RawAddress };
  formerNames?: Array<{ name: string; from?: string | null; to?: string | null }>;
  filings?: { recent?: RawRecentFilings };
};

export type EdgarFiling = {
  form: string;
  filingDate: string;
  reportDate: string | null;
  description: string | null;
  url: string | null;
};

export type EdgarCompany = {
  cik: string;
  name: string;
  entityType: string | null;
  industry: string | null;
  sicCode: string | null;
  tickers: string[];
  exchanges: string[];
  ein: string | null;
  stateOfIncorporation: string | null;
  fiscalYearEnd: string | null;
  phone: string | null;
  businessAddress: string | null;
  mailingAddress: string | null;
  formerNames: Array<{ name: string; from: string | null; to: string | null }>;
  recentFilings: EdgarFiling[];
  /**
   * "active": an operating company that filed in the last year. "stale": its
   * latest filing is over a year old, which calls for a closer look but does
   * not prove it was delisted or dissolved. "unknown": nothing to judge by.
   */
  status: "active" | "stale" | "unknown";
  edgarUrl: string;
};

export type EdgarSearchMatch = { cik: string; name: string; ticker: string };

// ---------------------------------------------------------------------------
// Parsing (from stella's parse.ts)
// ---------------------------------------------------------------------------

function trimToNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function formatAddress(raw: RawAddress | undefined): string | null {
  if (!raw) return null;
  const parts = [
    [trimToNull(raw.street1), trimToNull(raw.street2)].filter(Boolean).join(", "),
    trimToNull(raw.city),
    [
      trimToNull(raw.stateOrCountryDescription) ?? trimToNull(raw.stateOrCountry),
      trimToNull(raw.zipCode),
    ]
      .filter(Boolean)
      .join(" "),
    trimToNull(raw.country),
  ].filter((part): part is string => !!part);
  return parts.length ? parts.join(", ") : null;
}

function filingUrl(cik: string, accession: string, document: string | null) {
  if (!document) return null;
  return `${ARCHIVES_BASE}/${normalizeCik(cik)}/${accession.replace(/-/g, "")}/${encodeURIComponent(document)}`;
}

// `filings.recent` is a structure of arrays: entry i of every column is one
// filing. Columns can be shorter when a field is uniformly empty.
function parseRecentFilings(cik: string, raw: RawRecentFilings | undefined) {
  const filings: EdgarFiling[] = [];
  const accessions = raw?.accessionNumber ?? [];
  for (let i = 0; i < accessions.length && filings.length < RECENT_FILINGS_LIMIT; i += 1) {
    const accession = accessions[i];
    const form = raw?.form?.[i];
    const filingDate = raw?.filingDate?.[i];
    if (!accession || !form || !filingDate) continue;
    filings.push({
      form,
      filingDate,
      reportDate: trimToNull(raw?.reportDate?.[i]),
      description: trimToNull(raw?.primaryDocDescription?.[i]),
      url: filingUrl(cik, accession, trimToNull(raw?.primaryDocument?.[i])),
    });
  }
  return filings;
}

function deriveStatus(
  entityType: string | undefined,
  filings: EdgarFiling[],
  now: number,
): EdgarCompany["status"] {
  const latest = filings[0];
  if (!latest) return "unknown";
  const filedAt = Date.parse(`${latest.filingDate}T00:00:00Z`);
  if (Number.isNaN(filedAt)) return "unknown";
  if (now - filedAt > STALE_FILING_AGE_MS) return "stale";
  return entityType === "operating" ? "active" : "unknown";
}

function isRawSubmission(value: unknown): value is RawSubmission {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.cik === "string" && typeof record.name === "string";
}

export function parseSubmission(raw: RawSubmission, now = Date.now()): EdgarCompany {
  const recentFilings = parseRecentFilings(raw.cik, raw.filings?.recent);
  return {
    cik: normalizeCik(raw.cik),
    name: raw.name,
    entityType: trimToNull(raw.entityType),
    industry: trimToNull(raw.sicDescription),
    sicCode: trimToNull(raw.sic),
    tickers: (raw.tickers ?? []).filter((t) => typeof t === "string"),
    exchanges: (raw.exchanges ?? []).filter((e) => typeof e === "string"),
    ein: trimToNull(raw.ein),
    stateOfIncorporation:
      trimToNull(raw.stateOfIncorporationDescription) ??
      trimToNull(raw.stateOfIncorporation),
    fiscalYearEnd: trimToNull(raw.fiscalYearEnd),
    phone: trimToNull(raw.phone),
    businessAddress: formatAddress(raw.addresses?.business),
    mailingAddress: formatAddress(raw.addresses?.mailing),
    formerNames: (raw.formerNames ?? [])
      .filter((former) => typeof former?.name === "string")
      .map((former) => ({
        name: former.name,
        from: trimToNull(former.from),
        to: trimToNull(former.to),
      })),
    recentFilings,
    status: deriveStatus(raw.entityType, recentFilings, now),
    edgarUrl: `${BROWSE_URL}${padCik(raw.cik)}`,
  };
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

async function edgarGet(url: string, options: EdgarOptions): Promise<unknown | null> {
  const userAgent = options.userAgent ?? edgarUserAgent();
  if (!userAgent?.trim()) {
    throw new EdgarError(
      "SEC EDGAR lookup is not set up on this server (EDGAR_USER_AGENT is missing).",
      "not_configured",
    );
  }
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));
  let response: Response;
  try {
    response = await doFetch(url, {
      headers: { "User-Agent": userAgent, Accept: "application/json" },
      signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)])
        : AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new EdgarError("SEC EDGAR could not be reached.", "upstream", { cause: error });
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new EdgarError(
      response.status === 403
        ? "SEC EDGAR refused the request (check EDGAR_USER_AGENT)."
        : response.status === 429
          ? "SEC EDGAR is rate-limiting requests. Try again shortly."
          : `SEC EDGAR returned an error (${response.status}).`,
      "upstream",
    );
  }
  try {
    return await response.json();
  } catch (error) {
    throw new EdgarError("SEC EDGAR returned an unreadable response.", "upstream", {
      cause: error,
    });
  }
}

/**
 * The full record for one SEC filer, or null when the CIK was never
 * registered.
 */
export async function lookupEdgarCompany(
  cik: string,
  options: EdgarOptions = {},
): Promise<EdgarCompany | null> {
  if (!validateCik(cik)) {
    throw new EdgarError(`"${cik.slice(0, 20)}" is not a valid SEC CIK number.`, "invalid_input");
  }
  const raw = await edgarGet(`${SUBMISSIONS_BASE}/CIK${padCik(cik)}.json`, options);
  if (raw === null) return null;
  if (!isRawSubmission(raw)) {
    throw new EdgarError("SEC EDGAR returned an unexpected response.", "upstream");
  }
  return parseSubmission(raw, options.now);
}

type TickerRow = { cik_str: number | string; ticker: string; title: string };

let tickerCache: { loadedAt: number; rows: EdgarSearchMatch[] } | null = null;

/** Test hook: forget the cached ticker list. */
export function resetEdgarCache(): void {
  tickerCache = null;
}

async function loadTickers(options: EdgarOptions): Promise<EdgarSearchMatch[]> {
  const now = options.now ?? Date.now();
  if (tickerCache && now - tickerCache.loadedAt < TICKERS_TTL_MS) return tickerCache.rows;
  const raw = await edgarGet(TICKERS_URL, options);
  if (!raw || typeof raw !== "object") {
    throw new EdgarError("SEC EDGAR returned an unexpected company list.", "upstream");
  }
  const rows = Object.values(raw as Record<string, TickerRow>)
    .filter(
      (row) =>
        row &&
        (typeof row.cik_str === "number" || typeof row.cik_str === "string") &&
        typeof row.ticker === "string" &&
        typeof row.title === "string",
    )
    .map((row) => ({ cik: String(row.cik_str), name: row.title, ticker: row.ticker }));
  tickerCache = { loadedAt: now, rows };
  return rows;
}

const NAME_NOISE = new Set(["inc", "corp", "corporation", "co", "company", "llc", "ltd", "plc", "the", "holdings", "group", "lp"]);

function nameTokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((token) => token && !NAME_NOISE.has(token));
}

/**
 * SEC filers that match a company name or ticker. Covers companies with a
 * listed ticker (the SEC's company_tickers.json); a private filer without
 * one is found by its CIK through `lookupEdgarCompany`.
 */
export async function searchEdgarCompanies(
  query: string,
  options: EdgarOptions = {},
): Promise<EdgarSearchMatch[]> {
  const trimmed = query.trim();
  if (!trimmed) throw new EdgarError("Give a company name or ticker to search for.", "invalid_input");
  if (validateCik(trimmed) && /^(cik)?#?\s*\d+$/i.test(trimmed)) {
    const company = await lookupEdgarCompany(trimmed, options);
    return company
      ? [{ cik: company.cik, name: company.name, ticker: company.tickers[0] ?? "" }]
      : [];
  }
  const rows = await loadTickers(options);
  const upper = trimmed.toUpperCase();
  // A ticker names one company exactly; no need to guess from the name.
  const byTicker = rows.find((row) => row.ticker.toUpperCase() === upper);
  if (byTicker) return [byTicker];
  const wanted = nameTokens(trimmed);
  const scored: Array<{ row: EdgarSearchMatch; score: number }> = [];
  for (const row of rows) {
    let score = 0;
    if (wanted.length) {
      const have = nameTokens(row.name);
      if (wanted.every((token) => have.some((word) => word.startsWith(token)))) {
        score = 50 - Math.min(have.length - wanted.length, 40);
        if (have.join(" ") === wanted.join(" ")) score += 30;
      }
    }
    if (score > 0) scored.push({ row, score });
  }
  // One entry per company: a filer with several share classes has several tickers.
  const seen = new Set<string>();
  return scored
    .sort((a, b) => b.score - a.score)
    .map(({ row }) => row)
    .filter((row) => (seen.has(row.cik) ? false : (seen.add(row.cik), true)))
    .slice(0, SEARCH_LIMIT);
}
