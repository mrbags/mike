// Turns an exhibit's document into the PDF that goes in the binder.
import { ConversionError, docxToPdf } from "../../lib/convert";
import { selectInBatches } from "../../lib/batchedQuery";
import {
    isLegacyOfficeDocumentType,
    isPresentationDocumentType,
    isWordDocumentType,
} from "../../lib/documentTypes";
import { attachActiveVersionPaths } from "../../lib/documentVersions";
import { logError } from "../../lib/log";
import { safeError } from "../../lib/safeError";
import { downloadFile, downloadFileIfAvailable } from "../../lib/storage";
import type { Db } from "../../lib/supabase";

// A `type` keeps the implicit index signature attachActiveVersionPaths needs.
export type BinderDocument = {
    id: string;
    status: string | null;
    current_version_id?: string | null;
    storage_path?: string | null;
    pdf_storage_path?: string | null;
    file_type?: string | null;
    size_bytes?: number | null;
};

/** The project's own documents among `ids`. Anything else is left out, so it reads as missing. */
export async function loadBinderDocuments(
    db: Db,
    projectId: string,
    ids: string[],
): Promise<Map<string, BinderDocument>> {
    const rows = await selectInBatches<BinderDocument>("binder documents", [...new Set(ids)], (batch) =>
        db
            .from("documents")
            .select("id, status, current_version_id")
            .eq("project_id", projectId)
            .in("id", batch),
    );
    await attachActiveVersionPaths(db, rows);
    return new Map(rows.map((row) => [row.id, row]));
}

export const isConvertedForBinder = (document: BinderDocument) =>
    isWordDocumentType(document.file_type) || isPresentationDocumentType(document.file_type);

function toArrayBuffer(bytes: Buffer): ArrayBuffer {
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** The exhibit as a PDF, or a sentence saying why it cannot be one. */
export async function loadExhibitPdf(
    document: BinderDocument | undefined,
): Promise<{ pdf: ArrayBuffer } | { problem: string }> {
    if (!document) return { problem: "This document is no longer in the project." };
    if (document.status === "pending" || document.status === "processing")
        return { problem: "This document is still being processed. Try again in a minute." };
    if (!document.storage_path) return { problem: "This document has no file." };

    const type = (document.file_type ?? "").toLowerCase();
    const converted = isConvertedForBinder(document);
    if (type !== "pdf" && !converted)
        return { problem: "Spreadsheets cannot go in a binder as they are. Save the pages you need as a PDF and upload that." };
    if (isLegacyOfficeDocumentType(type) && document.pdf_storage_path) {
        const rendition = await downloadFileIfAvailable(document.pdf_storage_path);
        if (rendition) return { pdf: rendition };
    }
    const source = await downloadFile(document.storage_path);
    if (!source) return { problem: "This document's file is missing. Upload it again." };
    if (!converted) return { pdf: source };
    try {
        return { pdf: toArrayBuffer(await docxToPdf(Buffer.from(source))) };
    } catch (error) {
        if (!(error instanceof ConversionError)) throw error;
        logError("binders", safeError(error));
        return { problem: "This document could not be converted to PDF. Save it as a PDF and upload that." };
    }
}
