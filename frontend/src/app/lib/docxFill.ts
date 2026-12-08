import JSZip from "jszip";

const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const XML_NS = "http://www.w3.org/XML/1998/namespace";
const DOCUMENT_PART = "word/document.xml";

/** One placeholder to replace in a DOCX body. */
export interface DocxReplacement {
  /** Literal placeholder text, as it reads in the paragraph. */
  find: string;
  /** Text that replaces it. */
  value: string;
  /** Text that must come right before the placeholder; it is kept. */
  before?: string;
  /** Text that must come right after the placeholder; it is kept. */
  after?: string;
  /**
   * Which match to replace, counted from 1 across the whole document. When
   * omitted every match is replaced.
   */
  occurrence?: number;
}

/** A highlighted stretch of text, in reading order. */
export interface DocxHighlight {
  paragraph: number;
  text: string;
}

export interface DocxFillResult {
  bytes: Uint8Array;
  /** `find` strings that matched nothing (or not the requested occurrence). */
  unmatched: string[];
}

interface TextSlot {
  node: Element;
  run: Element;
  start: number;
  end: number;
}

/** A text node's characters; an empty `<w:t/>` reads as "". */
function textOf(node: Element): string {
  return node.textContent || "";
}

function paragraphsOf(doc: Document): Element[] {
  const body = doc.getElementsByTagNameNS(W_NS, "body")[0];
  if (!body) throw new Error("The document has no body");
  return Array.from(body.getElementsByTagNameNS(W_NS, "p")).filter(
    // Text boxes nest paragraphs inside runs; their text is read once, as
    // part of the paragraph they are anchored in.
    (p) => !hasAncestor(p.parentElement, "p"),
  );
}

function hasAncestor(node: Element | null, localName: string): boolean {
  for (let current = node; current; current = current.parentElement) {
    if (current.namespaceURI === W_NS && current.localName === localName) {
      return true;
    }
  }
  return false;
}

function enclosingRun(node: Element): Element | null {
  for (let current = node.parentElement; current; current = current.parentElement) {
    if (current.namespaceURI === W_NS && current.localName === "r") return current;
  }
  return null;
}

function textSlots(paragraph: Element): { text: string; slots: TextSlot[] } {
  const slots: TextSlot[] = [];
  let text = "";
  for (const node of Array.from(paragraph.getElementsByTagNameNS(W_NS, "t"))) {
    const run = enclosingRun(node);
    if (!run) continue;
    const value = textOf(node);
    slots.push({ node, run, start: text.length, end: text.length + value.length });
    text += value;
  }
  return { text, slots };
}

function isHighlighted(run: Element): boolean {
  const props = run.getElementsByTagNameNS(W_NS, "rPr")[0];
  return !!props && props.getElementsByTagNameNS(W_NS, "highlight").length > 0;
}

function clearHighlight(run: Element) {
  const props = run.getElementsByTagNameNS(W_NS, "rPr")[0];
  if (!props) return;
  for (const mark of Array.from(props.getElementsByTagNameNS(W_NS, "highlight"))) {
    mark.remove();
  }
}

function setText(node: Element, value: string) {
  node.textContent = value;
  if (value !== value.trim()) node.setAttributeNS(XML_NS, "xml:space", "preserve");
}

/**
 * Replaces `[start, end)` of a paragraph's text with `value`. The first run the
 * match touches keeps its formatting and receives the new text; the rest of
 * the matched characters are removed. Every touched run loses its highlight,
 * since the placeholder has been answered.
 */
function replaceRange(slots: TextSlot[], start: number, end: number, value: string) {
  let placed = false;
  for (const slot of slots) {
    if (slot.end <= start || slot.start >= end) continue;
    const text = textOf(slot.node);
    const from = Math.max(start, slot.start) - slot.start;
    const to = Math.min(end, slot.end) - slot.start;
    const insert = placed ? "" : value;
    placed = true;
    setText(slot.node, text.slice(0, from) + insert + text.slice(to));
    clearHighlight(slot.run);
  }
}

