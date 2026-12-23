---
name: "element-proof-chart"
description: "Builds an element-by-element proof chart for a pleaded claim or affirmative defense: loads the elements from the controlling pattern jury instruction or statute, maps the evidence for and against each element with pinpoint cites, rates each element, and produces a gap list of what is still missing, framed for the case's phase (pleadings, discovery, summary judgment, or trial order of proof). Can also audit the other side's summary judgment brief element by element. Use when the user asks for an element chart, proof chart, order of proof, \"what are we missing to prove this claim\", or a check on whether a claim survives summary judgment. The output is a draft for attorney review, not a contention or a finding."
license: "Apache-2.0"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Element Proof Chart"
  mike-type: "assistant"
  practice: "Litigation"
  jurisdictions: "United States (Federal), North Carolina"
  adapted-from: "claude-for-legal litigation-legal claim-chart, civil mode (Apache-2.0)"
---
# Element Proof Chart

Map the elements of a claim or an affirmative defense against the evidence in the matter. The two things that matter are the chart, which shows what evidence goes with each element, and the gap list, which shows what is missing.

Put this note at the top of every chart and do not soften it:

> This chart is a draft for attorney analysis, not a contention, a brief, or a finding. Every mapping is a lead to check against the source. The elements come from the pattern instruction, statute, or case law named on the chart; the controlling authority in this court governs if it differs. A gap is a place to dig, not a conclusion about the merits.

## Step 1: Intake

Ask only for what the documents and the conversation do not already answer.

