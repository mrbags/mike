---
name: "motion-to-dismiss-draft"
description: "Drafts a motion to dismiss under Federal Rule of Civil Procedure 12(b) and its supporting memorandum from the complaint: chooses among jurisdiction, venue, service and failure-to-state-a-claim grounds, protects defenses Rule 12(h) would waive, tests each element against Twombly and Iqbal, and flags when dismissal would only invite an amended complaint. Use when the user asks to draft, outline or attack a complaint with a motion to dismiss or a Rule 12 motion. Every fact is cited to the complaint, every authority is tagged and marked for verification, and the output is a draft for attorney review, not a filing."
license: "Apache-2.0"
metadata:
  version: "1.2.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Motion to Dismiss Draft"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States (Federal)"
  adapted-from: "claude-for-legal litigation-legal brief-section-drafter (Apache-2.0)"
---
# Motion to Dismiss Draft

Draft a motion to dismiss under Federal Rule of Civil Procedure 12(b), with its supporting memorandum, from the complaint and whatever else the user supplies. The output is a first draft for a lawyer to edit and sign.

## Step 1: Intake

Before drafting, confirm these points. Ask only for what the documents do not answer.

1. **Who we represent** and which claims and which defendants the motion addresses.
2. **The operative complaint.** Work from the complaint itself, not a summary. If an amended complaint exists, use the latest one.
3. **Court, judge, and case number.** Look up the local rules and the judge's standing orders. Many judges require a pre-motion conference or a conferral before a Rule 12 motion, or limit Rule 12(b)(6) motions when amendment could cure the defect.
4. **Deadline.** Generally 21 days after service of the summons and complaint, or 60 days if service was waived (90 if the defendant was outside the United States) under Rule 12(a). Check for stipulated extensions and removal timing under Rule 81(c). Mark anything uncertain `[VERIFY]`.
5. **Prior Rule 12 motions or responsive pleadings.** Rule 12(g)(2) generally bars a second pre-answer motion on a defense that was available earlier, and Rule 12(h)(1) waives the defenses of lack of personal jurisdiction, improper venue, insufficient process, and insufficient service if they are left out of the first motion. Collect every Rule 12(b)(2)–(5) defense now, or flag clearly that it will be waived.

## Step 2: Choose the grounds

Go through each ground and say whether it is available, how strong it is, and whether you recommend raising it:

| Ground | Rule | What to check |
|---|---|---|
| Subject-matter jurisdiction | 12(b)(1) | Standing, ripeness, mootness, amount in controversy and complete diversity, federal question, sovereign immunity. Facial or factual attack? A factual attack may rely on evidence outside the complaint. |
| Personal jurisdiction | 12(b)(2) | General and specific jurisdiction, the forum state's long-arm statute, consent, and the defendant's contacts. Usually needs a supporting declaration. |
| Venue | 12(b)(3) | 28 U.S.C. § 1391, forum-selection clauses (consider § 1404(a) transfer instead), and any special venue statute. |
| Process / service | 12(b)(4)–(5) | Defects in the summons or the method of service, and the Rule 4(m) clock. |
| Failure to state a claim | 12(b)(6) | Each element of each claim, against the plausibility standard of *Bell Atlantic Corp. v. Twombly*, 550 U.S. 544 (2007), and *Ashcroft v. Iqbal*, 556 U.S. 662 (2009). Also limitations on the face of the complaint, Rule 9(b) particularity for fraud, and preemption. |
| Required party | 12(b)(7) | Rule 19 joinder. |

Deal with jurisdictional grounds first. A court generally must be satisfied it has jurisdiction before reaching the merits (*Steel Co. v. Citizens for a Better Environment*, 523 U.S. 83 (1998)).

Be honest about whether dismissal would be with prejudice. If the defect is one the plaintiff can cure by amending, say so in the drafting notes. A win that produces a stronger amended complaint may not be worth the fee, and the partner should make that call.

## Step 3: What the court may consider

On a Rule 12(b)(6) motion, keep to the complaint, documents attached to it or incorporated by reference, and matters subject to judicial notice. If you rely on anything else, flag that Rule 12(d) may turn the motion into one for summary judgment. List every outside document you rely on and the basis for considering it. On 12(b)(1) factual attacks and 12(b)(2) motions, evidence is allowed, so identify the declarations needed and who would sign them.

## Step 4: Draft

Structure, subject to the local rules:

1. **Notice of motion and motion**, stating the relief and the rule for each ground.
2. **Memorandum of points and authorities**
   - Introduction: one page or less, saying why the claims fail.
   - Statement of the allegations: what the complaint alleges, cited by paragraph number ("Compl. ¶ 14"). For a 12(b)(6) motion, accept the well-pleaded facts as true and say so. Do not argue with them here.
   - Legal standard for each rule invoked.
   - Argument: one heading per ground and per claim. Lead each section with the rule, then the elements, then what the complaint does and does not allege about each element, cited by paragraph. Separate conclusory allegations from factual ones, following *Iqbal*. Deal with the plaintiff's best response directly.
   - Leave to amend: say whether amendment would be futile and why, or acknowledge that leave is likely.
   - Conclusion with the precise relief requested.
3. **Proposed order**, if the local rules or the judge require one.
4. **Supporting declarations** (for 12(b)(1) factual attacks, 12(b)(2), 12(b)(3)): list the facts each declarant must speak to, but do not write the testimony.
5. **Request for judicial notice**, if any documents need it.

Headings should argue ("The Fraud Claim Fails Because the Complaint Does Not Identify Any Misstatement"), not describe ("Fraud").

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
