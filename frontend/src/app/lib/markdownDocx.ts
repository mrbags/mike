import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from "docx";

/**
 * Turns the small Markdown subset authored templates use into a DOCX:
 *
 *   # Title          centered, bold title
 *   ## Heading       section heading
 *   - item           bulleted paragraph
 *   ---              page break
 *   **bold**, *italic*, ==highlighted==, and \\ escapes inline
 *
 * Underscores are literal, so signature lines can be written as ______.
 *
 * Paragraphs are separated by a blank line; a single newline inside a
 * paragraph is a line break (for addresses and signature blocks).
 */

interface Span {
  text: string;
  bold: boolean;
  italics: boolean;
  highlight: boolean;
}

const MARKERS: Array<{ token: string; style: "bold" | "italics" | "highlight" }> = [
  { token: "**", style: "bold" },
  { token: "==", style: "highlight" },
  { token: "*", style: "italics" },
];

/** Splits inline Markdown into styled spans. Unclosed markers stay literal. */
export function parseInline(source: string): Span[] {
  const spans: Span[] = [];
  const state = { bold: false, italics: false, highlight: false };
  let text = "";
  const flush = () => {
    if (text) spans.push({ text, ...state });
    text = "";
  };
  const closes = (token: string, from: number) => {
    for (let i = from; i < source.length; i += 1) {
      if (source[i] === "\\") i += 1;
      else if (source.startsWith(token, i)) return true;
    }
    return false;
  };
  for (let i = 0; i < source.length; ) {
    if (source[i] === "\\" && i + 1 < source.length) {
      text += source[i + 1];
      i += 2;
      continue;
    }
    const marker = MARKERS.find(({ token }) => source.startsWith(token, i));
    if (marker && (state[marker.style] || closes(marker.token, i + marker.token.length))) {
      flush();
      state[marker.style] = !state[marker.style];
      i += marker.token.length;
      continue;
    }
    text += source[i];
    i += 1;
  }
  flush();
  return spans;
}

/** Escapes characters that would otherwise start Markdown formatting. */
export function escapeMarkdown(value: string): string {
  return value.replace(/[\\*=#-]/g, (char) => `\\${char}`);
}

function runs(source: string, extra: { bold?: boolean; size?: number } = {}): TextRun[] {
  return source.split("\n").flatMap((line, index) =>
    parseInline(line).map(
      (span, spanIndex) =>
        new TextRun({
          text: span.text,
          bold: span.bold || extra.bold,
          italics: span.italics,
          highlight: span.highlight ? "yellow" : undefined,
          size: extra.size,
          break: index > 0 && spanIndex === 0 ? 1 : undefined,
        }),
    ),
  );
}

function blockToParagraph(block: string): Paragraph {
  if (block === "---") return new Paragraph({ children: [new PageBreak()] });
  if (block.startsWith("# ")) {
    return new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: runs(block.slice(2), { bold: true, size: 28 }),
    });
  }
  if (block.startsWith("## ")) {
    return new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 240, after: 120 },
      children: runs(block.slice(3), { bold: true }),
    });
  }
  if (block.startsWith("- ")) {
    return new Paragraph({
      bullet: { level: 0 },
      spacing: { after: 80 },
      children: runs(block.slice(2)),
    });
  }
  return new Paragraph({ spacing: { after: 160 }, children: runs(block) });
}

/** Splits Markdown into blocks; each bullet line is its own block. */
export function markdownBlocks(markdown: string): string[] {
  return markdown
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .flatMap((block) => {
      const lines = block.split("\n").map((line) => line.trimEnd());
      return lines.every((line) => line.startsWith("- ")) ? lines : [lines.join("\n")];
    })
    .map((block) => block.trim())
    .filter((block) => block !== "");
}

/** Builds a Word document from authored Markdown. */
export async function markdownToDocx(markdown: string, title: string): Promise<Uint8Array> {
  const document = new Document({
    title,
    creator: "Mike",
    styles: {
      default: {
        document: { run: { font: "Times New Roman", size: 24 } },
        title: { run: { font: "Times New Roman", color: "000000" } },
        heading2: { run: { font: "Times New Roman", color: "000000", size: 24 } },
      },
    },
    sections: [
      {
        properties: {
          page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } },
        },
        children: markdownBlocks(markdown).map(blockToParagraph),
      },
    ],
  });
  return new Uint8Array(await Packer.toArrayBuffer(document));
}
