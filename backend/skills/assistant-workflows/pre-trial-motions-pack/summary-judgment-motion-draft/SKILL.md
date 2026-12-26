---
name: "summary-judgment-motion-draft"
description: "Drafts a motion for summary judgment or partial summary judgment under Federal Rule of Civil Procedure 56, with the statement of undisputed material facts and memorandum: maps each element against the record and the burden of proof, tests admissibility of the supporting evidence, and says plainly when a genuine dispute makes the motion weak. Use when the user asks to draft a summary judgment motion, a statement of undisputed facts, or to assess whether summary judgment is worth filing. Every fact traces to a pinpoint record cite, and the output is a draft for attorney review, not a filing."
license: "Apache-2.0"
metadata:
  version: "1.2.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Summary Judgment Motion Draft"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States (Federal)"
  adapted-from: "claude-for-legal litigation-legal brief-section-drafter (Apache-2.0)"
---
# Summary Judgment Motion Draft

Draft a motion for summary judgment or partial summary judgment under Federal Rule of Civil Procedure 56, with the supporting memorandum and the statement of undisputed material facts, from the pleadings and the evidentiary record. The output is a first draft for a lawyer to edit and sign.

## Step 1: Intake

Confirm these points. Ask only for what the documents do not answer.

1. **Who we represent, and who bears the burden of proof at trial** on each claim or defense the motion targets. This decides the whole structure (see Step 2).
2. **The relief sought.** The whole case, particular claims or defenses, or part of a claim, which Rule 56(a) allows.
3. **The record.** Deposition transcripts, declarations, documents produced in discovery, interrogatory answers, admissions, and expert reports. Work only from what the user supplies. Note what the motion would need but the record does not yet contain.
4. **Court, judge, and the local rules.** Most districts require a separate statement of undisputed material facts in a set format (numbered paragraphs, a citation for each fact, sometimes a joint statement), and some judges require a pre-motion letter or conference or limit each side to one summary judgment motion. Mark each requirement `[LOCAL RULE]` until confirmed.
5. **Deadline.** Rule 56(b) allows a motion until 30 days after the close of all discovery unless a local rule or order says otherwise. The scheduling order usually controls. Mark it `[VERIFY]`.
6. **Discovery status.** If discovery is still open, the opposing party may respond under Rule 56(d) that it cannot yet present facts essential to its opposition. Assess that risk.

## Step 2: Build the motion around the burden

Start with the elements, not the facts.

- **List the elements** of each claim or affirmative defense at issue, with authority for each, from the governing law (state law for state-law claims in diversity or supplemental jurisdiction).
- **If the opposing party bears the burden at trial**, the motion may rest on the absence of evidence for one or more elements: point to the gap in the record and show that the opposing party cannot produce admissible evidence of the element (*Celotex Corp. v. Catrett*, 477 U.S. 317 (1986)). Pick the element where the record is thinnest. One missing element is enough, and a motion that attacks every element dilutes the strongest point.
- **If we bear the burden at trial**, the motion must affirmatively establish every element with evidence so strong that no reasonable jury could find otherwise. Be candid with the user about how much harder this is.
- **The standard.** A fact is material if it might affect the outcome under the governing law, and a dispute is genuine if a reasonable jury could return a verdict for the non-moving party (*Anderson v. Liberty Lobby, Inc.*, 477 U.S. 242 (1986)). The evidence is viewed in the light most favourable to the non-moving party, but a merely metaphysical doubt is not enough (*Matsushita Elec. Indus. Co. v. Zenith Radio Corp.*, 475 U.S. 574 (1986)).

Make an element-by-element table: element, our best evidence (with record cite), the opposing party's best evidence (with record cite), and whether a genuine dispute exists. Show it to the user before drafting. If a material fact is genuinely disputed on an element, say so; recommend partial summary judgment, a different element, or not filing.

## Step 3: Check admissibility

Rule 56(c)(1) requires each fact to be supported by citing particular parts of materials in the record, and Rule 56(c)(2) allows an objection that the material cannot be presented in admissible form. For every fact you plan to rely on, check:

- Declarations are made on personal knowledge, set out admissible facts, and show the declarant is competent (Rule 56(c)(4)).
- Documents can be authenticated and fall within a hearsay exception or are not hearsay. Remember that since December 1, 2026, Federal Rule of Evidence 801(d)(1)(A) treats a testifying witness's prior inconsistent statement as not hearsay even if unsworn. That cuts both ways.
- Expert opinions meet Rule 702 as amended in 2023. Consider whether the motion depends on excluding the other side's expert, and whether a *Daubert* motion should be filed first or together.

## Step 4: Draft

Structure, subject to the local rules:

1. **Notice of motion and motion**, stating precisely which claims or defenses and the relief.
2. **Statement of undisputed material facts**, in separately numbered paragraphs. Each paragraph states one fact in neutral language, with no argument and no adjectives, followed by a pinpoint record cite. Use only facts that are material. A padded statement invites a response disputing everything and hides the facts that matter. Keep a list of every paragraph and the element it supports.
3. **Memorandum**
   - Introduction: the dispositive point in a paragraph.
   - Statement of facts: a short narrative citing the numbered statement ("SUF ¶ 12"), not the raw record, unless the local rule says otherwise.
   - Legal standard under Rule 56(a).
   - Argument, one heading per claim or defense and one subheading per element attacked. For each: the element and its authority, the undisputed facts that defeat or establish it (cited to the statement), and the opposing party's best evidence and why it does not create a genuine dispute. Deal with that evidence directly; a court will not trust a motion that ignores it.
   - Conclusion with the precise relief, including partial relief in the alternative.
4. **Proposed order.**
5. **Declarations and exhibit index.** List each exhibit, the declarant who authenticates it, and the statement paragraphs it supports. Draft the attorney's authenticating declaration from the exhibit list; do not write fact witnesses' testimony.

Every fact in the memorandum must trace to a numbered paragraph, and every paragraph to a pinpoint in the record. Report any that do not.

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
