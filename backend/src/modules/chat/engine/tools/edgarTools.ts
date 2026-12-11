// SEC EDGAR company lookup for the assistant: who a business client or
// counterparty is, where it is incorporated, its officers' filings and its
// recent SEC filings. Offered only when the deployment has set
// EDGAR_USER_AGENT (see lib/edgar.ts).
import {
  EdgarError,
  edgarConfigured,
  lookupEdgarCompany,
  searchEdgarCompanies,
  type EdgarOptions,
} from "../../../../lib/edgar";

export const EDGAR_TOOL_NAME = "sec_edgar_lookup";

export const EDGAR_TOOL = {
  type: "function",
  function: {
    name: EDGAR_TOOL_NAME,
    description:
      "Look up a US company in the SEC's EDGAR database: legal name, CIK, state of incorporation, business address, industry, tickers, former names and its most recent SEC filings with links. Use it for business-client intake, conflict checks and due diligence on public companies and other SEC filers. Pass `query` (a company name or ticker) to find matching filers, then `cik` to get one company's full record. Companies that have never filed with the SEC (most small private businesses) are not in EDGAR; check the state's business registry for those.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Company name or stock ticker to search for, e.g. \"Duke Energy\" or \"DUK\".",
        },
        cik: {
          type: "string",
          description: "SEC Central Index Key of one company, from an earlier search, e.g. \"1326160\".",
        },
      },
    },
  },
} as const;

/** The tool, when this deployment can use it. */
export function edgarTools(): Array<typeof EDGAR_TOOL> {
  return edgarConfigured() ? [EDGAR_TOOL] : [];
}

/** Run one call; always returns the JSON text the model reads. */
export async function runEdgarTool(
  args: Record<string, unknown>,
  options: EdgarOptions = {},
): Promise<string> {
  const cik = typeof args.cik === "string" || typeof args.cik === "number" ? String(args.cik) : "";
  const query = typeof args.query === "string" ? args.query.slice(0, 200) : "";
  try {
    if (cik) {
      const company = await lookupEdgarCompany(cik, options);
      return JSON.stringify(
        company ?? { error: `No SEC filer has CIK ${cik}.` },
      );
    }
    const matches = await searchEdgarCompanies(query, options);
    if (matches.length === 0)
      return JSON.stringify({
        matches: [],
        note: "No SEC filer with a listed ticker matches. Private companies that never filed with the SEC are not in EDGAR; if you know the CIK, look it up directly.",
      });
    if (matches.length === 1) {
      const company = await lookupEdgarCompany(matches[0].cik, options);
      return JSON.stringify({ matches, company });
    }
    return JSON.stringify({ matches });
  } catch (error) {
    if (error instanceof EdgarError) return JSON.stringify({ error: error.message });
    throw error;
  }
}
