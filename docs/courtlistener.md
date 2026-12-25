# CourtListener integration

Mike can use CourtListener for US case-law citation verification, case fetching,
targeted opinion search, and case-law panels in assistant responses.

## Enable live access

CourtListener is a connector, and like every connector it is per workspace
(see [Connectors](connectors.md#workspace-availability)). A user adds it from
**Settings > Connectors > Discover > CourtListener** by saving their own API
token for the selected workspace; Mike stores it encrypted in
`user_courtlistener_connections`, separately for Personal and each
organization. An organization can also hold a token for its members, which
its admins save with its other API keys; it takes precedence over a member's
own token in that organization. A member's token for an organization is a
connector they set up in that workspace, so it is still used there even though
their personal model-provider keys never are. There is no deployment-wide
token: `COURTLISTENER_API_TOKEN` is no longer read from `backend/.env`.

Once added, CourtListener appears under **Installed**. Its switch turns case-law
research on or off for that workspace, and **Manage** replaces or deletes the
user's own token. The assistant is given the CourtListener tools in assistant
and project chats only while the workspace's switch is on and the connector is
installed there. Tabular review and the Word add-in do not offer it. Opening a
cited case uses the token of the workspace the citation came from.

The `20261022_01_workspace_connectors.sql` migration copies each user's
existing token and switch to Personal and to every team organization they
belong to, so research keeps working where it worked before.

Fresh databases created from `backend/schema.sql` already include the required
CourtListener tables. Existing deployments must apply the matching dated
migration from `backend/migrations/` before enabling the integration.

Live requests remain subject to CourtListener's API limits.

## Optional bulk data

Set `COURTLISTENER_BULK_DATA_ENABLED=true` to make Mike try local Supabase and
R2 data before falling back to CourtListener's API. CourtListener is then
installed for every user without a token, and while it is switched on its
**Manage** dialog reads "Bulk data installed and in use". Switched off without
a token of the user's own, it moves back to **Discover**, where **Add** turns
it on again (as it does when the organization supplies the token). A user's
own token still adds the live API fallback and opinion search, and keeps the
connector under **Installed** while it is off:

- Citation metadata is read from `public.courtlistener_citation_index`.
- Case-cluster metadata is read from
  `public.courtlistener_opinion_cluster_index`.
- Cached opinion JSON is read from
  `courtlistener/opinions/by-cluster/{clusterId}/{opinionId}.json` in R2.

If bulk data has not been imported, leave
`COURTLISTENER_BULK_DATA_ENABLED=false`. Live CourtListener tools still work
with a user's or organization's token.

## Citation inventory

With the case-law tools the assistant also gets `list_case_citations`, which
finds every full case citation in a document by pattern matching, so a cite
check does not depend on the model noticing each one. It runs inside the
backend (`backend/src/lib/caseCitations.ts`): the draft is not sent anywhere,
and only the clean citations go to CourtListener. The reporter table is
generated from Free Law Project's reporters-db; refresh it with
`backend/scripts/generate-reporters.mjs`.

A citation that cannot exist as written (a volume the reporter never reached, a
page 0, a year outside the reporter's run) comes back with an `impossible`
reason before any lookup. The table is in
`backend/src/lib/impossibleCitations.ts`. It covers the federal reporters and
West's regional ones, gives no answer for any other, and gives way to a
CourtListener match.

## Quotations from the record

`list_quotations` and `check_record_quotes` need no connector and are offered in
every chat. The first lists a draft's quotations by their quotation marks. The
second checks quotations against one of the matter's documents: same words,
different words, or not there, and whether they are on the cited page. Pages
are the PDF's own, counted from 1; Word files have none, so only the words are
checked. See `backend/src/modules/chat/engine/recordQuotes.ts`.

## Optional: dockets, judges and alerts (official MCP server)

Free Law Project hosts its own MCP server at `https://mcp.courtlistener.com/`.
It is listed as **CourtListener Dockets** under **Settings > Connectors >
Discover** and adds PACER filings, judges, oral arguments, the citation network
and alerts. Each user signs in with their own CourtListener account and uses
that account's rate limit. It is a separate connector from the built-in
CourtListener one, which is still what verifies quotes and opens cited cases in
the panel.

It covers what the container below does without a shared token or anything to
run. Use one or the other: with both on, the assistant sees two sets of the
same tools.

## Optional: dockets, judges and oral arguments (MCP container)

Mike's built-in CourtListener tools cover case law. The optional
`courtlistener-mcp` Compose service runs the Apache-2.0
[CourtListener MCP server](https://github.com/cyanheads/courtlistener-mcp-server)
next to the backend and adds RECAP federal docket search, docket entries,
parties and attorneys of record, judge profiles and financial disclosures,
and appellate oral arguments. RECAP covers federal courts only, and only
filings someone has already bought from PACER.

Unlike the built-in connector, this server calls CourtListener with one
deployment-wide token, so every user who adds it shares that token's rate
limits. Run it only where that is acceptable, such as a single firm.

1. In the compose-root `.env`, set:

   ```bash
   COMPOSE_PROFILES=courtlistener-mcp
   COURTLISTENER_MCP_API_TOKEN=<a CourtListener API token>
   MCP_TRUSTED_INTERNAL_ORIGINS=http://courtlistener-mcp:3010
   # Optional: raise these to match the token's CourtListener tier.
   # COURTLISTENER_MCP_RATE_LIMIT_PER_MINUTE=5
   # COURTLISTENER_MCP_RATE_LIMIT_PER_HOUR=50
   ```

2. Run `docker compose up -d` (with any override files you normally use).
   The container publishes no port; only the Compose network reaches it.
   `MCP_TRUSTED_INTERNAL_ORIGINS` lets MCP connectors, and nothing else in
   the backend, reach that one origin over plain HTTP past the
   private-address guard.
3. Each user adds it from **Settings > Connectors > + Custom** with the URL
   `http://courtlistener-mcp:3010/mcp` and no authentication.

## Troubleshooting

If tools report a missing token, add CourtListener with a token under
**Settings > Connectors**. A token in `backend/.env` is ignored.

If bulk lookup does not return local results, confirm that:

- `COURTLISTENER_BULK_DATA_ENABLED=true`;
- both CourtListener index tables contain data; and
- opinion JSON exists beneath `courtlistener/opinions/by-cluster/` in R2.

Mike falls back to the live API when local bulk data is unavailable and the
user or their organization has saved a token.
