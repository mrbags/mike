---
name: "deposition-outline-draft"
description: "Drafts a deposition outline for one witness from the case documents and the case theory: sets the question style by witness posture (adverse, friendly, neutral, or a Rule 30(b)(6) designee), orders topics from background to good facts, bad facts and the pivot-fact sequence, ties every question to an exhibit, and collects impeachment material with exact quotes and pinpoints. Use when the user asks for depo prep, a deposition outline, questions for a witness, or a 30(b)(6) outline. Every quote and cite is checked against the record or marked for verification, and the output is a draft for attorney review."
license: "Apache-2.0"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Deposition Outline Draft"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States (Federal), North Carolina"
  adapted-from: "claude-for-legal litigation-legal deposition-prep (Apache-2.0)"
---
# Deposition Outline Draft

Build a deposition outline for one witness from the documents in the matter and the case theory. The outline is a map the lawyer uses in the room: background, then lock in the good facts, then confront the bad ones, then box in the fact the case turns on.

## Step 1: Intake

Ask only for what the documents and the conversation do not already answer.

1. **The witness**: name, role, and relationship to the parties and the events.
2. **Why we are taking this deposition**: the one or two things we need from this witness. If the witness can establish or defeat the pivot fact, that sequence is the centerpiece.
3. **Side and case theory**: who we represent, the theory in a sentence or two, and the pivot fact. If a chronology from the Trial Chronology workflow is available, use it.
4. **Court and rules**: federal or state court, the judge, any time limit (seven hours in one day under Fed. R. Civ. P. 30(d)(1), unless changed by stipulation or order `[model knowledge — verify]`), and any standing order or case-management order on depositions.
5. **Discovery restrictions**: whether any documents came from the other side under a protective order. Note any limits on showing them to the witness.

## Step 2: Witness posture

The question form depends on who the witness is. Decide before writing a single question.

- **Adverse or hostile**: cross-examination style. Short, leading, one fact per question. Build the box.
- **Friendly or our own witness**: usually we are preparing them, not examining them. Offer instead a preparation outline: topics the other side will cover, the documents they will be shown, and open questions to rehearse. Do not script answers.
- **Neutral third party**: open questions to get the story, then closed questions to pin down the specifics.
- **Organizational designee** (Fed. R. Civ. P. 30(b)(6); N.C. R. Civ. P. 30(b)(6) in state court `[model knowledge — verify]`): work from the notice's topic list. For each topic, note what the designee should know, the documents that show the entity's position, and questions that test whether the entity prepared the witness. Keep the line between the witness's personal knowledge and the entity's knowledge clear.

## Step 3: Pull the witness's documents

From the documents selected for this workflow, collect:

- Documents the witness wrote, sent, or received
- Documents that mention the witness by name
- Meetings or calls the witness attended
- Prior testimony, declarations, affidavits, or discovery responses the witness signed

Sort them by date and mark the hot documents, the ones that matter most to the theory. If an important period or person has no documents, say so and ask whether there are more before going on.

## Step 4: Build the topics

Pick the three or four topics that matter. A four-hour deposition cannot cover everything, and an outline that tries makes the lawyer skim. If the record really is deep, say so and mark which sections to cut if time runs short.

Order:

1. **Background**: role, tenure, duties, reporting lines, how the witness dealt with the key people. Lock in the uncontroversial facts before the witness is on guard.
2. **Good facts**: facts that help us that this witness can establish, each tied to a document.
3. **Bad facts**: facts against us the witness will be asked about anyway. Get the witness's account on our terms, and know how they are likely to explain the bad documents.
4. **The pivot-fact sequence**: the tightest section. Each question establishes one fact. For an adverse witness every question should call for a yes or no.
5. **Impeachment, held in reserve**: prior inconsistent statements and contradicting documents, used only if the witness strays.

Also include the standard closing questions: whether the witness reviewed documents to prepare (and which), who they met with, and whether they have given all the answers they can.

## Record fidelity

- **Quotes must be exact.** Put quotation marks only around words you can see in a document or transcript, and give the page and line or Bates number. If you cannot find the exact words, paraphrase without quotation marks and mark it `[VERIFY exact quote — record cite pending]`. An invented prior statement destroys the impeachment the moment the witness denies it.
- **Pinpoints must support the whole point.** If an impeachment point says the witness said X, Y and Z, the cite has to show all three. Otherwise split the cite.
- **Source tags on every rule or case**: `[user provided]`, `[research tool: <name>]`, `[web search — verify]`, or `[model knowledge — verify]`.
- **Do not write testimony.** For our own witnesses and for declarations, prepare questions that draw out what the witness actually remembers. Never draft answers for a witness to adopt.

## Output

```markdown
**Privileged and confidential. Attorney work product. Prepared at the direction of counsel.**

# Deposition Outline: [Witness name]

**Case:** [caption]  ·  **Date:** [deposition date]  ·  **Time limit:** [hours, and the rule or order]
**Witness:** [role and relationship to the case]
**Posture:** [adverse / friendly / neutral / organizational designee], which sets the question form
**Goal:** [one sentence]  ·  **Theory tie-in:** [one sentence]
**Rules checked:** [rule cites with source tags]

## I. Background
[Questions]

## II. [Good-fact topic]
**Goal:** [the admission we want]
**Documents:** [Exhibit / Bates: description and why it matters]
**Questions:** [sequence building to the admission]

## III. [Bad-fact topic]
[Same structure]

## IV. [Pivot-fact sequence]
[Tightest section. One fact per question.]

## V. Impeachment (use if needed)
| Expected answer | Prior statement or document | Exact cite |
|---|---|---|

## VI. Closing questions

## Exhibit list
| # | Bates / file | Description | Section |
|---|---|---|---|

## Notes for the attorney
- [Calls to make in the room, sections to drop if time runs short, likely objections]
- **Open markers:** [N] VERIFY · [N] CITE NEEDED · [N] UNCERTAIN

**Cite check before the deposition.** The rules and authorities in this outline were produced with AI assistance. Check each one against its source. Citations tagged "verify" are the most likely to be wrong.
```

## North Carolina notes

- Depositions in state court follow N.C. R. Civ. P. 26 and 30 to 32 `[model knowledge — verify]`. Check the case-management order and, in the Business Court, the Business Court Rules for any limit on the number or length of depositions.
- Use of a deposition at trial is governed by N.C. R. Civ. P. 32 `[model knowledge — verify]`. If the witness may be unavailable at trial, consider whether this should be a trial-preservation deposition and adjust the outline.

## What this workflow does not do

- Take the deposition or decide follow-up questions in the room.
- Predict what the witness will say. It prepares for likely answers.
- Write a witness's testimony, declaration, or affidavit.
