# Third-party services

This page lists outside services this deployment is wired to that have terms
of their own. Read it before offering the app to anyone outside the firm, for
example selling or licensing it to other firms or hosting it for them.

## Before selling or sharing outside the firm

**This deployment is for the firm's own use only for now.** If it is ever sold,
licensed or hosted for other firms, work through this list first.

| Service | Where it is wired in | What to do before selling |
| --- | --- | --- |
| DingDuff | Discover preset in `frontend/src/app/components/settings/connectorPresets.ts` and its icon in `frontend/src/app/(pages)/settings/connectors/page.tsx` | Remove the preset and its icon, or replace it with a research feature of our own (see below). |
| Descrybe Legal Engine | Discover preset in `frontend/src/app/components/settings/connectorPresets.ts` and its icon in `frontend/src/app/(pages)/settings/connectors/page.tsx`; named as an optional source in the Legal Research Pack workflows | Check Descrybe's terms for resale or hosting for other firms, or remove the preset (see below). |

## DingDuff

[DingDuff](https://github.com/DingDuff/dingduff-public) is a free, hosted
legal-research MCP server at `https://app.dingduff.com/mcp/`. It adds what the
built-in CourtListener connector does not cover: federal and all-state
statutes, regulations, court rules (including North Carolina's), rules of
evidence, PACER federal dockets, and a citator for checking whether a case is
still good law.

It was added on 2026-12-09 as a **Discover** preset under **Settings >
Connectors**. Each attorney clicks **Add** and signs in with their own
DingDuff account (sign up at <https://dingduff.com>). No code in this
repository calls DingDuff directly, and none of DingDuff's skills are copied
here.

### Why it must go before the app is sold

- DingDuff is offered to individual licensed attorneys under its own
  [Terms of Service](https://dingduff.com/terms). Offering it to other firms as
  part of a product we sell is not something those terms grant us.
- DingDuff's skills are under the DingDuff Skills License 1.0, which allows
  use and changes inside the firm but allows redistribution only on a
  noncommercial basis. They must not be bundled into a version of this app
  that is sold.
- It is free with no uptime promise, so a paid product should not depend on it.

### Options when the time comes

1. **Remove it.** Delete the `DingDuff` entry from `CONNECTOR_PRESETS`, the
   `DingDuff` branch in `ConnectorBrandIcon`, the DingDuff test in
   `frontend/src/app/(pages)/settings/connectors/page.test.tsx`, and the
   mention in `docs/connectors.md`. Existing users' connections keep working
   as custom connectors until they delete them.
2. **Build a similar feature of our own.** Extend the existing CourtListener
   integration (`backend/src/modules/chat/engine/tools/courtlistenerTools.ts`)
   with statute, court-rule and docket search from public sources, and write
   our own "good law" check and issue-analysis workflows. Write these fresh
   rather than adapting DingDuff's skills, so the result is ours to license.
3. **Get permission.** Ask DingDuff for a commercial or reseller arrangement in
   writing and keep it with the firm's records.

### Using it safely meanwhile

Searches leave the firm and go to DingDuff's servers. Search with legal
questions and citations, not client names or confidential facts. DingDuff's
[Privacy Policy](https://dingduff.com/privacy) covers what it logs.

## Descrybe Legal Engine

[Descrybe Legal Engine](https://descrybe.com) is a paid, hosted US case-law
research MCP server at `https://mcp.descrybe.com/mcp`. It adds what the
built-in CourtListener tools do not: case search by concept, citing-case
lookups, a case status screen, and its own quote check.

It was added on 2026-12-12 as a **Discover** preset under **Settings >
Connectors**. Each attorney clicks **Add** and signs in with their own
Descrybe account and subscription; the firm holds no Descrybe credential.
No code in this repository calls Descrybe directly. The Legal Research Pack
workflows use its tools when an attorney has connected it and work without it.

The workflow text in the Legal Research Pack is adapted from Descrybe's
Apache-2.0 [workflow repository](https://github.com/descrybe-com/descrybe-legal-research-workflows),
credited in `CREDITS.md`. That license covers the workflow text only, not
access to the hosted service, which is under Descrybe's
[Terms of Service](https://descrybe.com/legal/terms).

### Before selling or sharing outside the firm

- Confirm Descrybe's terms allow listing its connector in a product offered
  to other firms. If not, remove the `Descrybe Legal Engine` preset, its
  branch in `ConnectorBrandIcon`, its test in
  `frontend/src/app/(pages)/settings/connectors/page.test.tsx`, and its rows in
  `docs/connectors.md` and `docs/wiki/legal-research.md`.
- The adapted workflow text may be redistributed under Apache-2.0 as long as
  the credit stays.

### Using it safely meanwhile

Searches and quotes leave the firm and go to Descrybe's servers. Search with
legal questions and citations, not client names or confidential facts.
Descrybe's [Privacy Policy](https://descrybe.com/legal/privacy) covers what it
keeps.
