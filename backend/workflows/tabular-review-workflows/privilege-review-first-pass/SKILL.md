---
name: "privilege-review-first-pass"
description: "First-pass privilege review of documents being withheld or considered for withholding in discovery, one row per document: captures the fields a privilege log needs (date, author, recipients, document type), identifies lawyers and third parties, sorts each document into privileged, privileged but flagged for an attorney's decision, or recommended for production, states the open question for every flagged document, and drafts a log description that does not reveal privileged content. Use when the user asks to review documents for privilege, build or check a privilege log, or prepare a withheld-documents list. It never makes the close calls; an attorney decides every flagged row."
license: "Apache-2.0"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Privilege Review (First Pass)"
  mike-type: "tabular"
  practice: "Litigation"
  jurisdictions: "United States (Federal), North Carolina"
  adapted-from: "claude-for-legal litigation-legal privilege-log-review (Apache-2.0)"
---
# Privilege Review (First Pass)

Review each document for attorney-client privilege and work-product protection and sort it so the attorney's time goes to the hard calls. This is a first pass. An attorney reviews every flagged row and every recommendation before anything is withheld, produced, or logged.

## Rules for every row

- **Never make a close call.** If the purpose is mixed legal and business, a third party's role is unclear, litigation was only arguably anticipated, or the document was later shared, keep the privilege designation and flag it. Wrongly producing a privileged document can waive privilege and may not be recoverable; over-flagging is fixed in review.
- **Recommend production only when it is clear**: no lawyer involved at all, a lawyer merely copied on a business communication, a third party copied who is plainly outside the privilege, or an attachment that is not privileged on its own, such as a sales spreadsheet attached to an email to counsel. Facts are not privileged; communications about them can be.
- **Attachments** are reviewed on their own, separately from the email that carries them.
- **Log descriptions** must let the other side and the court assess the claim without revealing the advice itself: who, when, document type, and the general subject ("Email requesting legal advice regarding lease termination"), never the substance of the advice.
- **In-house counsel**: in US courts, communications with in-house counsel are privileged only when the lawyer is acting in a legal, not business, role. Flag any in-house communication whose purpose is not plainly legal.

## Before relying on the table

Confirm the forum's privilege-log rule and any order on how logs are served: Fed. R. Civ. P. 26(b)(5)(A) in federal court, and Rule 26(f)(3)(D) and Rule 16(b) as amended December 1, 2025 on when and how logs are served; N.C. R. Civ. P. 26(b)(5) in North Carolina state court `[model knowledge — verify]`. Check the case-management order and any protective order with a clawback provision (Fed. R. Evid. 502(d) in federal court).

When summarising the table, report counts by call, repeated patterns (the same third party on many documents, so one decision resolves many rows), and descriptions too vague to survive a challenge. End with: **Attorney must review every flagged row and every production recommendation before the log is served or any document is produced.**
