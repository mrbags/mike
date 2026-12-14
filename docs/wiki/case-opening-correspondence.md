# Case Opening & Correspondence Pack

> **Pending.** This pack is in review and is not in Cochrane yet. This page
> describes how it will work once it is merged and deployed.

## What it does

The **Case Opening & Correspondence Pack** adds four workflows for the start
of a dispute and the letters that run through it:

| Workflow | Command | Produces |
| --- | --- | --- |
| Case Assessment Memo | `/case-assessment-memo` | A work-product memo for a new matter: parties, a sourced chronology, the controlling contract clauses quoted word for word, issue spotting of claims, counterclaims and defenses element by element, threshold issues (limitations, arbitration, pre-suit notice), damages, deadlines, an evidence list, and a prioritized action list. |
| Pre-Suit Demand Letter | `/pre-suit-demand-letter` | A demand letter with drafting notes: every fact sourced, every claim supported element by element or dropped, damages arithmetic shown, deadlines computed from their triggers, and a checklist to confirm before sending. |
| Client Status Letter | `/client-status-letter` | A plain-language letter or email to the client that keeps what happened, what it means, what we recommend, and what the client must decide in separate sections, with dates and their sources. Also handles requests for documents and routine notices. |
| Opposing Counsel Letter | `/opposing-counsel-letter` | Triage of a letter from the other side, or a draft meet-and-confer, deficiency, settlement or case letter, with a fact ledger and a "no send" list of what the attorney must confirm. |

Each workflow includes North Carolina notes (limitations periods, Chapter 75,
interest, Business Court discovery procedure, the Rules of Professional
Conduct) alongside general US practice.

## How to use it

1. Go to **Workflows → Add-ons**, open the **Case Opening & Correspondence
   Pack**, and **Import** the workflows.
2. Open the matter and start a project chat.
3. Type the command, attach the documents (the client's account, contracts,
   correspondence, invoices, the letter you received), and answer the intake
   questions. Cochrane asks only for what the documents do not already answer.
4. For a new client, run [client intake](client-intake.md) first; the case
   assessment memo picks up from the intake summary.
5. Review the draft. Resolve every `[VERIFY]` and `[model knowledge — verify]`
   marker, check the source on every fact, and work through the "confirm
   before sending" or "no send" list.
6. Enter any confirmed court deadlines in [deadline calendaring](deadline-calendaring.md).

## Tips and limits

- Nothing in this pack sends, signs or files anything. Every letter is a draft
  for an attorney to review and send.
- The demand letter will not set a demand figure on its own. Give it the
  amount the client authorized, or it leaves a placeholder.
- It will not write threats of criminal charges, bar complaints or publicity
  to get paid, even if asked.
- North Carolina notes come from model knowledge and are tagged for
  verification. Check them before relying on them.
- For a discovery dispute, the opposing counsel letter builds the
  meet-and-confer record that a [motion to compel](pre-trial-motions.md) needs.

## Related

- [Client intake and conflict checks](client-intake.md)
- [Pre-trial motions](pre-trial-motions.md)
- [Trial Prep Pack](trial-prep-pack.md)
- [Workflows](workflows.md)
