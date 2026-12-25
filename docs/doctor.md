# Doctor: OCR and redaction checks

[Doctor](https://github.com/freelawproject/doctor) is Free Law Project's
document service, the one CourtListener runs. Mike can use it as an optional
container for two things:

- **OCR for scanned PDFs.** After upload, pages with no text layer are
  recognised in the background, so search, chat and tabular review can read
  them.
- **Failed redactions.** The assistant tool `check_pdf_redactions` finds boxes
  drawn over text that is still in the file, using
  [X-Ray](https://github.com/freelawproject/x-ray) inside Doctor.

Without `DOCTOR_URL` neither is offered and nothing changes.

## Turn it on

1. In the compose-root `.env`, set:

   ```bash
   # Comma-separate with any profile already listed, such as courtlistener-mcp.
   COMPOSE_PROFILES=doctor
   DOCTOR_URL=http://doctor:5050
   ```

2. Run `docker compose up -d` with any override files you normally use. The
   image is about 1 GB to download and 3.8 GB on disk. The container is limited
   to 2 GB of memory and sat under 300 MB in testing.

The container publishes no port and has no login: only the Compose network
reaches it. Documents go to it and nowhere else.

## How OCR works

- `document.extract_text` runs it after the normal PDF reader, for PDFs only,
  and only for pages the reader found empty. Typed pages keep their own text.
- Recognised pages start with a line saying so, because OCR misreads
  characters. The stored PDF is not changed, so the viewer cannot highlight a
  quote on a scanned page.
- When it finishes, the version's `textless_page_count` drops to the pages that
  are still unread, which clears the "No text layer" warning. A blank page
  stays counted.
- It takes roughly two seconds a page on one CPU core. PDFs with more than
  `DOCTOR_OCR_MAX_PAGES` scanned pages (default 60) are skipped, because the
  work has to finish within four minutes. Raise it only on a faster machine.
- OCR uses the single background extraction slot, so other new documents wait
  for it. Their text is still read directly when someone opens a chat.
- If Doctor is down, the job retries. The last attempt publishes the text
  without the scanned pages, which stay counted as unread.
- Documents uploaded before Doctor was turned on are not redone. Upload them
  again to have them read.

## What the redaction check does not find

It finds solid boxes over live text. It does not find information nobody
redacted, metadata, comments, or problems inside a scanned image. A failed or
unreadable check is reported as unchecked, never as clean.

## Licences

Doctor and X-Ray are BSD-2-Clause. X-Ray uses PyMuPDF, which is AGPL-3.0. Mike
runs the published image unmodified, as a separate service over HTTP, and
bundles none of that code. Get advice before modifying the image or shipping it
as part of a product.
