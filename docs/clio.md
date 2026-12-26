# Clio connector

The optional `clio-mcp` container lets the assistant work with the firm's Clio
Manage account: matters, contacts, notes, tasks, calendar entries, time
entries, expenses and bills, and the list of documents on a matter. It runs
the tools from Oktopeak's MIT-licensed
[clio-mcp](https://github.com/oktopeak/clio-mcp), pinned by version in
`docker/clio-mcp/package.json`.

Each user signs in with their own Clio login, so the assistant sees only what
that person can see in Clio. Mike stores the login encrypted with its other
connector credentials. The container stores nothing.

It does not open the text of a document in Clio, and it cannot upload one. It
never deletes anything.

## Turn it on

1. Sign in to Clio's [developer portal](https://developers.clio.com) and add a
   developer application for the firm. A Clio administrator may have to do
   this.
   - Redirect URI: `https://<your-mike-host>/api/user/mcp-connectors/oauth/callback`,
     exactly as [Redirect URIs](connectors.md#redirect-uris) describes.
   - Permissions: give the application read access to users, matters,
     contacts, documents, notes, tasks, calendars, activities, bills and custom
     fields. Add write access only for what the assistant should be able to
     change. Clio applies the application's permissions to everyone who signs
     in through it.
2. In the compose-root `.env`, set:

   ```bash
   # Comma-separate with any profile already listed, such as courtlistener-mcp.
   COMPOSE_PROFILES=clio-mcp
   # Comma-separate with any origin already listed.
   MCP_TRUSTED_INTERNAL_ORIGINS=http://clio-mcp:3020
   CLIO_MCP_OAUTH_CLIENT_ID=<the application's key>
   CLIO_MCP_OAUTH_CLIENT_SECRET=<the application's secret>
   # us, eu, au or ca: the server the firm signs in to (app.clio.com is us).
   CLIO_REGION=us
   # true removes every tool that changes Clio, for everyone.
   CLIO_READ_ONLY=false
   ```

3. Run `docker compose build clio-mcp`, then `docker compose up -d`, with any
   override files you normally
   use. The container publishes no port.
4. Each user opens **Settings > Connectors > Discover**, clicks **Add** on
   Clio and signs in.

Until step 2 is done, **Add** answers with a setup notice and installs
nothing.

## Read-only

There are three places to stop the assistant changing Clio, from the widest to
the narrowest:

| Where | Who it covers | Effect |
| --- | --- | --- |
| Permissions of the Clio developer application | Everyone | Clio itself refuses the change |
| `CLIO_READ_ONLY=true` in the compose-root `.env`, then `docker compose up -d` | Everyone | The write tools do not exist, and a call to one is refused |
| **Read-only** in the connector's **Manage** dialog | One user, in one workspace | Mike offers that user no write tool |

After changing `CLIO_READ_ONLY`, each user who already has the connector
should refresh its tools in **Manage**. Until they do, the assistant may still
be offered a write tool, but the call fails.

By default none of these is on. The assistant can then create and update
matters, create folders, notes, tasks, calendar entries, time entries,
expenses and custom fields, and complete tasks, but each one waits for the
user's approval of its exact contents
([Write actions and approvals](connectors.md#write-actions-and-approvals)).
A user can turn that approval off for themselves in **Manage**; only the
settings above stop writes for certain.

## How it works

The upstream package has an HTTP mode of its own, but it keeps each Clio login
in memory for one MCP session. Mike opens a new session for every tool call,
so that login would be lost at once. `docker/clio-mcp/server.mjs` hosts the
package's tools instead, without sessions:

- It advertises Clio's own sign-in and token addresses. Mike accepts them only
  if they match the ones pinned for `CLIO_REGION` in
  `backend/src/lib/mcp/providers.ts`, so the client secret goes only to Clio.
- Mike sends the user's Clio access token with each request. When Clio stops
  accepting it, the container answers 401 and Mike refreshes it.
- `upload_document` is left out because it reads a file from the container's
  own disk. `export_audit_log` is left out because the container keeps no log
  file.
- When Clio rate-limits a call, the package retries it. The container stops
  retrying once Mike has given up on the call, so a time entry reported as
  failed is not logged later.

Each call writes one line to the container's output
(`docker compose logs clio-mcp`) with the tool, the Clio user, record ids and
whether it worked. Names, notes, search words and error text are left out.
Mike also records every connector call in `user_mcp_tool_audit_logs`.

What the assistant reads from Clio is sent to the model the user has chosen,
like any other text in a chat.

## Tests

`npm ci && npm test` in `docker/clio-mcp` runs the container's code against a
stand-in Clio. No automated test signs in to a real Clio account. After setup,
check on a real one: add the connector, list open matters, log a short time
entry on a test matter and approve it, then turn on **Read-only** and confirm
the assistant can no longer do that.
