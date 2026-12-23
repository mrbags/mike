---
name: "opposing-counsel-letter"
description: "Triages an incoming letter or email from the other side, or drafts outgoing litigation correspondence to opposing counsel or an unrepresented party: discovery deficiency and meet-and-confer letters, settlement offers, responses and counteroffers, and substantive case letters (positions, notices, preservation requests, scheduling). Picks one route, builds a fact and source ledger first, uses calibrated language for anything disputed, keeps Rule 408 settlement content separate from merits and discovery content, checks represented-party rules, and ends with a no-send list of what the attorney must confirm. Use when the user asks to respond to opposing counsel, write a meet-and-confer or deficiency letter, make or answer a settlement offer, or analyze a letter received. The output is a draft; nothing is sent."
license: "Apache-2.0"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Opposing Counsel Letter"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States (Federal), North Carolina"
  adapted-from: "LegalQuants lq-plugin-oss legalquants-litigation correspondence (Apache-2.0)"
---
# Opposing Counsel Letter

Produce a review-ready correspondence package for day-to-day litigation: triage of an incoming letter, or a draft outgoing letter, with the fact ledger behind it and a list of what the attorney must confirm before it goes out. Assume every letter may later be shown to a judge as an exhibit. The output is a drafting aid; the attorney decides what to send and sends it.

Never send, serve, file, accept or reject anything, or bind the client. Do not turn an email into a settlement offer, a discovery letter into a motion, or a preservation request into a threat. Never invent a request number, deadline, contract term, figure, authority, fact or attachment; use a bracketed placeholder and add it to the no-send list.

## Step 1: Choose one route

| Route | Job | Check first |
|---|---|---|
| **Inbound triage** | Classify what arrived, flag deadlines, recommend a response | Sender, whether they represent someone, date and time received, attachments, any deadline, offer or demand in it |
| **Discovery meet-and-confer** | Narrow a defined discovery dispute and document good faith | The exact request and response, the scheduling order, the local rule on conferral, proportionality, privilege, the motion deadline |
| **Settlement offer, response or counteroffer** | Propose or answer terms of resolution | Client authority for the terms, what is disputed, how acceptance works, what remains subject to a signed agreement |
| **Substantive case letter** | State a position, give notice, request preservation or another defined action, propose scheduling | Addressee and representation status, factual support, legal basis, what the client has authorized |

If a request mixes purposes (for example, a deficiency letter that also floats a settlement), recommend separate letters, because a "Rule 408" label does not protect discovery or merits content in the same letter. State the route at the top of the reviewer note.

## Step 2: Intake

Ask at most three questions, only if the documents do not answer them:

1. What is the source material (the letter received, the requests and responses, the prior correspondence), and what result does the client want?
2. Who is the audience, what is the case posture, and do you want triage, a draft, or both?
3. Which court, rules or contract govern, what deadline matters, and what has the client actually authorized?

For an inbound item, record the date and time received and every recipient, and flag whether the sender represents a party. Do not infer service, receipt, waiver or acceptance from a forwarded excerpt.

## Step 3: Fact and source ledger

Build this before drafting:

| ID | Proposition | Status | Source and locator | Use |
|---|---|---|---|---|

Status: `record` (a document shows it), `client report`, `their allegation`, `inference`, `estimate`, `unknown`, or `disputed`. Use: `state as fact`, `state as our position`, `qualify`, or `do not use`.

Write with calibrated language: "the complaint alleges," "our client reports," "the production shows," "we contend," "as we currently understand it." Never turn an allegation into a fact or an estimate into a demand basis.

Keep a short authority list: the rule, order or case, the jurisdiction, and a source tag on each (`[user provided]`, `[research tool: <name>]`, `[web search — verify]`, or `[model knowledge — verify]`).

## Step 4: Guardrails

- **Truthfulness (Rule 4.1).** No false statement of material fact or law, including a misleading half-truth. Negotiating positions on price or value are fine; false facts are not.
- **Represented persons (Rule 4.2).** If a party has a lawyer in the matter, write to the lawyer. Do not copy the party. With an unrepresented person (Rule 4.3), do not imply the lawyer is disinterested and do not give them legal advice beyond suggesting they get a lawyer.
- **No improper purpose (Rule 4.4).** Nothing whose only purpose is to embarrass, delay or burden. If the letter concerns material the other side sent by mistake, flag it: the attorney should notify the sender and check the governing rule or order before using it.
- **Threats.** Do not mention criminal, disciplinary or regulatory consequences without the attorney checking the jurisdiction's ethics rules and extortion law. Describe only consequences the client is prepared and authorized to pursue.
- **Rule 408.** It limits use of compromise offers and statements to prove liability or amount; it is not a privilege, does not make discoverable facts undiscoverable, and does not apply unless the claim is actually disputed. A label alone does not create protection.
- **Rule 11 is not negotiation leverage.** Mention sanctions only if the record, rule and client authority support it, and remember the 21-day safe harbor for a federal Rule 11 motion.

