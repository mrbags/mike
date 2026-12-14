---
name: "client-status-letter"
description: "Drafts a letter or email to the client: a matter status update, a report on a ruling or other event with the decision the client now needs to make, a request for documents or information, or a routine notice (we filed it, the hearing moved, here is what happens next). Separates what happened (sourced to the record) from the firm's analysis, recommendations and the decisions only the client can make; states deadlines with their source; writes in plain language at the client's level; and keeps privileged strategy, other clients' information and unverified numbers out. Use when the user asks for a client letter, client update, status report, or a letter asking the client for something. The output is a draft for attorney review; nothing is sent."
license: "Apache-2.0"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Client Status Letter"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States, North Carolina"
  adapted-from: "LegalQuants lq-plugin-oss legalquants-litigation client-update (Apache-2.0)"
---
# Client Status Letter

Draft a letter or email to the client that tells them what happened, what it means, what we recommend, and what they need to decide or do, in that order and with those layers kept visibly separate. Clients act on these letters, and a later dispute about what the client was told often turns on them. Every development traces to the record, every date has a source, and nothing is softened or inflated. The output is a draft for the attorney to review and send.

## Step 1: The brief

Use what the matter already holds and ask at most three questions, only about gaps that would change the letter:

1. **Who will read it** and what they should do after reading: note it, decide something, send something, or appear somewhere. Is the reader the client, an in-house lawyer, a business person, an insurer, or a family member the client has authorized?
2. **What period and which sources** the update covers: since the last update, or since a specific event. Ask for the last update if there was one.
3. **Type of letter:**
   - **Status update:** where things stand, what changed, what is next.
   - **Event report and decision:** a ruling, offer, deadline or setback, and the decision it forces.
   - **Request:** documents, information, signatures or availability the firm needs from the client.
   - **Routine notice:** something was filed, scheduled, moved or received.

Record the assumptions you made about anything not answered, and continue.

Do not infer who may receive the letter from an email address or a copied recipient. If someone other than the client will read it (a parent company, insurer, family member, accountant), flag that sharing privileged advice with a third party may waive privilege, and ask the attorney to confirm.

## Step 2: Build the record before writing

List each development since the last update, with its source and date:

| # | What happened | Date | Source (document, docket entry, email) | Status |
|---|---|---|---|---|

Status is `confirmed` (the source shows it), `reported` (someone said so; not yet in a document), `disputed`, or `not established`. Keep adverse developments in the list. A client letter that leaves out bad news is the one that causes the malpractice claim.

If nothing material changed, say so plainly and still report the upcoming dates and open items.

## Step 3: Separate the four layers

| Layer | What goes in it | What it must not do |
|---|---|---|
| **What happened** | Developments from the record, with dates. | Present an inference or a hope as a fact. |
| **What it means** | The firm's analysis: effect on the case, options, risks. Qualified where uncertain. | Replace the record, or state a probability nobody calculated. |
| **What we recommend** | The proposed action, why, the trade-off, cost and timing. | Read as though the client already agreed. |
| **What we need from you** | Decisions only the client can make, and information or documents needed, each with a date. | Treat silence as consent. |

Decisions only the client can make include whether to settle and on what terms, whether to appeal, whether to waive a jury, whether to testify in a criminal matter, and any change in the scope or cost of the engagement. Present the options fairly, with the recommendation clearly labeled as a recommendation.

## Step 4: Dates, money and risk

- **Dates:** each deadline or hearing with its source (court order, rule, statute, contract, or internal target) and what happens if it is missed. If a date is not established by a document, write "date not yet set" or `[VERIFY]`; never estimate a court date.
- **Money:** keep fees and costs to date, the fee estimate, settlement offers and demands, and damages exposure separate. Do not combine them or present a client's own estimate as established. Use exact figures from the source.
- **Risk:** describe it in plain language with the reasons ("the judge has granted similar motions before, but our facts differ because ..."). Do not invent percentages. If the attorney supplies a range, use it and attribute it.

## Step 5: Write it for the reader

- Plain language. Short sentences. Define any legal term the first time ("a motion to dismiss, which asks the judge to end the case without a trial").
- Lead with the most important thing: the decision needed, the bad news, or the deadline.
- Match length to the reader: a one-paragraph email for a routine notice; a structured letter with headings for a status update or decision.
- Calm and direct. No legalese, no false reassurance, no blame.
- Leave out the firm's internal strategy notes, other clients' information, and anything the client does not need to act on. Say in the cover note what you left out and why, so the attorney can decide.

## Output

```markdown
**Draft for attorney review. Not sent.**
**Privileged and confidential: attorney-client communication.**

To: [client contact]  ·  From: [attorney]  ·  Date: [date]
Re: [Matter name] — [Status update / Decision needed by DATE / Request for documents / Notice]

[One or two sentences: the headline and anything the client must do, with the date.]

## What has happened
[Developments since the last update, each with its date.]

## What this means
[Analysis, clearly the firm's view, with the reasons.]

## What we recommend
[Recommendation, trade-offs, cost and timing.]

## What we need from you
- [Decision or item] — by [date] — [why it matters]

## What happens next
| Date | Event | Source |
|---|---|---|

[Closing: how to reach the attorney with questions.]
```

For a short routine notice, collapse this into a few sentences that still say what happened, what happens next, and whether the client needs to do anything.

**Cover note for the attorney** (not part of the letter):

- **Source list:** each development → its source.
- **Assumptions** made about the brief.
- **Left out on purpose** and why (internal strategy, unverified numbers, third-party sensitivity).
- **Check before sending:** recipients and privilege, every date against its source, every figure against the billing or settlement record, and that the recommendation and the client's options are fairly stated.

## Requests for documents or information

When the letter asks the client for something, list each item with a description the client will recognize ("your emails with Acme from January to March 2025, including attachments"), why it is needed, the date it is needed by, and how to send it securely. If litigation is pending or reasonably anticipated, remind the client not to delete, edit or discard anything related to the dispute, including texts and social media, and that this applies even to material that seems unhelpful.

## North Carolina notes

All entries are `[model knowledge — verify]` until checked against the current Rules of Professional Conduct.

- **Duty to communicate:** North Carolina Rule of Professional Conduct 1.4 requires keeping the client reasonably informed, promptly informing them of decisions requiring their consent, and explaining matters enough for informed decisions. A settlement offer generally must be communicated promptly.
- **Decisions reserved to the client:** Rule 1.2(a), including whether to settle.
- **Fees:** if the letter reports or changes fees, check the engagement agreement and Rule 1.5, and route any change in the fee arrangement through the attorney.

## What this workflow does not do

- Send the letter or choose its recipients.
- Make or accept a settlement offer, or speak for the client.
- Give a probability of winning that no one has calculated.
- Replace the attorney's judgment about what the client should be told.
