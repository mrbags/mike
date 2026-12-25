# Connectors

## What it does

Connectors let Cochrane use other services on your behalf: read and create
files in Google Drive, search and draft in Gmail, read and add Google
Calendar events, and work with Slack, Notion, Airtable, Linear and others.
Research services ([CourtListener, DingDuff, Descrybe and
Midpage](legal-research.md)) and [Clio](clio.md) are added the same way. Anything that sends, edits or deletes needs your approval of
the exact contents first.

## How to use it

**Add a connector**

1. Open **Settings → Connectors**.
2. Under **Discover**, find the service and click **Add**.
3. Sign in to the service in the window that opens and grant access. Google
   services start read-only; allowing writes is a separate step.
4. The connector moves to **Installed** with an on/off switch.

**Manage a connector**

1. Under **Installed**, click **Manage** on the connector.
2. Turn individual tools on or off, set it to **Read-only**, choose whether
   writes need your approval, or remove the connection.
3. For Google Drive, choose **Add files from Google Drive** to pick the files
   Cochrane may read. Cochrane only sees files it created or files you picked.

**Use a connector in a chat**

Ask for it plainly, for example "Find the engagement letter for Smith in my
Drive and summarize the fee terms" or "Put the hearing on my calendar for
March 3 at 10am." When Cochrane wants to send, change or delete something,
it shows you the exact action; approve or decline it.

**Add a custom server**

Choose **+ Custom** to add any remote MCP server by URL, if the firm has one.

## Tips and limits

- Connectors are per workspace and private to you. Add them again in the
  firm's workspace if you set them up in Personal.
- Google Calendar needs edit permission for
  [Deadline calendaring](deadline-calendaring.md) to add deadlines.
- Only connect services the firm has approved for client data.

## Related

- [Legal research](legal-research.md)
- [Deadline calendaring](deadline-calendaring.md)
- [Settings](settings.md)
