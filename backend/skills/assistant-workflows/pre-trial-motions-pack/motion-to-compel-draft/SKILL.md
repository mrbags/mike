---
name: "motion-to-compel-draft"
description: "Drafts a motion to compel discovery under Federal Rule of Civil Procedure 37(a) from the requests, the responses and the meet-and-confer record: triages each disputed request for relevance, proportionality and defective objections, drafts the good-faith conferral certification from the record, and recommends whether to seek expenses under Rule 37(a)(5). Use when the user asks to draft a motion to compel, a discovery dispute letter or a joint discovery stipulation. Every request and response is quoted only from the documents supplied, and the output is a draft for attorney review, not a filing."
license: "Apache-2.0"
metadata:
  version: "1.2.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Motion to Compel Draft"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States (Federal)"
  adapted-from: "claude-for-legal litigation-legal brief-section-drafter (Apache-2.0)"
---
# Motion to Compel Draft

Draft a motion to compel discovery under Federal Rule of Civil Procedure 37(a), with the supporting memorandum and the conferral certification, from the requests, the responses, and the meet-and-confer record. The output is a first draft for a lawyer to edit and sign.

## Step 1: Intake

Confirm these points. Ask only for what the documents do not answer.

1. **The requests and the responses.** Get the actual discovery requests (interrogatories, requests for production, requests for admission, deposition notices or subpoenas) and the written responses and objections, not a summary. For a nonparty subpoena under Rule 45, the motion goes to the court for the district where compliance is required. Flag this.
2. **What is still in dispute**, item by item. Build a table: request number, what was asked, the response or objection, what was produced, and what we still need.
3. **The conferral record.** Rule 37(a)(1) requires a certification that the movant conferred or tried to confer in good faith before filing. Collect dates, the method (call, video, letter), who took part, and what each side offered. Many districts require more, such as a live conference, a joint letter or joint stipulation, or a pre-motion call with the judge or magistrate judge. Check the local rules and the judge's standing order and mark any gap `[LOCAL RULE]`.
4. **Court, judge, and the referral.** Discovery disputes are often referred to a magistrate judge with separate procedures.
5. **Timing.** Check the scheduling order's discovery cutoff and any deadline for discovery motions. A motion filed after the cutoff may be denied as untimely. Mark the deadline `[VERIFY]` if it is not in the documents.

## Step 2: Triage each disputed item

For every disputed request, assess:

- **Relevance and proportionality** under Rule 26(b)(1): the importance of the issues, the amount in controversy, the parties' relative access to the information, their resources, the importance of the discovery to resolving the issues, and whether the burden or expense outweighs the likely benefit. Tie each request to a claim or defense in the pleadings.
- **Boilerplate objections.** Rule 34(b)(2)(B)–(C) requires objections to requests for production to be stated with specificity and to say whether responsive material is being withheld on the basis of the objection. Rule 33(b)(4) requires interrogatory objections to be stated with specificity, and unstated objections are waived unless the court excuses the failure. Note where the response falls short.
- **Privilege.** Rule 26(b)(5)(A) requires a description of withheld material sufficient to let the other side assess the claim. Since December 1, 2025, Rule 26(f)(3)(D) and Rule 16(b) direct the parties and the court to address the timing and method of privilege logs. Check the scheduling order and any ESI protocol for what was agreed.
- **ESI.** Rule 26(b)(2)(B) (not reasonably accessible), search terms, custodians, date ranges, and format of production under Rule 34(b)(1)(C) and (b)(2)(E).
- **Strength.** Mark each item strong, arguable, or weak. Recommend dropping weak items; a motion that overreaches puts the good items at risk and invites fee-shifting.

Present this table to the user before drafting the argument, and ask which items to include if the choice is not obvious.

## Step 3: Draft

Structure, subject to the local rules (many courts require a joint stipulation or letter format instead):

1. **Notice of motion and motion**, naming each request at issue.
2. **Rule 37(a)(1) certification** of the good-faith conferral, stating dates, methods and participants. Draft it from the record only. If the record is thin, say so in the drafting notes; do not dress it up.
3. **Memorandum**
   - Introduction: what is being withheld and why it matters to the case.
   - Background: the requests, responses, and conferral history, in date order and cited to the exhibits (the requests, the responses, the conferral letters).
   - Legal standard: Rule 26(b)(1), Rule 37(a)(3)–(4) (an evasive or incomplete response is a failure to respond), and the burden on the objecting party as the forum's authority describes it `[UNCERTAIN]` until confirmed for this circuit.
   - Argument, grouped by issue rather than request by request where several requests raise the same objection. For each: what was asked, why it is relevant and proportional, why the objection fails, and the exact relief.
   - Expenses: Rule 37(a)(5)(A) requires an award of reasonable expenses to the prevailing movant unless the movant did not try in good faith to resolve the dispute first, the opposing position was substantially justified, or other circumstances make an award unjust. Recommend whether to ask for fees, and flag that the same rule can be turned against us if the motion is denied.
   - Conclusion with a proposed deadline for compliance.
4. **Proposed order** listing each request and what must be produced or answered by when.
5. **Attorney declaration** authenticating the requests, responses, and conferral correspondence. List the exhibits; the attorney writes the declaration.

Quote the disputed requests and responses verbatim, which many local rules require, and only from the documents supplied.

## Drafting discipline (applies to every section)

These rules come before style. A motion that breaks them is not ready for a partner's review, however well it reads.

