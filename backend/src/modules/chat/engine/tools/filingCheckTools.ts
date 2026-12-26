// Checks to run on a document before it is filed, served or relied on, built
// on Free Law Project's open-source tools: an inventory of its case citations
// (eyecite's approach, lib/caseCitations.ts) and a search for redactions that
// hide text without removing it (X-Ray, through lib/doctor.ts).
import { AppError } from "../../../../lib/appError";
import { extractCaseCitations } from "../../../../lib/caseCitations";
import { doctorConfigured, findBadRedactions } from "../../../../lib/doctor";

export const LIST_CASE_CITATIONS_TOOL_NAME = "list_case_citations";
export const CHECK_PDF_REDACTIONS_TOOL_NAME = "check_pdf_redactions";

const MAX_CITATIONS = 250;
const MAX_REDACTIONS = 100;
const MAX_REDACTED_TEXT_CHARS = 300;

const docIdParameter = {
  type: "object",
  properties: {
    doc_id: { type: "string", description: "The document ID to check (e.g. 'doc-0')." },
  },
  required: ["doc_id"],
};

/** Offered with the case-law tools, which look the citations up. */
export const LIST_CASE_CITATIONS_TOOL = {
  type: "function",
  function: {
    name: LIST_CASE_CITATIONS_TOOL_NAME,
    description:
      "List every full case citation in a document (brief, motion, memo, opinion), found by pattern matching rather than by reading, so none is skipped. Use it at the start of any cite check, then pass each `citation` to courtlistener_verify_citations in batches and compare the case it returns with `caseName` and `year`: a citation that resolves to a different case is an error in the document. `caseName` and `year` are read from the text next to the citation and can be null or cut short, so check the document before reporting a mismatch. `commercialDatabase` marks Westlaw and Lexis numbers, which CourtListener does not index: report those as unchecked, not as wrong. `impossible` says why a citation cannot exist as written (no such volume or page, or a year outside the reporter's run): it is probably made up or mistyped, so report it first. Look it up anyway; if a lookup finds the case, the lookup is right. Id. and supra references, statutes, rules and record cites are not listed.",
    parameters: docIdParameter,
  },
} as const;

export const CHECK_PDF_REDACTIONS_TOOL = {
  type: "function",
  function: {
    name: CHECK_PDF_REDACTIONS_TOOL_NAME,
    description:
      "Check a PDF for failed redactions: black boxes or highlights drawn over text that is still in the file, where anyone can select and copy it. Use it before a redacted document is filed, served, produced or sent, and on redacted documents received from others. Returns the page and the recoverable text of each one. It finds solid boxes drawn over live text only. It does not find text a person missed, other hidden data such as metadata or comments, or problems in scanned pages, so an empty result is not proof that a document is safe to file. PDFs only; for a Word document, ask for the PDF that will be filed.",
    parameters: docIdParameter,
  },
} as const;

export function filingCheckTools(): Array<typeof CHECK_PDF_REDACTIONS_TOOL> {
  return doctorConfigured() ? [CHECK_PDF_REDACTIONS_TOOL] : [];
}

export function listCaseCitations(text: string): string {
  const { citations, unmatchedShortForms } = extractCaseCitations(text);
  return JSON.stringify({
    total: citations.length,
    citations: citations.slice(0, MAX_CITATIONS),
    ...(citations.length > MAX_CITATIONS
      ? { truncated: `Only the first ${MAX_CITATIONS} are listed. Tell the user the rest were not checked.` }
      : {}),
    ...(unmatchedShortForms.length
      ? { short_forms_without_a_full_citation: unmatchedShortForms.slice(0, 50) }
      : {}),
    ...(/no text layer/.test(text.slice(0, 1_000))
      ? { warning: "Some pages of this document could not be read, so citations on them are missing from this list." }
      : {}),
  });
}

export async function checkPdfRedactions(
  pdf: Uint8Array<ArrayBuffer>,
  signal?: AbortSignal,
): Promise<string> {
  try {
    const found = await findBadRedactions(pdf, signal);
    return JSON.stringify({
      failed_redactions: found.length,
      ...(found.length
        ? {
            items: found.slice(0, MAX_REDACTIONS).map(({ page, text }) => ({
              page, recoverable_text: text.slice(0, MAX_REDACTED_TEXT_CHARS),
            })),
            next_step: "The text under these boxes is still in the file. Tell the user not to file or send it until it has been redacted again with a tool that removes the text, and offer to check the new version. Name the pages, and repeat recovered text only if they ask.",
          }
        : { note: "No text was found under solid boxes. This check does not cover metadata, comments, scanned pages or information nobody redacted." }),
    });
  } catch (error) {
    if (error instanceof AppError)
      return JSON.stringify({ error: "The redaction check did not run, so this document is unchecked. Try again later." });
    throw error;
  }
}
