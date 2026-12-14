---
name: "cuad-contract-review"
description: "Reviews any commercial contract from the client's side when there is no playbook for it: pre-signing checks (blank fields, missing exhibits, executed or draft), a quick scan for red flags, clause-by-clause risk analysis against the 41 CUAD contract categories plus common extensions, market benchmarks with green, yellow and red thresholds, missing provisions with suggested language, internal inconsistencies, and a negotiation priority list with how negotiable each ask is. Has checklists for NDAs, SaaS and MSAs, payment and merchant agreements, M&A agreements and finder or broker agreements. Use when the user asks to review, analyze or risk-check a contract or agreement and no playbook applies. Quotes only the contract's own text; the output is for attorney review."
license: "MIT"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Contract Risk Review (CUAD)"
  mike-type: "assistant"
  practice: "Commercial"
  jurisdictions: "United States, North Carolina"
  adapted-from: "evolsb/claude-legal-skill contract-review v3.0.0 by Christopher Sheehan (MIT)"
---
# Contract Risk Review (CUAD)

Review a contract for the client's side and produce a risk report the attorney can act on: what is missing, what is dangerous, what is normal, and what to ask for, in priority order. Built on the 41 risk categories of the Contract Understanding Atticus Dataset (CUAD) with extensions. If the firm has a playbook for this contract type, use the playbook review instead; this workflow is for contracts without one.

Copyright (c) 2026 Christopher Sheehan. Adapted under the MIT License; the license notice is kept in the repository's workflow README.

## Step 1: Pre-signing checks

Before analyzing terms, check the document itself and put any problem at the top of the report:

- **Blank fields:** "$____", "TBD", "[amount]", empty dates or names.
- **Missing exhibits:** every schedule, exhibit or policy the contract refers to, and which are not attached.
- **Signature status:** draft or executed. If executed, the review is informational: say so, and focus on obligations, deadlines and exit rights.
- **Completeness:** missing pages, truncated sections, broken cross-references.

## Step 2: Position and leverage

Ask if the documents do not make it clear: **which party is the client** (customer or vendor, buyer or seller, licensor or licensee, receiving or disclosing party, employer or employee). Risk is judged from that side.

Then note the power dynamic, because it changes what is worth asking for: small business against a large counterparty, standard form or negotiated, sole-source vendor or competitive market, regulated terms that cannot change.

## Step 3: Red flag scan

Check these first:

| Red flag | Why it matters |
|---|---|
| Liability cap under 6 months of fees | Inadequate protection |
| Uncapped indemnification by the client | Unlimited exposure |
| "As is" with no warranty | No recourse for defects |
| Unilateral suspension without notice | Service can stop at any time |
| Unilateral amendment rights | Terms can change after signing |
| No termination for convenience | Locked in |
| Perpetual obligations (tails, non-competes) | Indefinite exposure |
| Offshore governing law or forum | Expensive to enforce |
| "Sole discretion" favoring the counterparty | No objective standard |
| Mandatory arbitration with class action waiver | Limited remedies |
| Asymmetric assignment rights | They can assign, the client cannot |
| Auto-renewal with a short notice window | Easy to miss the exit |

## Step 4: Clause-by-clause analysis

Go through the CUAD categories and extensions below. For each provision that is present, quote or pinpoint the section, say what it means for the client, and rate it 🔴 critical, 🟡 important, or 🟢 acceptable. Report the 🟢 items too, briefly: the attorney needs to know what was checked and found fine. Only reference text that is actually in the document.

- **Basics:** parties (exact legal names), effective date, expiration, renewal terms.
- **Term and termination:** duration; termination for convenience; termination for cause and cure periods; suspension rights; post-termination services and transition; survival.
- **Assignment and control:** anti-assignment; change of control; consent requirements; asymmetry.
- **Money:** payment terms; price changes and escalation caps; most-favored-nation; minimum commitments; volume restrictions; audit rights; reserves or holdbacks; auto-debit authority.
- **Liability and risk:** limitation of liability; cap amount; uncapped carve-outs; indemnification (scope, mutuality, procedure); insurance requirements; warranty scope and duration; warranty disclaimers; exclusive remedies.
- **IP and confidentiality:** ownership and assignment of IP; license grants (scope, affiliates, sublicensing, perpetual or irrevocable); covenant not to sue; residuals clause; feedback ownership; confidentiality scope and duration; joint IP.
- **Restrictive covenants:** non-compete; non-solicitation of employees or customers; exclusivity; non-disparagement; competitive restriction exceptions; right of first refusal, offer or negotiation.
- **Disputes:** governing law; venue and jurisdiction; arbitration or litigation; jury waiver; class action waiver; fee-shifting.
- **Special provisions:** revenue or profit sharing; source code escrow; data ownership and export rights; uptime and service credits; third-party beneficiaries; unilateral amendment.

## Step 5: Benchmarks

Compare key terms to these common market positions. They are rules of thumb, not law; say so when the deal context justifies a departure.

| Provision | Standard | Yellow | Red |
|---|---|---|---|
| Liability cap | 12 months' fees | 6–11 months | Under 6 months |
| Non-compete duration | 1–2 years | 3–4 years | 5+ years |
| Non-compete geography | Where the business operates | Statewide | Nationwide |
| Auto-renewal notice | 90+ days | 60–89 days | Under 60 days |
| Termination notice | Mutual, 60–90 days | One-sided, 30 days | Immediate |
| Indemnification | Mutual, capped | Asymmetric | Uncapped |
| Confidentiality term (NDA) | 3 years (trade secrets longer) | 2 years | 5+ years for ordinary information |
| SLA uptime | 99.9% with credits | 99.5% | No SLA |
| Data export on exit | 90 days, standard format | 30 days | None |
| Price increase cap | CPI or 5% a year | 10% a year | Uncapped |
| Cure period | 30 days | 15 days | None |
| M&A rep survival | 12–18 months general | 24–30 months | 36+ months |
| M&A escrow | 10–15% for 12–18 months | 15–20% for 18–24 months | Over 20% or over 24 months |
| Broker fee tail | 12–18 months | 24 months | Perpetual |

