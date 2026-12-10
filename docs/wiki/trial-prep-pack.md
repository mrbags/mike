# Trial Prep Pack

> **Pending.** This pack is in review and is not in Cochrane yet. This page
> describes how it will work once it is merged and deployed.

## What it does

The **Trial Prep Pack** adds three trial-preparation workflows and a
first-pass privilege review table:

| Workflow | Command | Produces |
| --- | --- | --- |
| Trial Chronology | `/trial-chronology` | A dated chronology from the matter's documents, duplicates merged, each event tagged against the case theory, with a gap list. Can also produce a statement-of-facts narrative or a witness timeline. |
| Deposition Outline Draft | `/deposition-outline-draft` | An outline set by the witness's posture (adverse, friendly, neutral, 30(b)(6)), with topics, an exhibit list and an impeachment table with exact cites. |
| Element Proof Chart | `/element-proof-chart` | An element-by-element map of the evidence with gaps by phase, plus an audit mode for the other side's summary judgment brief. Includes North Carolina starting elements for contract, negligence, Chapter 75 and fraud. |
| Privilege Review (First Pass) | Tabular workflow | One row per withheld document: date, author, recipients, lawyer involvement, third parties, protection claimed, a first-pass call, a question for the attorney, and a draft log description. |

## How to use it

1. Go to **Workflows → Add-ons**, open the **Trial Prep Pack**, and
   **Import** the workflows.
2. For the three assistant workflows, open the matter, start a project chat,
   type the command, attach the relevant documents, and answer the intake
   questions.
3. For privilege review, start a [tabular review](tabular-review.md) from the
   **Privilege Review (First Pass)** workflow and add the documents being withheld.
4. Review every output. Resolve `[VERIFY]` markers, and check the source tag
   on every authority.

## Tips and limits

- The privilege review is first pass only. It is built to flag close calls
  rather than clear them, so expect more rows for the attorney.
- North Carolina elements come from model knowledge and are tagged for
  verification. Spot-check them before relying on them.
- The deposition workflow never drafts witness testimony.

## Related

- [Pre-trial motions](pre-trial-motions.md)
- [Workflows](workflows.md)
- [Tabular review](tabular-review.md)