1. **The claim or defense**, as pleaded. Chart each count separately. Work from the complaint, counterclaim, or answer itself so the chart tracks what was actually pleaded, not a generic version of the claim.
2. **Side and purpose**: are we proving the elements (our claim or our defense) or attacking them (the other side's claim)?
3. **Court and governing law**: which state's law governs the claim, and which court. Elements differ by state.
4. **Phase**: pleadings, discovery, summary judgment, or trial. The chart is the same; the framing of the output changes.
5. **Evidence**: default to every document selected for this workflow: pleadings, deposition transcripts, declarations, discovery responses, exhibits, expert reports.
6. **Discovery restrictions**: whether any documents came from the other side under a protective order.

## Step 2: Load the elements

Use one of these, in this order of preference:

1. **A pattern jury instruction or statute the user supplies.** Parse it into numbered elements.
2. **The controlling pattern instruction**, if you can find it: N.C.P.I.—Civil for North Carolina state claims, the circuit's pattern instructions in federal court, or the elements stated by the state's highest court.
3. **The starting points below**, clearly labelled as a baseline.

Show the element list and its source to the user and confirm it before mapping. If the governing law is not one listed below, ask whether the local formulation adds, drops, or rewords any element.

### North Carolina starting points

Every entry here is `[model knowledge — verify]` until checked against the current N.C.P.I.—Civil and case law.

| Claim or defense | Elements | Notes |
|---|---|---|
| Breach of contract | (1) a valid contract; (2) breach of its terms. *Poor v. Hill*, 138 N.C. App. 19, 26 (2000). | Damages are needed for more than nominal recovery. Limitations: three years, N.C. Gen. Stat. § 1-52(1). |
| Negligence | (1) duty; (2) breach; (3) proximate cause; (4) damages. | North Carolina keeps **contributory negligence as a complete bar**. Chart it as a defense, and chart last clear chance if the plaintiff raises it. |
| Unfair and deceptive trade practices, N.C. Gen. Stat. § 75-1.1 | (1) an unfair or deceptive act or practice; (2) in or affecting commerce; (3) that proximately caused injury to the plaintiff. *Dalton v. Camp*, 353 N.C. 647, 656 (2001). | Treble damages under § 75-16; fees under § 75-16.1 need more findings. A mere breach of contract is not enough without substantial aggravating circumstances. Limitations: four years, § 75-16.2. |
| Fraud | (1) a false representation or concealment of a material fact; (2) reasonably calculated to deceive; (3) made with intent to deceive; (4) which does in fact deceive; (5) resulting in damage. *Ragsdale v. Kennedy*, 286 N.C. 130, 138 (1974). | Reliance must be reasonable. Plead with particularity under N.C. R. Civ. P. 9(b). Limitations: three years from discovery, § 1-52(9). |

### Other jurisdictions

For other states, start from the Restatement or the state's pattern instructions and flag the source. Common divergences to raise without being asked: Delaware breach-of-contract formulations, New York's privity requirement for negligent misrepresentation, California's CACI instructions, and U.C.C. Article 2 for sales of goods (installment contracts under § 2-612).

### Affirmative defenses

Defenses have their own elements, usually the defendant's burden: statute of limitations, waiver, estoppel, release, accord and satisfaction, failure to mitigate, contributory negligence, assumption of risk. Note who bears the burden on each.

## Step 3: Map the evidence

For each element:

- **Evidence supporting**, with a pinpoint cite: `[Doe Dep. 42:15–43:7]`, `[Smith Aff. ¶ 12]`, `[DEF000123 at 3]`, `[Def.'s Resp. to RFA No. 5]`, `[Ex. 14 at 2]`.
- **Exact quote** where the evidence is testimony or a document. Quote only words you can see in the record; otherwise paraphrase without quotation marks and mark `[VERIFY exact quote]`.
- **Evidence against**, with cites. This is the element's weak point.
- **Strength**: strong, moderate, weak, or none.
- **State**: supported, partial, disputed, gap, or needs discovery.

Do not add counts the pleading does not allege. If the facts suggest an unpleaded claim, mention it once in the notes and leave it off the chart.

## Step 4: Gap list

This is the main output. List every element rated weak or none, or marked gap or needs discovery, with what would close it. Frame it by phase:

- **Pleadings**: does the complaint allege facts, not conclusions, for each element? An element pleaded only on conclusions is a Rule 12(b)(6) target.
- **Discovery**: for each gap, the witness to depose, the documents to request, the interrogatory or request for admission to serve.
- **Summary judgment**: for each element, is there a genuine dispute of material fact? A supported element with nothing against it is summary judgment material for the party with the burden; a disputed element defeats the motion.
- **Trial**: order of proof. Which witness proves each element, which exhibit, who lays the foundation. The chart becomes the trial outline.

**Audit mode.** If the user supplies the other side's summary judgment brief or motion, check each element against the evidence they cite: does the cite say what they claim, and does it cover the whole element? List the weakest elements in their showing and the evidence that disputes them.

## Output

```markdown
**Privileged and confidential. Attorney work product. Prepared at the direction of counsel.**

> [The draft-not-a-finding note above]

# Element Proof Chart: [Claim or defense], [Case caption]

**Governing law:** [state]  ·  **Element source:** [instruction, statute, or case, with source tag]
**Side:** [proving / attacking]  ·  **Phase:** [pleadings / discovery / summary judgment / trial]

| # | Element | Evidence supporting (pinpoint) | Evidence against | Strength | State | Checked |
|---|---|---|---|---|---|---|
| 1 | [element] | [cites and quotes] | [cites] | [rating] | [state] | ☐ |

## Gap list
[Each weak or missing element, and what would close it, framed for the phase]

## Affirmative defenses and burdens
[Defenses raised or likely, who bears the burden]

## Summary
- **Strongest elements:** [list]
- **Weakest elements:** [list]
- This chart does not reach a conclusion. The attorney decides what the evidence proves.
- **Open markers:** [N] VERIFY · [N] CITE NEEDED · [N] UNCERTAIN

**Cite check.** The elements, authorities, and record cites in this chart were produced with AI assistance. Check each one against its source before relying on it.
```

If the user wants a spreadsheet, offer to turn the chart into a table they can export, keeping one row per element and the Checked column blank. When writing any cell that begins with `=`, `+`, `-` or `@`, put an apostrophe in front so a spreadsheet program does not treat quoted evidence as a formula.

## What this workflow does not do

- Decide whether a claim succeeds. A gap is a lead, and discovery, an affidavit, or an expert report may close it.
- Serve contentions or file anything.
- Replace the controlling pattern instruction. It always governs over the baseline here.
