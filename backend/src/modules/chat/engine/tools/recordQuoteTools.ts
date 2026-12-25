// Checks a draft's quotations against the matter's own documents before it is
// filed: an inventory of the quotations, and a word and page check of each one
// against the document it cites (engine/recordQuotes.ts).
import { createRecordQuoteChecker, listDraftQuotations } from "../recordQuotes";
import { UNREADABLE_SOURCES } from "../verifyCitations";

export const LIST_QUOTATIONS_TOOL_NAME = "list_quotations";
export const CHECK_RECORD_QUOTES_TOOL_NAME = "check_record_quotes";

const MAX_QUOTATIONS = 150;
const MAX_QUOTES_PER_CALL = 50;
const MAX_QUOTE_CHARS = 5_000;

export const RECORD_QUOTE_TOOLS = [
  {
    type: "function",
    function: {
      name: LIST_QUOTATIONS_TOOL_NAME,
      description:
        "List every quotation of four or more words in a draft document, found by its quotation marks rather than by reading, with the text that follows it, where its citation usually is. Use it at the start of a quote check so none is skipped. Then check each quotation from a document in this matter (exhibit, deposition, contract, filing) with check_record_quotes, and each one from a case with the case-law tools. It does not find block quotes without quotation marks: read the draft for those.",
      parameters: {
        type: "object",
        properties: {
          doc_id: { type: "string", description: "The draft's document ID (e.g. 'doc-0')." },
        },
        required: ["doc_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: CHECK_RECORD_QUOTES_TOOL_NAME,
      description:
        "Check, word for word, whether quotations are really in one of the matter's documents and on the page cited. Use it on every quotation you put in a draft that cites the record, before you create the document, and when asked to check an existing draft. Pass each quote exactly as the draft has it, with its ellipses and brackets; never shorten or correct a quote to make it pass. status is exact, exact_with_omissions_or_alterations, wording_differs (source_excerpt has the document's words), not_found, or unchecked (the text could not be read, which is not verified). page_check says whether the words are on the cited page, and found_on_pages where they are. One call checks one source document.",
      parameters: {
        type: "object",
        properties: {
          doc_id: {
            type: "string",
            description: "The document quoted from, not the draft (e.g. 'doc-2').",
          },
          quotes: {
            type: "array",
            description: `The quotations attributed to this document, up to ${MAX_QUOTES_PER_CALL}.`,
            items: {
              type: "object",
              properties: {
                quote: {
                  type: "string",
                  description: "The quoted words exactly as the draft has them, without the citation.",
                },
                page: {
                  type: "string",
                  description: 'The page the draft cites, such as "3" or "41-42". For a deposition cite like 45:12-15, the page only ("45"). Omit when the draft cites no page.',
                },
              },
              required: ["quote"],
            },
          },
        },
        required: ["doc_id", "quotes"],
      },
    },
  },
] as const;

export function listQuotations(text: string): string {
  if (UNREADABLE_SOURCES.has(text)) return JSON.stringify({ error: text });
  const { quotations, short } = listDraftQuotations(text);
  return JSON.stringify({
    total: quotations.length,
    quotations: quotations.slice(0, MAX_QUOTATIONS),
    ...(quotations.length > MAX_QUOTATIONS
      ? { truncated: `Only the first ${MAX_QUOTATIONS} are listed. Tell the user the rest were not checked.` }
      : {}),
    ...(short ? { quotations_under_four_words_not_listed: short } : {}),
  });
}

export function checkRecordQuotes(text: string, args: Record<string, unknown>): string {
  const quotes = (Array.isArray(args.quotes) ? args.quotes : []).flatMap((entry) => {
    const { quote, page } = (entry ?? {}) as { quote?: unknown; page?: unknown };
    return typeof quote === "string" && quote.trim() ? [{ quote, page }] : [];
  });
  if (!quotes.length) return JSON.stringify({ error: "Pass quotes: one entry per quotation, each with its quote." });
  const check = createRecordQuoteChecker(text);
  const results = quotes.slice(0, MAX_QUOTES_PER_CALL).map(({ quote, page }) =>
    quote.length > MAX_QUOTE_CHARS
      ? {
          quote_checked: `${quote.slice(0, 200)}…`, status: "unchecked" as const,
          warnings: ["This quote is too long to check in one piece."],
        }
      : check(quote, page));
  return JSON.stringify({
    results,
    ...(quotes.length > results.length
      ? { not_checked: `${quotes.length - results.length} quotes were over the limit of ${MAX_QUOTES_PER_CALL}. Send them in another call.` }
      : {}),
  });
}
