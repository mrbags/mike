# Legal research

## What it does

Cochrane can research the law through several sources, each switched on
separately:

| Source | Covers |
| --- | --- |
| **CourtListener** | US case law: finding opinions, fetching cases, and checking that the citations in an answer are real. Cited cases open in a panel. |
| **CourtListener Dockets** | Federal filings from PACER, judges, oral arguments, what cites a case, and alerts, from Free Law Project's own service. Each attorney signs in with their own CourtListener account. |
| **DingDuff** | Federal and state statutes, regulations, court rules (including North Carolina's), rules of evidence, PACER federal dockets, and a citator for checking whether a case is still good law. |
| **Descrybe Legal Engine** | US case law by concept, citing cases, a case status screen, and quote checks. A paid service: each attorney signs in with their own Descrybe account. |
| **Midpage** | Case law research through Midpage's own service. Each attorney signs in with their own Midpage account (midpage.ai) under **Settings → Connectors → Discover**. |
| **CourtListener dockets & judges** (optional) | Federal dockets from RECAP: docket entries, parties and attorneys of record, judge profiles, and appellate oral arguments. The same kind of data as CourtListener Dockets, run on the firm's own server with one shared token. Available only if the firm's administrator has turned it on. Use one or the other, not both. |
| **Web search** | General web search and reading web pages. |

## How to use it

**Turn on CourtListener**

1. Open **Settings → Connectors → Discover** and choose **CourtListener**.
2. Save your CourtListener API token (free from courtlistener.com), unless
   the firm's organization already supplies one.
3. Keep its switch on under **Installed**.

**Turn on CourtListener Dockets**

1. Open **Settings → Connectors → Discover** and choose **CourtListener
   Dockets**.
2. Click **Add** and sign in with your own CourtListener account.
3. Keep its switch on under **Installed**. Keep the first CourtListener
   connector on as well: it is the one that checks quotes.

**Turn on DingDuff**

1. Open **Settings → Connectors → Discover** and choose **DingDuff**.
2. Click **Add** and sign in with your own DingDuff account (sign up at
   dingduff.com).
3. Keep its switch on under **Installed**.

**Turn on Descrybe Legal Engine**

1. Open **Settings → Connectors → Discover** and choose **Descrybe Legal
   Engine**.
2. Click **Add** and sign in with your own Descrybe account (descrybe.com).
3. Keep its switch on under **Installed**.

**Turn on CourtListener dockets & judges**

1. Ask the firm's Cochrane administrator whether it is enabled. It runs
   alongside Cochrane and has to be switched on at the server.
2. Open **Settings → Connectors** and click **+ Custom**.
3. Enter the address your administrator gives you (normally
   `http://courtlistener-mcp:3010/mcp`), choose no authentication, and save.
4. In a chat, ask for example "Search federal dockets for cases where Acme
   Corp. was a party and list their counsel" or "Give me Judge Smith's
   background and prior positions."

**Turn on web search**

1. Open **Settings → Features → Web Search** and switch it on.
2. Choose how each kind of model searches. The defaults work for Claude and
   OpenAI models.

**Research in a chat**

1. Start an Assistant or project chat.
2. Ask the question with the jurisdiction and posture, for example "Under
   North Carolina law, what is the limitations period for breach of a written
   contract, and when does it start to run? Cite the statute and two recent
   Court of Appeals cases."
3. Open each cited case or statute and read it before relying on it. Ask
   Cochrane to check a case's subsequent history with DingDuff's citator.

## Tips and limits

- Research tools work in Assistant and project chats only, not in tabular
  review or the Word add-in.
- DingDuff is a free outside service for the firm's own use. Your search terms
  go to DingDuff, so avoid putting client names or confidential facts in
  research questions.
- Connectors are per workspace. If research works in Personal but not in the
  firm's workspace, add the connector there too.
- Always verify. A citation Cochrane found is a lead, not an authority, until
  you have read it.
- The dockets & judges source covers federal courts only, and only filings
  someone has already bought from PACER. North Carolina state dockets are not
  included. It uses one firm-wide CourtListener token, so heavy use by one
  person can slow it for everyone.
- To find the cases against a position, or to check every quote in a draft,
  use the [Legal Research Pack](legal-research-pack.md).
- Descrybe Legal Engine is an outside paid service. Like DingDuff, your
  searches go to it, so leave client names and confidential facts out.

## Related

- [Connectors](connectors.md)
- [Assistant chat](assistant-chat.md)
- [Pre-trial motions](pre-trial-motions.md)
- [Legal Research Pack](legal-research-pack.md)
