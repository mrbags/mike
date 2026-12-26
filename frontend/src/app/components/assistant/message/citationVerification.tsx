import type { Citation, PanelDocumentQuote } from "../../shared/types";

export type CitationVerificationDisplayState = "verified" | "unverified";

type VerificationPresentation = {
  label: string;
  description: string;
  pillClassName: string;
};

const UNVERIFIED_PRESENTATION: VerificationPresentation = {
  label: "Could not verify quote",
  description: "Quote could not be matched to the source text.",
  pillClassName:
    "!bg-red-100/85 !text-red-800 hover:!bg-red-200/80 hover:!text-red-800 dark:!bg-red-950 dark:!text-white dark:hover:!bg-red-900 dark:hover:!text-white",
};

const MATCH_DESCRIPTIONS = {
  exact: "Quote found in the source.",
  close: "Quote found in the source and shown in the source's own wording.",
  scan: "Quote matched to scanned text. Check it against the page.",
};

export function citationVerificationState(
  citation: Citation,
): CitationVerificationDisplayState {
  return citation.verified === false ? "unverified" : "verified";
}

export function quoteVerificationState(
  quote: Pick<PanelDocumentQuote, "verification">,
): CitationVerificationDisplayState {
  return quote.verification?.verified === false ? "unverified" : "verified";
}

export function citationVerificationPillClassName(citation: Citation): string {
  return citationVerificationState(citation) === "unverified"
    ? UNVERIFIED_PRESENTATION.pillClassName
    : "";
}

export function citationVerificationDescription(
  citation: Citation,
): string | null {
  if (citationVerificationState(citation) === "unverified") {
    return UNVERIFIED_PRESENTATION.description;
  }
  // Absent until the quote has been checked, as in older messages.
  if (!citation.verified) return null;
  return MATCH_DESCRIPTIONS[citation.verification?.match ?? "exact"];
}

export function citationVerificationAriaLabel(citation: Citation): string {
  const state = citationVerificationState(citation);
  const suffix =
    state === "unverified" ? `. ${UNVERIFIED_PRESENTATION.label}` : "";
  return `Citation ${citation.ref}${suffix}`;
}
