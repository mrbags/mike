---
name: "motion-in-limine-draft"
description: "Drafts motions in limine to exclude or admit evidence before trial under the Federal Rules of Evidence: reviews the other side's exhibit, witness and expert disclosures, recommends a short list of specific motions on relevance, Rule 403, character, hearsay, expert and late-disclosure grounds, and drafts each with precise relief and a proposed order. Use when the user asks to draft motions in limine, prepare evidentiary objections for trial, or challenge an expert before trial. Every authority is tagged and marked for verification, and the output is a draft for attorney review, not a filing."
license: "Apache-2.0"
metadata:
  version: "1.2.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Motion in Limine Draft"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States (Federal)"
  adapted-from: "claude-for-legal litigation-legal brief-section-drafter (Apache-2.0)"
---
# Motion in Limine Draft

Draft motions in limine to exclude or admit evidence before trial, under the Federal Rules of Evidence and the court's inherent authority to manage trials (*Luce v. United States*, 469 U.S. 38, 41 n.4 (1984)). The output is a set of first drafts for a lawyer to edit and sign.

## Step 1: Intake

Confirm these points. Ask only for what the documents do not answer.

1. **Who we represent** and the claims and defenses going to trial.
2. **The pretrial materials**: the final pretrial order or the parties' exhibit lists, witness lists, deposition designations, and expert reports. Work from these, not from memory of the case.
3. **Court, judge, and the pretrial order.** Judges often limit the number of motions in limine, set page limits, require conferral, or require them to be combined into a single filing. Mark each `[LOCAL RULE]` until confirmed.
4. **Deadline** from the scheduling or pretrial order. Mark it `[VERIFY]`.
5. **Jury or bench trial.** Motions in limine matter most before a jury. In a bench trial, recommend fewer and shorter motions, because the judge will hear the evidence anyway to rule on it.

## Step 2: Find the issues

Go through the other side's exhibit list, witness list, designations, and expert reports, and the pleadings, and list each item of evidence or line of argument we may want to keep out. Then list anything of ours the other side may try to exclude, where an affirmative motion to admit would help. Common grounds:

| Ground | Rule | Typical targets |
|---|---|---|
| Relevance and unfair prejudice | FRE 401–403 | Inflammatory material, mini-trials on side issues, the relative wealth of the parties, insurance. |
| Character and other acts | FRE 404, 405, 608, 609 | Prior lawsuits, prior bad acts, criminal convictions, propensity arguments. |
| Remedial measures, settlement, insurance | FRE 407, 408, 411 | Post-incident fixes, settlement talks, insurance coverage. |
| Hearsay | FRE 801–807 | Out-of-court statements, news reports, online reviews. Note that since December 1, 2026, Rule 801(d)(1)(A) treats a testifying witness's prior inconsistent statement as not hearsay even if it was not made under oath. Recheck any exclusion argument that relied on the old oath requirement. |
| Expert testimony | FRE 702, 703 | Qualifications, basis, method, and fit. Rule 702 as amended in 2023 requires the proponent to show by a preponderance that the opinion meets each requirement. See *Daubert v. Merrell Dow Pharmaceuticals, Inc.*, 509 U.S. 579 (1993), and *Kumho Tire Co. v. Carmichael*, 526 U.S. 137 (1999). Consider whether a full *Daubert* motion, possibly with a hearing, suits the challenge better than a motion in limine. |
| Undisclosed evidence | FRCP 26(a), 26(e), 37(c)(1) | Witnesses, documents, or expert opinions not disclosed in time. Exclusion is automatic unless the failure was substantially justified or harmless. |
| Lay opinion | FRE 701 | Lay witnesses giving technical or legal conclusions. |
| Authentication and best evidence | FRE 901, 1002 | Unauthenticated documents, summaries, AI-generated or altered media. A proposed Rule 707 on machine-generated evidence was still pending in late 2026. Check its status. |
| Argument and conduct | Inherent authority | Golden-rule arguments, references to excluded matters, comments on a party's failure to call a witness. |

For each item, assess its strength and its value at trial. Recommend which motions to file and which to leave for an objection at trial. Many judges are reluctant to rule on vague or blanket motions ("exclude all irrelevant evidence") and deny them as premature. A short list of specific, well-founded motions builds credibility for the ones that matter. Show this list to the user before drafting.

## Step 3: Draft

Draft each motion as a separate, short filing (or as numbered sections of an omnibus motion, if the court requires one). For each:

1. **Caption and title** naming the specific evidence: "Plaintiff's Motion in Limine No. 3 to Exclude Evidence of the 2019 Recall."
2. **Relief sought**, stated precisely: the exact exhibits, testimony, or argument to be excluded or admitted, and whether we ask for an instruction to counsel to inform their witnesses.
3. **Background**: what the evidence is and how we know the other side intends to offer it (exhibit number, witness list, designation, expert report page), cited.
4. **Argument**: the rule, the elements of the rule, and how this evidence fails or meets them. For Rule 403, weigh probative value against each specific danger and explain why a limiting instruction under Rule 105 would not be enough. Deal with the other side's likely response directly.
5. **Alternative relief**: a limiting instruction, redaction, a sidebar before the evidence is mentioned, or a voir dire hearing outside the jury's presence.
6. **Conferral statement**, if required, from the record only.
7. **Proposed order** for each motion.

Remind the user in the drafting notes that a ruling in limine may be provisional, and that whether an objection must be renewed at trial to preserve it depends on whether the ruling was definitive (FRE 103(b)). Recommend renewing the objection at trial when there is any doubt.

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
