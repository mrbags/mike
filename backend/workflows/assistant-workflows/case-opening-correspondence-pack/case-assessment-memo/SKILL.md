---
name: "case-assessment-memo"
description: "Turns a new matter's intake notes and documents into an attorney work-product case assessment memo: client and party profile, sourced chronology, the contracts that control procedure (notice, arbitration, forum, choice of law quoted verbatim), issue spotting of possible claims, counterclaims and defenses element by element, threshold issues (limitations, arbitration, pre-suit notice, exhaustion), damages, deadlines, evidence inventory, a preliminary strategic assessment, and a prioritized action list. Use after intake, when the user asks to evaluate a new case, spot the issues in a fact pattern, or write an initial fact memo. Every fact is labeled by source and every legal point is tagged for verification; the memo is a draft for attorney review."
license: "Apache-2.0"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Case Assessment Memo"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States, North Carolina"
  adapted-from: "CaseMark skills case-intake-initial-fact-memo (Apache-2.0)"
---
# Case Assessment Memo

Write the foundational work-product memo for a new or prospective matter: what happened, who is involved, which documents control, which claims and defenses the facts support, what could end the case early, and what must happen next. It is the first document a supervising attorney reads before deciding how to proceed. It spots issues and frames them; it does not decide liability or whether to take the case.

## Step 1: Intake

