# Scanned PDFs and redaction checks

## What it does

- **Reads scanned PDFs.** When you upload a scan, Cochrane recognises the text
  on its pages in the background, so you can search it, ask about it and use it
  in a tabular review.
- **Checks redactions.** Cochrane finds black boxes that only cover text. In
  those, the words are still in the file, and anyone can select and copy them.

> Both need the document service to be switched on by whoever runs your
> Cochrane server. If it is off, scans show **No text layer** and Cochrane will
> say it cannot check redactions.

## How to use it

**Work with a scan**

1. Upload the PDF to a project or the **Library** as usual.
2. Give it a moment: about two seconds a page.
3. Reload the page. When the **No text layer** warning is gone, ask your
   question.
4. Check anything important against the page itself, especially names, numbers
   and dates. Text recognition makes mistakes.

**Check a redacted PDF before you file or send it**

1. Upload the final PDF, the exact file you plan to file.
2. In a chat, attach it and ask "Check the redactions in this PDF."
3. If Cochrane reports a failed redaction, do not send the file. Redact it
   again with a tool that removes the text, such as Adobe Acrobat Pro's
   **Redact** tool, then upload the new version and check it again.

It is worth running on redacted documents you receive, too. If you find
exposed text in one, consider your duties about inadvertently sent
information (Rule 4.4(b)) before reading further.

## Tips and limits

- **A clean result is not clearance to file.** The check does not find
  information nobody redacted, metadata, comments, or problems in a scanned
  image. Read the document as well.
- Cochrane does not make redactions itself.
- Long scans (more than 60 scanned pages, unless your server is set
  differently) are not read. Split them first.
- Scans uploaded before this was switched on need to be uploaded again.
- Quotes from a scanned page are not highlighted in the viewer.
- The work happens on Cochrane's own server. The PDF is not sent to an outside
  service for either step.

## Related

- [Exhibit binders](exhibit-binders.md), which run the redaction check on every
  exhibit
- [Projects (matters)](projects.md)
- [Library and templates](library.md)
- [Redacting client details](stella-anonymize.md), which hides names from the
  AI model and is a different feature
