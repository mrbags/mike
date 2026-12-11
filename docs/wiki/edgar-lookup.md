# SEC EDGAR company lookup

## What it does

Cochrane can look up a company in the SEC's EDGAR database while you chat. For
any company that files with the SEC it returns:

- the exact legal name and SEC Central Index Key (CIK),
- the state of incorporation, business address, phone and industry,
- stock tickers and exchanges,
- former names, with the dates they were used,
- the ten most recent SEC filings, with links to each document,
- whether the company has filed in the last year.

Use it when opening a matter for a business client, for conflict checks
against a counterparty, or for quick due diligence on a public company.

## How to use it

1. Open an Assistant or project chat (it also works in the Word add-in).
2. Ask for the company by name or ticker, for example "Look up Duke Energy on
   SEC EDGAR and summarize what we need for client intake: legal name, state
   of incorporation, principal office and the latest 10-K."
3. If several companies match, Cochrane lists them; tell it which one, or give
   the CIK.
4. Open the filing links to read the source documents, and copy the details
   you need into the intake form or matter notes.

## Tips and limits

- **Only SEC filers are in EDGAR.** Most small and private businesses (an LLC
  that never raised money publicly, for example) are not. For those, search
  the NC Secretary of State's business registry instead.
- **Name search covers companies with a stock ticker.** A private SEC filer
  without a ticker can still be found by its CIK, which you can get from
  sec.gov.
- **"Hasn't filed in a year" is a flag, not a finding.** It does not prove the
  company was delisted or dissolved; check the filings.
- With [Redact client details](stella-anonymize.md) on, the lookup still
  works: Cochrane restores the company's name before asking the SEC. The
  model's summary may be thinner, since it sees the company only as a
  placeholder.
- **Administrators:** the SEC requires every request to identify the caller.
  The lookup appears only after the server's `EDGAR_USER_AGENT` setting is set
  to the firm's name and a contact email, for example
  `Example Law PLLC it@example.com`.

## Related

- [Legal research](legal-research.md)
- [Projects (matters)](projects.md)
- [Assistant chat](assistant-chat.md)
