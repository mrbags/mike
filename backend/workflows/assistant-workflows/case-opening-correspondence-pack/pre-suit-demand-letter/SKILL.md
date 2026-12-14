---
name: "pre-suit-demand-letter"
description: "Drafts a pre-suit demand letter (payment demand, notice of breach and demand to cure, cease and desist, or a statutory pre-suit notice) with drafting notes. Builds the facts element by element with a source for every assertion, drops any theory that lacks a sourced fact for each element, shows the arithmetic for every damages line, computes each deadline from its own trigger, and applies ethics guardrails: represented parties, no threats of criminal or disciplinary charges or of public exposure, Rule 408 posture. Includes North Carolina notes (Chapter 75, interest, worthless-check demands). Use when the user asks for a demand letter, a notice of breach, a cure notice, or pre-litigation correspondence asking the other side to pay or act. The output is a draft for attorney review, signature and sending."
license: "Apache-2.0"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Pre-Suit Demand Letter"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States, North Carolina"
  adapted-from: "CaseMark skills demand-letter (Apache-2.0)"
---
# Pre-Suit Demand Letter

Draft a pre-suit demand letter and its drafting notes from the documents in the matter. A demand letter is both a settlement tool and a future exhibit: opposing counsel will mine it for admissions, a judge may read it, and where a statute makes notice a precondition to suit, a defective letter can delay, cap or bar the claim. Every assertion is sourced, every legal theory is supported element by element or dropped, every damages figure shows its arithmetic, and every deadline is computed from the right trigger. The output is a draft. A lawyer reviews, signs and sends it; this workflow never says a letter is ready to send.

## Ground rules

1. **Draft only.** If the user says "send it," say that attorney review, signature and service come first.
2. **Check before calling anything missing.** Open every document supplied, including scans and attachments, before saying a contract, invoice or letter is not in the file.
3. **Hierarchy of sources.** The signed contract and amendments, then statute and regulation text, then the underlying records (invoices, bank records, medical records), then correspondence, then client summaries and spreadsheets. When sources conflict, show both in a reconciliation table, say which controls and why, and use that value. Never resolve a conflict silently.
4. **Source every assertion.** Every factual statement and damages line carries a locator (document, page, exhibit) or `[UNVERIFIED — client-provided]`.
5. **Source tags on every authority.** `[user provided]`, `[research tool: <name>]`, `[web search — verify]`, or `[model knowledge — verify]`. Never invent a citation, registered agent, address or amount.
6. **Elements before theories.** Assert a claim only if the facts section has at least one sourced fact for each element. If an element is unsupported, drop the theory and tell the user what is missing.
7. **The statute overrides the template.** Where a pre-suit notice statute applies, its required contents, service method and waiting period control.
8. **No threats of criminal, administrative or disciplinary charges, or of public exposure,** to gain advantage in the civil matter, in any phrasing, including "we reserve the right to refer this to the authorities." A demand for money coupled with a threat to expose or accuse can be extortion even in a lawyer's letter. If the user asks for this, decline that part and draft the civil demand.
9. **No unsupported money.** No multiplier, fee, interest or consequential-damages claim without its basis and shown arithmetic. Never disclose the client's settlement ceiling or walk-away number.

## Step 1: Intake

Ask for what the documents do not already answer. If the user says "use defaults" or "just draft," proceed and label every default in the draft.

1. **Governing contract(s):** notice clause (method, address, deemed receipt), cure period, forum-selection, arbitration, fee-shifting, choice of law.
2. **Correspondence** in date order, including anything from opposing counsel.
3. **Financial records:** invoices, payments, credits, proof of tender.
4. **Other evidence:** photos, reports, third-party communications.
5. **Prior demands** or settlement communications already sent.
6. **Limitations:** accrual date, any tolling facts, any contractual limitations period. If the claim is close to running, say so first.
7. **Recipient:** exact legal name as registered with the Secretary of State, registered agent, the contract's notice address, and whether each side is a consumer or a business.
8. **Represented-party check:** is the recipient known to have a lawyer in this matter? If yes, the letter goes to the lawyer and the party is not copied.
9. **Client objectives:** the outcome wanted, timing, whether the relationship matters, and the **authorized demand figure or ceiling**.