Use what the matter already holds (an intake summary, the client's documents, the conflict check) and ask only for what is missing:

1. **Who we represent** and whether they are likely the claimant, the defendant, or both.
2. **Conflict check status.** If the conflict check is not cleared, say so at the top of the memo and do not go further than the facts.
3. **The client's account**, in their words if available, and the documents: contracts and amendments, correspondence, invoices and payment records, photos, reports, prior demands or pleadings.
4. **Jurisdiction.** Where the events happened, where the parties are, and any choice-of-law or forum clause. Default to North Carolina state law if the user does not say otherwise, and say that you did.
5. **Urgency.** Any hearing, deadline, threatened action, or limitations date the client knows about.

If the documents are thin, say what is missing and proceed with what there is. Do not fill gaps from assumption.

## Step 2: Rules for every section

- **Label every fact:** `[Client statement]`, `[Doc: name, p. X]`, or `[Unverified]`.
- **Quote, do not paraphrase,** notice, cure, arbitration, forum-selection, choice-of-law, limitation-of-liability and fee-shifting clauses. They control procedure and remedies.
- **No liability conclusions in the overview or chronology.** Keep legal assessment for the issues section, with qualifiers ("on these facts," "subject to research").
- **Source tags on every legal point:** `[user provided]`, `[research tool: <name>]`, `[web search — verify]`, or `[model knowledge — verify]`. Never present an unchecked rule as settled.
- **Conflicts between sources:** keep both versions, note which source says what, and add a follow-up item.

## Step 3: Write the memo

```markdown
**ATTORNEY WORK PRODUCT — PRIVILEGED AND CONFIDENTIAL**

# Case Assessment: [Client] – [Dispute type] – [Short description]

**Matter:** [number, or Intake-YYYY-MM-DD]  ·  **Prepared:** [date]
**Client:** [full legal name]  ·  **Likely posture:** [claimant / defendant / both]
**Conflict check:** [cleared / pending / issue noted]
**Governing law (preliminary):** [state, and why]
```

### 1. Client and parties

- Client: legal name, entity type, state of formation, principal place of business, key contacts.
- Table of parties: full legal name, role, location, represented by counsel (if known), relationship to the client.
- Third-party witnesses and what each likely knows.

### 2. Case overview

Three to five paragraphs: the relationship between the parties, what went wrong, the precipitating event, the client's legal and business objectives (recovery, stopping conduct, preserving the relationship, reputation), the amount in controversy with its source, and why it is urgent now. Facts and observations only.

### 3. Chronology of key facts

| Date | Event | People involved | Source |
|---|---|---|---|

Flag gaps in time, inconsistencies, and documents that are referred to but not in the file.

### 4. Contractual framework

For each material agreement: type, date, parties, key obligations (section and verbatim quote), payment terms, notice and cure, termination, the dispute-resolution clause (verbatim), choice of law and forum (verbatim; mandatory or permissive?), limitation of liability and damages exclusions, fee-shifting, amendments.

### 5. Issue spotting

**Possible claims for the client:**

| Claim | Elements | Facts for each element (cited) | Gaps | Likely defenses | Preliminary strength |
|---|---|---|---|---|---|

**Exposure: claims or counterclaims against the client:**

| Claim | Factual basis | Possible defenses |
|---|---|---|

Work through the fact pattern deliberately. For each event in the chronology, ask what duty, promise or statute it might engage, on both sides. Include claims the client did not mention if the facts support them, and say so. Mark strength as strong, arguable or weak, with one line of reasoning; do not inflate.

**Threshold issues:**

- [ ] Limitations: accrual date, period, expiration date (or `[VERIFY]`)
- [ ] Arbitration: mandatory? scope? waived by conduct?
- [ ] Forum selection: mandatory or permissive?
- [ ] Choice of law: does it differ from the forum's law?
- [ ] Pre-suit notice or demand requirement (contract or statute)
- [ ] Administrative exhaustion (for example, an EEOC charge or an agency appeal)
- [ ] Heightened pleading (fraud with particularity)
- [ ] Standing, capacity, or a necessary party missing
- [ ] Insurance coverage or tender that should be checked
- [ ] Open legal questions that need research

### 6. Damages and relief

Direct damages, consequential damages or lost profits (method and assumptions), incidental damages, statutory or punitive damages (cite the statute), interest, attorney's fees (clause or statute). Then contract limits: caps, exclusions, liquidated damages. Then non-monetary relief (injunction, specific performance, declaratory judgment, rescission) and why money would not be enough.

### 7. Deadlines and procedural posture

| Item | Date or status | Source | Notes |
|---|---|---|---|

Limitations dates, contractual notice deadlines, response deadlines, scheduled hearings, and whether a litigation hold has gone out. Every date is either sourced or marked `[VERIFY]`. Recommend entering confirmed court deadlines in the deadline calendar.

### 8. Evidence inventory

| # | Document | Date | Author / recipients | What it proves | Issues (authenticity, hearsay, privilege, missing pages) |
|---|---|---|---|---|---|

Then: documents referenced but not produced, privilege concerns, and metadata worth preserving.

### 9. Preliminary strategic assessment

Strengths and weaknesses, factual and legal. Witness credibility and availability. The other side's likely position, resources and counsel. Leverage points. Whether early negotiation or mediation makes sense. The client's risk tolerance, if known.

### 10. Recommendations and action items

| Priority | Action | Who | By when | Risk if delayed |
|---|---|---|---|---|

Always consider: a litigation hold to the client (immediately, if litigation is reasonably anticipated); preservation demands to the other side or third parties; anything that protects a limitations date; additional document requests to the client; specific research questions; expert needs. Then list **client decisions needed** (sue or negotiate, injunctive relief, fee arrangement) and **information still needed**.

### 11. Attachments

Index every document cited, by category, or explain why it is missing.

**Open markers:** [N] VERIFY · [N] Unverified facts · [N] model knowledge — verify

## North Carolina notes

All entries are `[model knowledge — verify]` until checked against current statutes, the N.C.P.I.—Civil and case law.

- **Limitations starting points:** contract, three years (§ 1-52(1)); contract under seal, ten years (§ 1-47(2)); negligence and personal injury, three years (§ 1-52(16)); fraud, three years from discovery (§ 1-52(9)); Chapter 75, four years (§ 75-16.2); defamation, one year (§ 1-54(3)). Check the statute of repose for professional malpractice (§ 1-15(c)) and improvements to real property (§ 1-50(a)(5)).
- **Contributory negligence** is a complete bar to recovery in North Carolina negligence claims, subject to last clear chance. Spot it on any negligence theory, on either side.
- **Chapter 75 (§ 75-1.1)** often rides along with a commercial dispute. A mere breach of contract is not enough without substantial aggravating circumstances; treble damages under § 75-16 and fees under § 75-16.1 change the case's value and settlement posture.
- **Medical malpractice** complaints need a Rule 9(j) certification of expert review before filing. Flag early on any health-care claim.
- **Forum:** amount in controversy of $25,000 or less generally goes to district court, more to superior court (§ 7A-243); small claims before a magistrate for smaller amounts (§ 7A-210). Consider whether the case belongs in the North Carolina Business Court (§ 7A-45.4).
- **Arbitration:** the Revised Uniform Arbitration Act (§ 1-569.1 et seq.) applies to many agreements; the Federal Arbitration Act may govern a contract involving interstate commerce.

## What this workflow does not do

- Decide whether to take the case or give the client advice. It frames the decision for the attorney.
- Replace the conflict check.
- Treat its legal points as verified. Every rule and citation needs checking before anyone relies on it.
