# Guided questionnaires

Library → Templates → "…" → **Fill a questionnaire** lists step-by-step
questionnaires. A user answers plain-language questions, reviews the answers,
and Mike fills the matching bundled General Legal template and saves a Word
document to Library → Files or Library → Templates.

## How it works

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

1. List the template's highlighted placeholders, for example with
   `listDocxHighlights` in a scratch test.
2. Add a definition with questions and a `fields` entry for each placeholder.
3. `questionnaires.test.ts` fills every definition with sample answers and
   fails if a `find` matches nothing or a highlighted placeholder remains.

The generated document is a starting point, not legal advice. The review step
says so, and the General Legal credit footnote stays in the document.