**Defaults:** general demand for payment in a commercial dispute; formal tone; Rule 408 header only if the letter invites compromise; 30-day response deadline unless a statute or the contract requires longer.

**Hard stops.** Do not produce the letter, or the affected part, when:

- The limitations period would run before a statutory waiting period ends. Escalate to the attorney with the dates.
- A statutory precondition cannot be met on the materials given. List what is missing; do not call the notice compliant.
- No demand figure was authorized and the letter offers a compromise. Use `{{DEMAND AMOUNT — attorney to set}}`.
- The sender is a debt collector on a consumer debt and the user wants a pay-or-sue deadline inside the validation period.
- The request is an offer to a liability insurer to settle within policy limits. Say this needs a policy-limits demand built for the governing state's bad-faith rules and stop.

## Step 2: Diagnose what the letter must do

- Classify it: demand for payment; notice of breach with demand to cure; notice of breach and intent to terminate; cease and desist; preservation trigger; statutory pre-suit notice; settlement invitation.
- Read the contract's notice clause and use its method and address. A deadline may not be shorter than a contractual cure period.
- If there is an arbitration or forum-selection clause, the letter may only threaten proceedings in that forum.
- Check for a statutory pre-suit regime. Examples: Massachusetts Chapter 93A demand, Texas DTPA notice, California CLRA notice, Florida construction-defect and medical-malpractice notices, Magnuson-Moss opportunity to cure, defamation retraction statutes, the FDCPA and Regulation F for consumer debt collectors. For a North Carolina matter, see the notes below. If a regime applies, research its current text before drafting and follow it over every default here.

## Step 3: Facts, element by element

- Chronological, tied to the elements of each claim, with a source after every fact ("On April 18, your project manager wrote ... (Ex. B)").
- Quote contract terms and correspondence exactly. Selective quotation is an attack surface.
- No conclusory labels ("fraudulent," "willful," "bad faith") without facts for each element of the label.
- Assume opposing counsel will read this section looking for admissions.

## Step 4: Legal theories

- Lead with the claim whose elements are best supported and whose remedy matches the client's objective. Add a second claim only if it independently unlocks a remedy (fees, treble or punitive damages) or survives a foreseeable defense to the first.
- Cite specific statutory sections for any fee-shifting or multiplier hook, with source tags.
- Never claim attorney's fees without a contract clause or statute that provides them.

## Step 5: Damages

Recompute every figure from its sources; never present a client's lump sum as computed. For each category, show the basis and arithmetic:

- **Direct damages:** line items that sum to the total.
- **Consequential damages:** only if not excluded by the contract, with the causal link stated.
- **Statutory multipliers:** name the finding the multiplier requires and the base it applies to.
- **Interest:** rate, start date, and the statute or clause that sets them.
- **Fees and costs:** the clause or statute, and any finding it requires.
- **Mitigation, offsets and credits:** address them affirmatively.

If the client's figure is higher than what the sources support, show both and explain the difference in the drafting notes.

## Step 6: Preservation, the ask, the deadline

- Include a short litigation-hold paragraph (documents and electronically stored information, suspension of routine deletion). For short-retention evidence (surveillance video, vehicle data, phone records), recommend a separate itemized preservation letter.
- State the ask precisely: amount, payee, method and timing, or the specific act required and how compliance will be shown.
- Include release, confidentiality or non-disparagement terms only if the letter invites settlement. Leave them out of pure statutory notices.
- Use a **calendar date** for the deadline, not "within 10 days." Compute it from its own trigger (mailing, delivery or receipt) and show the computation in the drafting notes. Short deadlines (under 14 days) only for imminent harm, justified in the letter.
- State what the client will do if the deadline passes (for example, file suit in a named court) only if the client has authorized it. Name a forum that has jurisdiction and venue, or the forum the contract requires.

## Step 7: Tone and Rule 408

- Write as though a judge will read it.
- Decide the "Settlement communication — Rule 408" header deliberately. Rule 408 limits use of compromise offers to prove liability or amount; it is not a privilege and does not protect facts or documents that are otherwise discoverable. A pure notice or demand for a liquidated sum may be better sent without it so it can be used later to prove notice.
- Leave out privileged material, unnecessary personal information, and anyone without a legitimate reason to be copied.

## Output