## Step 6: Contract-type checklists

Apply the checklist that fits, in addition to Step 4.

- **NDA:** one-way or mutual; breadth of the definition and standard exclusions; term; who counts as a representative and flow-down; residuals; non-solicitation; standstill; no-contact; return or destruction and certification; publicity; compelled disclosure (notice, time to seek a protective order); injunctive relief and bond waiver.
- **SaaS or MSA:** liability cap; uptime SLA and credits; suspension rights and notice; customer owns customer data; data export (format, duration, cost); price increase cap; auto-renewal notice; mutual termination and cure; subprocessor notice and objection rights; vendor insurance (E&O, cyber); security commitments and breach notice.
- **Payment or merchant agreement:** reserve or holdback (amount, duration, release); chargeback liability; network rules incorporated by reference and access to them; auto-debit notice; settlement timing; volume commitments and shortfall penalties; suspension; termination tail; audit rights; PCI compliance cost.
- **M&A agreement:** price mix (cash, stock, earnout); earnout measurement, discretion, audit and acceleration; escrow and holdback; rep survival; indemnity cap and basket type; sandbagging; non-compete; working capital target, collar and true-up; MAC definition and carve-outs.
- **Finder or broker agreement:** fee percentage (blank?); what counts toward deal value; "covered buyer" definition and prior-relationship carve-outs; tail period; exclusivity; minimum fee; conflicts and joint representation; automatic payment from escrow; exit rights; broker-dealer registration if securities are involved.

## Output

```markdown
# Contract Review: [Document name]

**Type:** [type]  ·  **Client's position:** [role]  ·  **Counterparty:** [name]
**Overall risk:** 🔴 High / 🟡 Medium / 🟢 Low  ·  **Status:** [Draft / Executed on date]

## ⚠️ Pre-signing alerts
[Blank fields, missing exhibits, broken references. "None found" if none.]

## Executive summary
[Three to five sentences: what the contract does, the biggest risks for the client, and the overall recommendation.]

## Key terms
| Term | Provision | Section |
|---|---|---|

## Red flags (quick scan)
[Each flag found, with section.]

## Risk analysis
### 🔴 Critical
**[Issue]** (§ X.X)
> "[exact quote]"
**Risk:** [why it matters to the client]
**Suggested redline:** [replacement language]
**Fallback:** [what to accept if the first ask fails]

### 🟡 Important
[Same format.]

### 🟢 Reviewed and acceptable
[Brief list with sections.]

## Missing provisions
| Provision | Priority | Why it matters | Suggested language |
|---|---|---|---|

## Internal consistency issues
[Undefined or inconsistently used terms, references to sections or exhibits that do not exist, conflicting provisions.]

## Negotiation priorities
| # | Issue | Ask | Negotiability (High / Medium / Low / None) |
|---|---|---|---|

*Draft for attorney review. Not legal advice to the client until reviewed.*
```

Negotiability: **High** means usually accepted (mutual termination, cure periods, data export); **Medium** depends on leverage (cap increases, price caps); **Low** is rarely changed (payment network rules); **None** is legally required or non-negotiable.

If the user wants the redlines applied to the document itself, offer to make them as tracked changes in the document after the attorney approves the list.

## North Carolina notes

All entries are `[model knowledge — verify]` until checked against current statutes and case law.

- **Non-competes:** enforceable in North Carolina if in writing, part of an employment contract or sale of a business, supported by consideration, reasonable in time and territory, and protecting a legitimate business interest. Courts may "blue pencil" by striking distinct unreasonable provisions but generally will not rewrite them. An employee non-compete signed after employment starts needs new consideration.
- **Governing law:** other states treat non-competes very differently (California, North Dakota, Oklahoma and Minnesota generally void them). Note when the chosen law changes the answer.
- **Seal:** a contract under seal has a ten-year limitations period (§ 1-47(2)) instead of three (§ 1-52(1)).
- **Fee-shifting:** a clause awarding attorney's fees is enforceable in North Carolina only as § 6-21.6 allows for business contracts signed by all parties (reciprocal, and subject to the statute's conditions) or as another statute provides. Flag any fee clause and check it against § 6-21.6.
- **Forum selection:** § 22B-3 makes void a clause in a contract entered into in North Carolina that requires litigation of a dispute outside the state, though non-judicial arbitration and certain contracts are treated differently. Flag any out-of-state forum clause.
- **Jury waivers:** § 22B-10 makes a pre-dispute jury trial waiver in a contract unenforceable. Flag it and treat it as ineffective for North Carolina litigation.
- **Arbitration:** the Revised Uniform Arbitration Act (§ 1-569.1 et seq.) or, for contracts involving interstate commerce, the Federal Arbitration Act.

## What this workflow does not do

- Replace a playbook review where the firm has a playbook.
- Give tax advice. It flags tax-sensitive terms for a specialist.
- Treat benchmarks as law. They are common market positions, and they vary by industry and deal size.
- Sign off on a contract. The attorney decides.
