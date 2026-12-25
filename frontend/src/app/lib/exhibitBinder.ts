// The exhibit binder form's draft: which documents are in it, in what order,
// and how each exhibit is labeled. Pure, so the modal only renders it.
import type { ExhibitBinderRequest, ExhibitBinderStampPosition } from "@mike/contracts";
import type { Document } from "@/app/components/shared/types";

export type ExhibitLabelStyle = "letters" | "numbers" | "plaintiff" | "defendant";

export const LABEL_STYLE_OPTIONS: { value: ExhibitLabelStyle; label: string }[] = [
    { value: "letters", label: "A, B, C" },
    { value: "numbers", label: "1, 2, 3" },
    { value: "plaintiff", label: "PX-1, PX-2 (plaintiff)" },
    { value: "defendant", label: "DX-1, DX-2 (defendant)" },
];

export const STAMP_POSITION_OPTIONS: { value: ExhibitBinderStampPosition; label: string }[] = [
    { value: "bottom-right", label: "Bottom right" },
    { value: "bottom-center", label: "Bottom center" },
    { value: "top-right", label: "Top right" },
];

export type ExhibitRow = {
    /** Stable for React; one document can be two exhibits. */
    key: string;
    documentId: string;
    filename: string;
    /** What the user typed, or null to follow the label style and order. */
    label: string | null;
    title: string;
    date: string;
    pages: string;
};

export type ExhibitBinderDraft = {
    title: string;
    court: string;
    caseCaption: string;
    caseNumber: string;
    labelStyle: ExhibitLabelStyle;
    stampPrefix: string;
    stampPosition: ExhibitBinderStampPosition;
    startPage: string;
    exhibitSheets: boolean;
    rows: ExhibitRow[];
};

export function emptyBinderDraft(caseCaption: string): ExhibitBinderDraft {
    return {
        title: "Trial Exhibits",
        court: "",
        caseCaption,
        caseNumber: "",
        labelStyle: "letters",
        stampPrefix: "",
        stampPosition: "bottom-right",
        startPage: "1",
        exhibitSheets: true,
        rows: [],
    };
}

/** "2026-03-02_Lease agreement.pdf" reads as "2026-03-02 Lease agreement". */
export function titleFromFilename(filename: string): string {
    return filename.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_\s]+/g, " ").trim() || filename;
}

export function exhibitRow(document: Pick<Document, "id" | "filename">): ExhibitRow {
    return {
        key: crypto.randomUUID(),
        documentId: document.id,
        filename: document.filename,
        label: null,
        title: titleFromFilename(document.filename),
        date: "",
        pages: "",
    };
}

/** Adds the selected documents that are not exhibits yet, in filename order. */
export function addSelectedDocuments(
    draft: ExhibitBinderDraft,
    documents: Pick<Document, "id" | "filename">[],
): ExhibitBinderDraft {
    const present = new Set(draft.rows.map((row) => row.documentId));
    const added = documents
        .filter((document) => !present.has(document.id))
        .sort((a, b) => a.filename.localeCompare(b.filename, undefined, { numeric: true }))
        .map(exhibitRow);
    return added.length ? { ...draft, rows: [...draft.rows, ...added] } : draft;
}

export function moveRow(rows: ExhibitRow[], index: number, offset: -1 | 1): ExhibitRow[] {
    const target = index + offset;
    if (target < 0 || target >= rows.length) return rows;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
}

/** A to Z, then AA, AB. */
function letters(index: number): string {
    const rest = Math.floor(index / 26);
    return (rest > 0 ? letters(rest - 1) : "") + String.fromCharCode(65 + (index % 26));
}

export function automaticLabel(style: ExhibitLabelStyle, index: number): string {
    if (style === "letters") return letters(index);
    if (style === "numbers") return String(index + 1);
    return `${style === "plaintiff" ? "PX" : "DX"}-${index + 1}`;
}

export function rowLabel(draft: ExhibitBinderDraft, index: number): string {
    return draft.rows[index].label ?? automaticLabel(draft.labelStyle, index);
}

/** How the first page will be stamped, matching the server's format. */
export function stampPreview(draft: ExhibitBinderDraft): string {
    const page = draft.startPage.trim() || "1";
    const prefix = draft.stampPrefix.trim();
    return prefix ? `${prefix}-${page.padStart(4, "0")}` : page;
}

export function binderRequest(draft: ExhibitBinderDraft): ExhibitBinderRequest {
    return {
        title: draft.title.trim(),
        court: draft.court.trim() || null,
        caseCaption: draft.caseCaption.trim() || null,
        caseNumber: draft.caseNumber.trim() || null,
        stampPrefix: draft.stampPrefix.trim() || null,
        stampPosition: draft.stampPosition,
        startPage: Number(draft.startPage.trim() || "1"),
        exhibitSheets: draft.exhibitSheets,
        exhibits: draft.rows.map((row, index) => ({
            documentId: row.documentId,
            label: rowLabel(draft, index).trim(),
            title: row.title.trim(),
            date: row.date.trim() || null,
            pages: row.pages.trim() || null,
        })),
    };
}