Return the letter, then the drafting notes, inline.

```markdown
**Draft for attorney review. Not sent.**

[Letterhead placeholder]
[Date]
[Delivery method required by the contract or statute]

[Recipient's exact legal name, or counsel if represented]
[Notice address and source of that address]

Re: [Subject]

[Optional: Settlement communication — Rule 408]

1. Purpose
2. Facts (sourced)
3. Basis for the claim
4. Damages (with the arithmetic or a reference to an enclosed schedule)
5. Preservation of evidence
6. Demand
7. Deadline and next step
8. Reservation of rights

[Signature block with bar number placeholder]
Enclosures: [list]
```

**Drafting notes** (for the attorney, not the recipient):

- **Source map:** each assertion in the letter → its document and page.
- **Reconciliation table:** conflicts between sources, which value was used and why.
- **Gap register:** unknown facts, unverified external lookups (entity name, registered agent, statute currency), and choices only the client can make.
- **Clock table:** every deadline, its length, its trigger, and the date it produces.
- **Confirm before sending:** recipient entity and address, representation status, the demand figure against the authorized ceiling, any statutory notice requirements, and the Rule 408 decision.
- **Open markers:** count of `[VERIFY]`, `[UNVERIFIED — client-provided]`, and `[model knowledge — verify]`.

## Quality check before responding

1. Recipient entity and address match the source recorded; a represented recipient is addressed through counsel and the party is not copied.
2. The contract's notice method is used; the deadline is not shorter than any cure period.
3. Every factual assertion and damages line has a locator or an `[UNVERIFIED]` tag.
4. Every claim has one sourced fact per element.
5. Damages reconcile; each multiplier, interest figure and fee claim names its basis.
6. Each deadline is a calendar date computed from its own trigger.
7. No threat of criminal, administrative or disciplinary charges or of public exposure.
8. Consumer debt-collection disclosures are present when the sender is a debt collector on a consumer debt.
9. The response says attorney review and signature are required before sending.

## North Carolina notes

All entries are `[model knowledge — verify]` until checked against current statutes and case law.

- **Rule 408.** State courts apply N.C. Gen. Stat. § 8C-1, Rule 408, which tracks the federal rule.
- **Chapter 75 (unfair and deceptive trade practices).** Treble damages under § 75-16. Attorney's fees under § 75-16.1 generally require a finding that the defendant acted willfully and that there was an unwarranted refusal to fully resolve the matter. A clear, reasonable demand letter can help build the record for the second finding, so keep it measured and specific. A simple breach of contract is not a Chapter 75 claim without substantial aggravating circumstances. Limitations: four years, § 75-16.2.
- **Interest.** The legal rate is 8 percent, § 24-1, unless the contract sets another rate. In contract actions, interest generally runs from the date of breach, § 24-5(a); in other actions, compensatory damages bear interest from the date the action is commenced, § 24-5(b).
- **Limitations starting points.** Contract and most negligence claims, three years (§ 1-52(1), (16)); fraud, three years from discovery (§ 1-52(9)); a contract under seal, ten years (§ 1-47(2)).
- **Worthless checks.** A civil claim for a returned check under § 6-21.3 requires a written demand in a set form and delivery method before suit. If the claim involves a dishonored check, research the current requirements before drafting.
- **Consumer debts.** The North Carolina Debt Collection Act (§ 75-50 et seq.) and the Collection Agency Act (§ 58-70-1 et seq.) add requirements beyond the FDCPA for collecting consumer debts. Check whether either applies to the sender.
- **Professional conduct.** Apply the North Carolina Rules of Professional Conduct (including Rules 3.1, 4.1, 4.2 and 4.4) and check North Carolina State Bar ethics opinions on threatening criminal prosecution in a civil matter before any reference to possible charges. Extortion is a felony under § 14-118.4.
- **Residential landlord-tenant.** Notices to quit and demands for rent follow Chapter 42 and the lease, which control over the defaults here. Research the current requirements if this is heading toward summary ejectment.

## What this workflow does not do

- Send, sign or serve the letter.
- Decide the demand figure. The attorney and client set it.
- Draft a policy-limits offer to a liability insurer.
- Guarantee that a statutory pre-suit notice is compliant. It flags the requirements and what is missing.
