# Local workflows

Workflow packs maintained in this repository rather than in
[`Open-Legal-Products/mike-workflows`](https://github.com/Open-Legal-Products/mike-workflows).
The layout, `SKILL.md` frontmatter, and `pack.yaml` format are the same as
upstream. `npm run sync:workflows` adds these files to the upstream archive
before validating it, so they appear in the Add-ons catalog next to the
upstream workflows. See [CONTRIBUTING.md](../../CONTRIBUTING.md#mike-workflows).

A file or workflow key that also exists upstream makes the sync fail; rename
the local workflow instead of overriding an upstream one.

## Packs

- `assistant-workflows/pre-trial-motions-pack/`: motion to dismiss, motion to
  compel, summary judgment, and motions in limine (US federal practice). The
  drafting discipline is adapted from the `brief-section-drafter` skill in the
  `litigation-legal` plugin of `claude-for-legal`, licensed under the Apache
  License 2.0. These workflows are distributed under the same license.
- `assistant-workflows/trial-prep-pack/`: trial chronology, deposition outline,
  and element-by-element proof chart (US federal practice with North Carolina
  notes). Adapted from the `chronology`, `deposition-prep`, and `claim-chart`
  skills in the `litigation-legal` plugin of `claude-for-legal` (Apache
  License 2.0) and distributed under the same license.
- `tabular-review-workflows/privilege-review-first-pass/`: first-pass
  privilege review, one row per withheld document, with a draft log
  description. Adapted from the `privilege-log-review` skill in the same
  plugin, under the same license.
- `assistant-workflows/case-opening-correspondence-pack/`: case assessment
  memo, pre-suit demand letter, client status letter, and opposing counsel
  letter (US practice with North Carolina notes). `case-assessment-memo` and
  `pre-suit-demand-letter` are adapted from the `case-intake-initial-fact-memo`
  and `demand-letter` skills in [`CaseMark/skills`](https://github.com/CaseMark/skills);
  `client-status-letter` and `opposing-counsel-letter` are adapted from the
  `client-update` and `correspondence` skills in the `legalquants-litigation`
  plugin of [`LegalQuants/lq-plugin-oss`](https://github.com/LegalQuants/lq-plugin-oss).
  Both sources are licensed under the Apache License 2.0, and these workflows
  are distributed under the same license.
- `assistant-workflows/trust-account-reconciliation/`: North Carolina monthly
  and quarterly three-way trust account reconciliation, laid out like the State
  Bar's Reconciliation Report form. Written for this repository; the arithmetic
  is the `reconcile_trust_account` tool (`src/lib/trustReconciliation.ts`).
- `assistant-workflows/cuad-contract-review/`: general contract risk review
  against the CUAD categories, with market benchmarks, contract-type
  checklists, and North Carolina notes. Adapted from the `contract-review`
  skill (v3.0.0) in
  [`evolsb/claude-legal-skill`](https://github.com/evolsb/claude-legal-skill),
  distributed under its MIT License:

  > MIT License
  >
  > Copyright (c) 2026 Christopher Sheehan
  >
  > Permission is hereby granted, free of charge, to any person obtaining a
  > copy of this software and associated documentation files (the
  > "Software"), to deal in the Software without restriction, including
  > without limitation the rights to use, copy, modify, merge, publish,
  > distribute, sublicense, and/or sell copies of the Software, and to permit
  > persons to whom the Software is furnished to do so, subject to the
  > following conditions:
  >
  > The above copyright notice and this permission notice shall be included
  > in all copies or substantial portions of the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
  > OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
  > MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN
  > NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
  > DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
  > OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
  > USE OR OTHER DEALINGS IN THE SOFTWARE.
