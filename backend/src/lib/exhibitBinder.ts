// What an exhibit binder is, without the PDF work: the shape the parser child
// is handed, page selections, stamp labels, and the text its fonts can print.
// The approach (check the files first, then number, stamp and index them in
// one pass) follows bundlebuild (https://github.com/kevanwee/bundlebuild, MIT).
import type { ExhibitBinderStampPosition } from "@mike/contracts";

export type BinderExhibit = {
  /** Which of the packed files this exhibit is taken from. */
  file: number;
  label: string;
  title: string;
  date: string | null;
  /** Such as "1-3, 7"; null for the whole document. */
  pages: string | null;
};

export type BinderSpec = {
  title: string;
  court: string | null;
  caseCaption: string | null;
  caseNumber: string | null;
  stampPrefix: string | null;
  stampPosition: ExhibitBinderStampPosition;
  startPage: number;
  exhibitSheets: boolean;
  /** Written to the file's Producer property. */
  producer: string;
  exhibits: BinderExhibit[];
};

/** More pages than this is several volumes, not one file. */
export const BINDER_MAX_PAGES = 3_000;

const RANGE = /^(\d{1,5})(?:\s*[-–]\s*(\d{1,5}))?$/;

/**
 * The 0-based pages a selection names, in the order written, or null when it
 * is malformed or names a page the document does not have. Without a page
 * count only the form is checked.
 */
export function parsePageSelection(selection: string | null, pageCount?: number): number[] | null {
  if (selection === null) return Array.from({ length: pageCount ?? 0 }, (_, i) => i);
  const pages: number[] = [];
  for (const part of selection.split(",")) {
    const match = RANGE.exec(part.trim());
    if (!match) return null;
    const first = Number(match[1]);
    const last = match[2] === undefined ? first : Number(match[2]);
    if (first < 1 || last < first || last > (pageCount ?? Infinity)) return null;
    if (pages.length + last - first + 1 > BINDER_MAX_PAGES) return null;
    for (let page = first; page <= last; page++) pages.push(page - 1);
  }
  return pages;
}

/** "12", or "SMITH-0012" with a prefix. */
export function stampLabel(prefix: string | null, page: number): string {
  return prefix ? `${prefix}-${String(page).padStart(4, "0")}` : String(page);
}

// The PDF standard fonts print Windows-1252 only.
const CP1252_EXTRAS = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const LETTER_FALLBACKS: Record<string, string> = {
  ł: "l", Ł: "L", đ: "d", Đ: "D", ı: "i", ħ: "h", Ħ: "H", "\u2011": "-", "\u2010": "-", "\u2212": "-",
};
const printable = (char: string) =>
  /^[\x20-\x7e\xa1-\xac\xae-\xff]$/.test(char) || CP1252_EXTRAS.includes(char);

/** The text as the binder's fonts can print it: "Kovačević" becomes "Kovacevic". */
export function printableText(text: string): string {
  return Array.from(text.normalize("NFC").replace(/\s+/g, " ").trim(), (char) => {
    if (printable(char)) return char;
    if (LETTER_FALLBACKS[char]) return LETTER_FALLBACKS[char];
    const base = Array.from(char.normalize("NFKD").replace(/\p{M}/gu, ""));
    return base.length && base.every(printable) ? base.join("") : /\p{Cf}/u.test(char) ? "" : "?";
  }).join("");
}

/** One buffer for the parser child, which takes a single one: the header's length, the header, then the files. */
export function packBinder(spec: BinderSpec, files: Uint8Array[]): ArrayBuffer {
  const header = new TextEncoder().encode(
    JSON.stringify({ spec, sizes: files.map((file) => file.byteLength) }),
  );
  const packed = new Uint8Array(4 + header.byteLength + files.reduce((sum, file) => sum + file.byteLength, 0));
  new DataView(packed.buffer).setUint32(0, header.byteLength);
  packed.set(header, 4);
  let offset = 4 + header.byteLength;
  for (const file of files) {
    packed.set(file, offset);
    offset += file.byteLength;
  }
  return packed.buffer;
}

export function unpackBinder(packed: ArrayBuffer): { spec: BinderSpec; files: Uint8Array[] } {
  const headerLength = new DataView(packed).getUint32(0);
  const { spec, sizes } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(packed, 4, headerLength)),
  ) as { spec: BinderSpec; sizes: number[] };
  let offset = 4 + headerLength;
  const files = sizes.map((size) => {
    const file = new Uint8Array(packed, offset, size);
    offset += size;
    return file;
  });
  return { spec, files };
}
