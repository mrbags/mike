import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  EdgarError,
  lookupEdgarCompany,
  normalizeCik,
  padCik,
  resetEdgarCache,
  searchEdgarCompanies,
  validateCik,
} from "../edgar";
import { runEdgarTool } from "../../modules/chat/engine/tools/edgarTools";

const NOW = Date.parse("2026-12-10T00:00:00Z");

const SUBMISSION = {
  cik: "1326160",
  name: "Duke Energy CORP",
  entityType: "operating",
  sic: "4931",
  sicDescription: "Electric & Other Services Combined",
  tickers: ["DUK", "DUK-PA"],
  exchanges: ["NYSE", "NYSE"],
  ein: "201813385",
  fiscalYearEnd: "1231",
  stateOfIncorporation: "DE",
  stateOfIncorporationDescription: "DE",
  phone: "704-382-3853",
  addresses: {
    business: {
      street1: "526 South Church Street",
      street2: null,
      city: "Charlotte",
      stateOrCountry: "NC",
      stateOrCountryDescription: "NC",
      zipCode: "28202",
    },
  },
  formerNames: [{ name: "DUKE ENERGY HOLDING CORP", from: "2005-05-03", to: "2006-04-03" }],
  filings: {
    recent: {
      accessionNumber: ["0001326160-26-000123", "0001326160-26-000100"],
      filingDate: ["2026-11-04", "2026-08-05"],
      reportDate: ["2026-09-30", "2026-06-30"],
      form: ["10-Q", "10-Q"],
      primaryDocument: ["duk-20260930.htm", "duk-20260630.htm"],
      primaryDocDescription: ["10-Q", "10-Q"],
    },
  },
};

const TICKERS = {
  "0": { cik_str: 1326160, ticker: "DUK", title: "Duke Energy CORP" },
  "1": { cik_str: 1326160, ticker: "DUK-PA", title: "Duke Energy CORP" },
  "2": { cik_str: 320193, ticker: "AAPL", title: "Apple Inc." },
  "3": { cik_str: 1000001, ticker: "DUKR", title: "Duke Realty Holdings Inc" },
};

function fakeFetch(routes: Record<string, unknown>) {
  return vi.fn(async (url: string, init: RequestInit) => {
    expect((init.headers as Record<string, string>)["User-Agent"]).toBe(
      "Test Firm admin@example.com",
    );
    if (!(url in routes)) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify(routes[url]), { status: 200 });
  });
}

const options = (fetch: ReturnType<typeof fakeFetch>) => ({
  userAgent: "Test Firm admin@example.com",
  fetch,
  now: NOW,
});

beforeEach(() => resetEdgarCache());

describe("CIK handling", () => {
  it("normalizes, validates and pads", () => {
    expect(normalizeCik(" CIK#0000320193 ")).toBe("320193");
    expect(padCik("320193")).toBe("0000320193");
    expect(validateCik("0")).toBe(false);
    expect(validateCik("12345678901")).toBe(false);
    expect(validateCik("abc")).toBe(false);
  });
});

describe("lookupEdgarCompany", () => {
  it("parses a filer's record", async () => {
    const fetch = fakeFetch({
      "https://data.sec.gov/submissions/CIK0001326160.json": SUBMISSION,
    });
    const company = await lookupEdgarCompany("1326160", options(fetch));
    expect(company).toMatchObject({
      cik: "1326160",
      name: "Duke Energy CORP",
      industry: "Electric & Other Services Combined",
      stateOfIncorporation: "DE",
      businessAddress: "526 South Church Street, Charlotte, NC 28202",
      status: "active",
      edgarUrl: "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001326160",
    });
    expect(company?.recentFilings[0]).toEqual({
      form: "10-Q",
      filingDate: "2026-11-04",
      reportDate: "2026-09-30",
      description: "10-Q",
      url: "https://www.sec.gov/Archives/edgar/data/1326160/000132616026000123/duk-20260930.htm",
    });
  });

  it("marks a filer with no filing in a year as stale", async () => {
    const fetch = fakeFetch({
      "https://data.sec.gov/submissions/CIK0001326160.json": {
        ...SUBMISSION,
        filings: { recent: { ...SUBMISSION.filings.recent, filingDate: ["2024-01-02", "2023-01-02"] } },
      },
    });
    expect((await lookupEdgarCompany("1326160", options(fetch)))?.status).toBe("stale");
  });

  it("returns null for an unknown CIK and rejects a malformed one", async () => {
    const fetch = fakeFetch({});
    await expect(lookupEdgarCompany("999", options(fetch))).resolves.toBeNull();
    await expect(lookupEdgarCompany("not-a-cik", options(fetch))).rejects.toBeInstanceOf(EdgarError);
  });

  it("refuses to call the SEC without a User-Agent", async () => {
    const fetch = fakeFetch({});
    await expect(
      lookupEdgarCompany("320193", { userAgent: "", fetch }),
    ).rejects.toMatchObject({ kind: "not_configured" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("explains a 403 from the SEC", async () => {
    const fetch = vi.fn(async () => new Response("", { status: 403 }));
    await expect(
      lookupEdgarCompany("320193", { userAgent: "x y@z.com", fetch }),
    ).rejects.toThrow("EDGAR_USER_AGENT");
  });
});

describe("searchEdgarCompanies", () => {
  it("finds by ticker and by name, one entry per company", async () => {
    const fetch = fakeFetch({ "https://www.sec.gov/files/company_tickers.json": TICKERS });
    expect(await searchEdgarCompanies("aapl", options(fetch))).toEqual([
      { cik: "320193", name: "Apple Inc.", ticker: "AAPL" },
    ]);
    const duke = await searchEdgarCompanies("Duke Energy", options(fetch));
    expect(duke).toEqual([{ cik: "1326160", name: "Duke Energy CORP", ticker: "DUK" }]);
    expect((await searchEdgarCompanies("duke", options(fetch))).map((m) => m.cik)).toEqual([
      "1326160",
      "1000001",
    ]);
    // The list is fetched once and cached.
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("sec_edgar_lookup tool", () => {
  it("returns the full record when a search has one match", async () => {
    const fetch = fakeFetch({
      "https://www.sec.gov/files/company_tickers.json": TICKERS,
      "https://data.sec.gov/submissions/CIK0001326160.json": SUBMISSION,
    });
    const result = JSON.parse(await runEdgarTool({ query: "DUK" }, options(fetch)));
    expect(result.matches).toHaveLength(1);
    expect(result.company.name).toBe("Duke Energy CORP");
  });

  it("reports lookup problems to the model instead of throwing", async () => {
    const result = JSON.parse(
      await runEdgarTool({ cik: "320193" }, { userAgent: "", fetch: vi.fn() }),
    );
    expect(result.error).toMatch(/not set up/);
  });
});