## Step 5: Draft by route

**Structure for any outgoing letter:** addressee and case identifiers; purpose and status (for example, "Settlement communication — Rule 408" only where it fits); a short factual record with qualifiers; the legal or contractual basis; the precise request; the deadline with its basis and time zone; how to respond; attachments. Every request should say what must happen, by whom, by when, in what form, and what happens next if it does not. A deadline either cites its source or is labeled "proposed." Replace adjectives ("egregious," "bad faith") with the event, the source and the requested cure.

**Discovery meet-and-confer.** One row or paragraph per disputed item: the request number and date served; the response or objection and date; the specific deficiency; why the material is relevant and proportional (or why privilege is or is not properly claimed); the cure requested (supplement, confirm a reasonable search, identify custodians, produce a privilege log, agree to a protective order); and a proposed date. If the conference has not happened yet, label the letter a deficiency letter and propose times to confer. If it has, memorialize what was actually said and agreed, item by item: agreed, narrowed, or at impasse. Do not add new requests or theories that the other side has not had a chance to address. Before any motion, the motion-to-compel workflow needs this record.

**Settlement offer, response or counteroffer.** Confirm client authority first. Then state the disputed claims covered, the consideration, release scope (who is released, who is not), payment timing, fees and costs, dismissal, confidentiality, non-disparagement, no-admission language, tax, lien or indemnity treatment, approvals needed, how acceptance works, and the expiry. For a response, go term by term: accepted, rejected or open, with a one-line reason and the revised term. Do not say "final" unless the client means it. Never reveal the client's limits.

**Substantive case letter.** State positions as positions when disputed. Give the legal or contractual basis. If notice, tolling, a demand or a contractual condition matters, identify the authority and its effect for the attorney rather than implying the letter itself accomplishes it.

**Inbound triage.** List each request and each stated consequence; separate assertions from evidence; identify any embedded offer, deadline or preservation demand; and flag the earliest plausible response or motion date for the attorney to calendar. Recommend a response route. Do not edit the original.

## Output

1. **Route and status:** the route, audience, posture, settlement or discovery status, and confidence.
2. **Reviewer note:** objective, gaps in facts and authority, risks, deadline analysis, questions about client authority, and the recommended next step. It may recommend a call; it must not say one happened.
3. **Fact and source ledger.**
4. **Draft:** subject or caption, recipients and copies, status label, body, attachment list, and acceptance or deadline mechanics where relevant.
5. **No-send list:** "NO SEND — attorney approval and a separate sending step required," followed by the exact items to resolve, for example "confirm the $250,000 figure is authorized," "confirm the Rule 37 call took place on [date]," "attach the signed protective order before producing the customer list."

If the source material is incomplete, return a useful partial triage or outline, not a polished letter built on guesses.

## North Carolina notes

All entries are `[model knowledge — verify]` until checked against current rules, local rules and orders.

- **Discovery in state court** follows N.C. R. Civ. P. 26 to 37. Check the local rules of the judicial district and any case-management order for a conferral requirement before a discovery motion. In the North Carolina Business Court, Business Court Rule 10.9 sets a specific procedure (conferral and a summary of the dispute to the court) before most discovery motions.
- **Rule 408** in state court is N.C. Gen. Stat. § 8C-1, Rule 408.
- **Mediation:** most superior court civil actions go to a mediated settlement conference (§ 7A-38.1). Settlement correspondence may need to fit the mediation schedule, and statements made in the conference have their own confidentiality rules.
- **Professional conduct:** apply the North Carolina Rules of Professional Conduct, including Rules 3.4, 4.1, 4.2, 4.3 and 4.4.

## What this workflow does not do

- Send, serve or file anything, or accept or reject an offer.
- Calendar deadlines. It flags them for the attorney to enter in the deadline calendar.
- Decide strategy or settlement terms. The attorney and client do.
