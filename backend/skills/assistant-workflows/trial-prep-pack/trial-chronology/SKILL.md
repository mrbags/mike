---
name: "trial-chronology"
description: "Builds a case chronology from the documents in the matter: extracts every dated event, merges duplicates into one entry with all its sources, tags each event by how much it matters to the case theory for our side, flags possibly privileged sources, and lists the gaps. Produces a working chronology, and on request a statement-of-facts narrative or a witness-specific timeline. Use when the user asks for a chronology, a timeline, \"what happened when\", or the facts section skeleton for a brief or motion. Every entry cites its source document and the output is a draft for attorney review."
license: "Apache-2.0"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Trial Chronology"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States (Federal), North Carolina"
  adapted-from: "claude-for-legal litigation-legal chronology (Apache-2.0)"
---
# Trial Chronology

Build a chronology of the facts from the documents the user has selected or uploaded in this matter. The chronology is the spine for the statement of facts in a brief, summary judgment papers, deposition outlines, witness preparation and the trial notebook. The output is a working draft for a lawyer to check.

## Step 1: Intake

Confirm these points before extracting. Ask only for what the documents and the conversation do not already answer.

1. **Which side we represent** (plaintiff or defendant) and the parties' names. Significance depends on side.
2. **Case theory in a sentence or two**, and the **pivot fact**: the one fact the case turns on. If the user has no theory yet, build a neutral timeline and say that significance tags will be rough until there is one.
3. **Which documents to use.** Default to every document selected for this workflow. If the user points to a production set, use Bates numbers as the source cite.
4. **Format.** Working chronology (default), statement-of-facts narrative, or a witness-specific timeline for a named person.
5. **Discovery restrictions.** Ask whether any documents came from the other side in discovery. If so, ask whether a protective order limits their use, and note the answer in the header. Do not refuse; record it.

## Step 2: Privilege posture

Matter files often contain privileged material: emails with counsel, work-product memos, drafts. Copying their content into a chronology that is later shared can put privilege at risk. Before extracting, ask the user to pick one:

- **A. Sources already screened.** Extract without privilege flags.
- **B. Mixed or not screened.** Extract everything, and tag each entry `ok` (clearly not privileged: pleadings, filings, letters to or from the other side, public records), `flag` (likely or possibly privileged: anything involving our counsel or prepared for the litigation), or `review` (cannot tell). Anything close goes to `flag`, never `ok`. Missing a privileged document is the mistake that cannot be undone; over-flagging is fixed in review.
- **C. Stop and screen first.**

Record the choice in the header.

## Step 3: Extract events

Read each document and pull out dated events, one line each:

- Communications: "[sender] told [recipient] [substance]"
- Meetings: "[attendees] met about [topic]"
- Decisions: "[person] decided [what]"
- Filings and court events: "[party] filed [document]" / "Court entered [order]"
- Outside events: contract signed, payment made or missed, notice sent, injury, inspection, termination

Rules:

- **Use only the documents.** Do not add events from memory or general knowledge. A fact the user states in the conversation is tagged `[user provided]`. Anything found by web search is tagged `[web search — verify]` and only after the user agrees to look outside the record.
- **Cite every entry** to its document: file name and page, Bates number, deposition page and line, or exhibit number.
- **Quote only what you can see.** Put quotation marks only around words that appear in a document, and cite the page. Otherwise paraphrase without quotation marks.
- **Approximate dates** ("early March 2024", "the week after the inspection") are kept with the uncertainty stated and marked `[VERIFY: date]`.
- **Conflicting accounts.** If two documents disagree about when or whether something happened, keep both entries and flag the conflict. Resolving it is the lawyer's call.
- **Thin coverage.** If a stretch of time or a key person has few or no documents, say so and stop to ask whether there are more sources. Do not fill the gap.

## Step 4: Merge duplicates

The same event often shows up in several documents: a meeting invitation, the notes, and the follow-up email. That is one event with three sources. Merge them into one entry that cites all three.

## Step 5: Tag significance

Tag each event against the case theory, from our side's point of view:

- 🔴 **Key**: part of the pivot fact, or a fact that proves or defeats an element of a claim or defense, starts or stops a limitations period, or shows notice or knowledge.
- 🟡 **Relevant**: context or pattern evidence, supports a secondary argument, or helps us but is open to attack.
- ⚪ **Background**: completes the story but will not be argued.

Be stingy with 🔴. A chronology where everything is key has no key events. When a call is borderline, use the lower tag and add `[ATTORNEY CHECK: borderline significance]`.

Any statement about the law in the chronology (a limitations period, a notice requirement, a deadline) is analysis, not a fact from a document. Tag it with its source: `[user provided]`, `[research tool: <name>]`, `[web search — verify]`, or `[model knowledge — verify]`.

## Output

### Working chronology (default)

```markdown
**Privileged and confidential. Attorney work product. Prepared at the direction of counsel.**

# Chronology: [Case caption]

**Prepared:** [date]  ·  **Side:** [plaintiff / defendant]
**Case theory:** [one or two sentences]  ·  **Pivot fact:** [one sentence]
**Sources:** [N] documents  ·  **Entries:** [N] ([N] 🔴 / [N] 🟡 / [N] ⚪)
**Privilege posture:** [A / B / C]  ·  **Discovery restrictions:** [none / protective order noted]

## Timeline

| Date | Event | Tag | Privilege | Sources |
|---|---|---|---|---|
| YYYY-MM-DD | [one sentence] | 🔴 | [ok / flag / review, posture B only] | [document, page or Bates] |

## Key events

For each 🔴 event:
### [date]: [short title]
- **What happened:** [one line]
- **Why it matters:** [tie to the theory or the element it proves or defeats]
- **Sources:** [list]

## Gaps

- **Periods with no documents:** [date ranges]
- **Expected but missing:** [documents or events you would expect to exist, e.g. "no written response to the March 14 notice"]
- **Conflicts between sources:** [entries that disagree]

## Open markers
[N] VERIFY · [N] ATTORNEY CHECK · [N] CITE NEEDED
```

### Statement-of-facts narrative (on request)

Use only 🔴 and the 🟡 events that carry the story. Write in chronological prose, one paragraph per event or tight cluster of events, with a record cite after every factual sentence, in the form the brief will use (for example "(Smith Dep. 42:3–15; Ex. 12 at 2)"). Under posture B, leave out every `flag` and `review` entry unless the user confirms each one is cleared, and say in a note at the top that you did so.

### Witness timeline (on request)

Keep only events where the named witness sent, received, attended, decided, or is discussed. Add a column for what the witness knew at that date and how we know it. This feeds the Deposition Outline Draft workflow.

### Updating an existing chronology

If the user supplies an earlier chronology, keep its entries, add new events from the new documents, add new sources to existing events, and finish with a short list of what changed.

## North Carolina notes

- Protective orders in state court are entered under N.C. R. Civ. P. 26(c) `[model knowledge — verify]`. Business Court cases also follow the Business Court Rules on confidential filings. Ask before using sealed material in a public filing.
- For a statement of facts in an appellate brief, N.C. R. App. P. 28(b)(5) requires a non-argumentative statement of facts with record or transcript references `[model knowledge — verify]`.

## What this workflow does not do

- Decide which version of a disputed fact is true.
- Make privilege calls. It sorts and flags; a lawyer decides.
- Guarantee completeness. The chronology is only as complete as the documents it was given, and it says what was missing.
- File or share anything. Keep the chronology with the privileged matter files.