async function loadDocument(input: ArrayBuffer | Uint8Array) {
  const zip = await JSZip.loadAsync(input);
  const part = zip.file(DOCUMENT_PART);
  if (!part) throw new Error("The file is not a Word document");
  const doc = new DOMParser().parseFromString(await part.async("string"), "application/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) {
    throw new Error("The Word document could not be read");
  }
  return { zip, doc };
}

/** Lists the document's highlighted text, merging adjacent highlighted runs. */
export async function listDocxHighlights(
  input: ArrayBuffer | Uint8Array,
): Promise<DocxHighlight[]> {
  const { doc } = await loadDocument(input);
  const highlights: DocxHighlight[] = [];
  paragraphsOf(doc).forEach((paragraph, index) => {
    let current: DocxHighlight | null = null;
    let lastRun: Element | null = null;
    for (const slot of textSlots(paragraph).slots) {
      if (slot.run === lastRun) {
        if (current) current.text += textOf(slot.node);
        continue;
      }
      lastRun = slot.run;
      if (isHighlighted(slot.run)) {
        if (!current) {
          current = { paragraph: index, text: "" };
          highlights.push(current);
        }
        current.text += textOf(slot.node);
      } else if (textOf(slot.node) !== "") {
        current = null;
      }
    }
  });
  return highlights.filter((highlight) => highlight.text.trim() !== "");
}

interface Match {
  paragraph: number;
  start: number;
  end: number;
  value: string;
  find: string;
}

function matchesOf(texts: readonly string[], replacement: DocxReplacement): Match[] {
  const before = replacement.before ?? "";
  const after = replacement.after ?? "";
  const needle = before + replacement.find + after;
  const found: Match[] = [];
  texts.forEach((text, paragraph) => {
    for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) {
      const start = at + before.length;
      found.push({
        paragraph,
        start,
        end: start + replacement.find.length,
        value: replacement.value,
        find: replacement.find,
      });
    }
  });
  if (replacement.occurrence === undefined) return found;
  const chosen = found[replacement.occurrence - 1];
  return chosen ? [chosen] : [];
}

/**
 * Fills placeholders in a DOCX's main body. Matching works on each
 * paragraph's visible text, so a placeholder split across several runs (as
 * Word often saves them) is still found. Every replacement is located in the
 * original text before any is applied, so `occurrence` always counts the
 * template's own placeholders.
 */
export async function fillDocx(
  input: ArrayBuffer | Uint8Array,
  replacements: readonly DocxReplacement[],
): Promise<DocxFillResult> {
  const { zip, doc } = await loadDocument(input);
  const paragraphs = paragraphsOf(doc).map(textSlots);
  const texts = paragraphs.map((paragraph) => paragraph.text);
  const unmatched: string[] = [];
  const matches: Match[] = [];

  for (const replacement of replacements) {
    if (replacement.find === "") throw new Error("A placeholder cannot be empty");
    const found = matchesOf(texts, replacement);
    if (found.length === 0) unmatched.push(replacement.find);
    matches.push(...found);
  }

  // Apply from the end of each paragraph backwards, so the offsets of the
  // matches still to be applied stay valid.
  matches.sort((a, b) => a.paragraph - b.paragraph || b.start - a.start);
  for (let index = 1; index < matches.length; index += 1) {
    const later = matches[index - 1];
    const earlier = matches[index];
    if (later.paragraph === earlier.paragraph && earlier.end > later.start) {
      throw new Error(
        `Placeholders "${earlier.find}" and "${later.find}" overlap`,
      );
    }
  }
  for (const match of matches) {
    replaceRange(paragraphs[match.paragraph].slots, match.start, match.end, match.value);
  }

  zip.file(DOCUMENT_PART, new XMLSerializer().serializeToString(doc));
  const bytes = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
  });
  return { bytes, unmatched };
}
