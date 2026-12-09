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