**Record fidelity.** Every fact gets a record cite: an exhibit, a Bates number, a deposition page and line, a declaration paragraph, or a docket entry. Put quotation marks only around words you can see in a document the user supplied, and cite where they are. If you cannot find the exact passage, paraphrase without quotation marks and mark it `[VERIFY exact quote — record cite pending]`. Never invent a quote, a page number, or a docket entry, not even one word. Before you create the document, run every record quotation through `check_record_quotes`, if it is available, with the page you cite. Fix or mark anything that is not `exact` on the cited page, and list in the drafting notes what could not be checked.

**Pinpoints must support the whole proposition.** If a sentence says the witness admitted X, Y and Z, the pinpoint must support all three. Otherwise split the cite or narrow the sentence.

**Markers.** Use them freely and leave them in the draft:

- `[VERIFY: …]` for a factual assertion not yet confirmed against the record.
- `[UNCERTAIN: …]` for a legal proposition not yet confirmed against current authority.
- `[CITE NEEDED: …]` for a rule or fact you believe is right but cannot yet pin to a source.
- `[LOCAL RULE: …]` for any page limit, format, conferral, or timing requirement that depends on the forum.

**Source tags on every authority.** Tag each citation with where it came from: `[user provided]`, `[research tool: <name>]`, `[web search — verify]`, or `[model knowledge — verify]`. Never remove the tags. They tell the reviewing attorney which citations to check first. If the research available to you returns little or nothing for a point the motion needs, say what you found and ask whether to broaden the search, accept lower-confidence sources, or leave a `[CITE NEEDED]` marker. Do not quietly fill the gap.

**Candor about weak arguments.** When authority cuts the other way or the facts do not support a point, say so in a bracketed note beside it, explain how the point could be framed, and offer the options to press it, narrow it, or drop it. Do not present a weak argument as a strong one; it costs the lawyer credibility with the court and raises Rule 11 concerns.

**The court's rules beat house habits.** Page or word limits, font, required sections, conferral certificates, proposed orders, courtesy copies, and judge-specific standing orders all vary by district and by judge. Ask for the court and judge, look up the local rules and standing orders if you can, cite the rule number you relied on, and mark anything unconfirmed with `[LOCAL RULE]`. Rules change. Note the version or date you checked.

**Recent rule changes to keep in mind.** Federal Rule of Evidence 702 was amended effective December 1, 2023 to make clear that the proponent must show admissibility by a preponderance. Rule 26(f)(3)(D) and Rule 16(b) were amended effective December 1, 2025 to require the discovery plan and scheduling order to address how and when privilege logs are served. Federal Rule of Evidence 801(d)(1)(A) was amended effective December 1, 2026 so that a testifying witness's prior inconsistent statement is not hearsay even if it was not made under oath. Proposals to amend Civil Rules 7.1, 41 and 45 and to add Evidence Rule 707 were still pending as of late 2026. Confirm the current text before relying on any of these.

**State court.** If the case is in state court, say so at the top of the drafting notes, identify the state's counterpart rule for every federal rule cited, and do not assume the federal standard applies. Several states still use pleading, summary judgment, or expert standards that differ from the federal ones.

## Output

Deliver two things, in this order.

**1. Drafting notes for the reviewing attorney** (not part of the filing):

```markdown
## Drafting Notes — [Motion] — [Case caption] — [date]

**Court / judge:** [and the local rules and standing orders checked, with dates]
**Deadline:** [the rule that sets it, and the date it produces, or [VERIFY]]
**Case theory tie-in:** [how this motion advances the theory]
**Authorities relied on:** [list, with source tags; all need cite-checking]
**Open markers:** [N] VERIFY · [N] UNCERTAIN · [N] CITE NEEDED · [N] LOCAL RULE
**Weak points flagged:** [list, with the recommendation for each]
**Strategic calls for the partner:** [choices the draft made that a partner should confirm]
**Length:** [words or pages, against the limit]

**Cite check before filing.** The citations in this draft were produced with AI assistance and have not been verified against primary sources. Check every case, statute, rule, and record cite for accuracy, good-law status, and subsequent history. Courts have sanctioned lawyers for filing fabricated or misquoted citations.

**Draft only — not a filing.** A licensed attorney must review, edit, and sign this motion and take professional responsibility for it under Rule 11 before it is filed.
```

**2. The draft motion** in the court's format, with every marker left inline.

If the user tells you they are not a lawyer, keep drafting, but tell them before anything else that filing a motion has legal consequences and that they should have an attorney review the draft. Give them a one-page summary of the open markers and weak points to take to that attorney.

Finish by asking whether to run a full cite-check pass: list every citation in the draft, report the count, check each one against its source where you can, and report how many were confirmed, how many could not be checked, and how many look miscited or do not support the proposition they are cited for. "Could not check" is never "confirmed."

Then offer the two research checks from the Legal Research Pack, if it has been imported: an adverse authority sweep (`/adverse-authority-sweep`) on the motion's main propositions, so the cases against us, including any directly adverse controlling authority that may have to be disclosed under Rule of Professional Conduct 3.3(a)(2), are found before filing; and a citation and quote audit (`/citation-quote-audit`) that checks every quoted passage word for word against the opinion or the record document it cites.

## What this workflow does not do

- File, serve, or calendar anything.
- Decide strategy. Where there are two reasonable ways to argue a point, set out both and let the attorney choose.
- Write evidence. Declarations and affidavits must be in the declarant's own words. You may prepare questions to draw out what the witness knows and organise what they say, but do not write a witness's testimony for them.
