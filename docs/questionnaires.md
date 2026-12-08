# Guided questionnaires

Library → Templates → "…" → **Fill a questionnaire** lists step-by-step
questionnaires. A user answers plain-language questions, reviews the answers,
and Mike fills the matching bundled General Legal template and saves a Word
document to Library → Files or Library → Templates.

There are two kinds of questionnaire:

- **Preset** questionnaires fill the highlighted placeholders of a bundled
  General Legal DOCX (NDAs, offer letter, advisor agreement).
- **Authored** questionnaires build the document from original text written
  for Mike (`authored.ts`, `housingNc.ts`): bill of sale, promissory note, and
  the North Carolina residential lease and eviction notice. Documents that
  depend on state law name their `jurisdiction`; North Carolina is the first,
  and other states are added as separate variants.

## Authored templates

An authored template is Markdown with placeholders and conditions:

- `{{questionId}}` writes the formatted answer, escaped so it reads literally.
  A blank answer becomes a highlighted `[question label]` for the lawyer.
- `{{#if id}}…{{/if}}`, `{{#if id = value}}…{{else}}…{{/if}}` and `!=` keep
  text by answer. Blocks nest, and lines a false block leaves empty collapse.
- Markdown: `# Title` (extra lines in the title block are centered under it),
  `## Heading`, `- bullet`, `---` page break, `**bold**`, `*italic*`,
  `==highlight==`. Underscores are literal, so signature lines are `_____`.
  A single newline is a line break.

`lib/templateRender.ts` renders the text and `lib/markdownDocx.ts` builds the
Word file with the `docx` package. `questionnaires.test.ts` renders every
combination of choice answers and fails on a leftover blank, a stray tag, a
reference to an unknown question, or section numbers that skip.

## Preset questionnaires

- Definitions live in
  `frontend/src/app/components/questionnaires/definitions.ts`. Each names the
  bundled preset it fills (`presetId`, a key in `presetTemplates.json`), its
  steps and questions, and a `fields` list that maps each placeholder in the
  DOCX to an answer template such as `"{{signerName}}, {{signerTitle}}"`.
- A `find` string is the placeholder as it reads in the paragraph, including
  curly quotes. When the same text appears more than once, use `before` /
  `after` context or a 1-based `occurrence`, both counted on the original
  template.
- Choice options can write different text from their label, and that text may
  reference other answers. `showIf` asks a follow-up only for certain choices.
- `frontend/src/app/lib/docxFill.ts` fills the DOCX in the browser. It matches
  on each paragraph's visible text, so placeholders split across runs are found,
  keeps the first run's formatting, and removes the highlight from every run it
  touches. A placeholder whose answer is blank stays highlighted for review.
- The preset is fetched from `frontend/public/preset-templates/` and checked
  against its catalog checksum, then the filled file goes through the existing
  library upload. No new endpoint or migration is involved.
- Answers in progress are kept in `sessionStorage` for the current tab only and
  cleared once the document is created.

## Adding a questionnaire

For an authored one, add a definition with `kind: "authored"`, its steps and
its `template`, and add it to `AUTHORED_QUESTIONNAIRES`. Cite the statutes the
text relies on in question help, and have a lawyer review the text.

For a preset one:

1. List the template's highlighted placeholders, for example with
   `listDocxHighlights` in a scratch test.
2. Add a definition with questions and a `fields` entry for each placeholder.
3. `questionnaires.test.ts` fills every definition with sample answers and
   fails if a `find` matches nothing or a highlighted placeholder remains.

The generated document is a starting point, not legal advice. The review step
says so, and the General Legal credit footnote stays in the document.
