// Exhibit binders: check a matter's documents, then save them to the matter as
// one PDF with a linked index and continuous page numbers. The PDF work runs
// in the parser process (lib/extraction/exhibitBinder.ts).
import { randomUUID } from "node:crypto";
import type {
    ExhibitBinderCheck,
    ExhibitBinderFinding,
    ExhibitBinderResult,
} from "@mike/contracts";
import { checkProjectAccess } from "../../lib/access";
import { recordAudit } from "../../lib/audit";
import { brandName } from "../../lib/brand";
import { mapWithConcurrency } from "../../lib/concurrency";
import { doctorConfigured, findBadRedactions } from "../../lib/doctor";
import { contentSha256 } from "../../lib/documentVersions";
import {
    BINDER_MAX_PAGES,
    packBinder,
    parsePageSelection,
    printableText,
} from "../../lib/exhibitBinder";
import type { ExhibitInspection } from "../../lib/extraction/exhibitBinder";
import {
    ExtractionBusyError,
    ExtractionLimitError,
    runIsolatedExtraction,
} from "../../lib/extraction/isolated";
import { logError } from "../../lib/log";
import { can } from "../../lib/permissions";
import { safeError } from "../../lib/safeError";
import { failure, internalFailure, ok, type ServiceResult } from "../../lib/serviceResult";
import { deleteFileBestEffort, generatedDocKey, uploadFile } from "../../lib/storage";
import type { Db } from "../../lib/supabase";
import { createDocumentVersion } from "../documents/documents.service";
import { parseBinderRequest, type ParsedBinderRequest } from "./binders.request";
import {
    isConvertedForBinder,
    loadBinderDocuments,
    loadExhibitPdf,
    type BinderDocument,
} from "./binders.sources";

export type Caller = { userId: string; userEmail: string | undefined };

/** Source files, their PDFs and the finished binder are all in memory at once. */
const MAX_SOURCE_BYTES = 100 * 1024 * 1024;
const TOO_LARGE =
    "These exhibits are too large for one binder (100 MB at most). Split it into volumes, and set the first page number of each to follow the last.";
const BUSY = "The server is busy with other documents. Try again in a minute.";
const PROBLEM_TEXT = {
    encrypted: "This PDF needs a password to open. Upload a copy without one.",
    unreadable: "This PDF is damaged and cannot be read. Upload it again.",
    pages: "This document does not have all of those pages.",
} as const;

async function prepare(
    db: Db,
    projectId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<{
    request: ParsedBinderRequest;
    documents: Map<string, BinderDocument>;
    orgId: string | null;
}>> {
    const access = await checkProjectAccess(projectId, caller.userId, caller.userEmail, db);
    if (!access.ok) return failure("not_found", "Project not found");
    if (!can(access.projectRole, "content.edit"))
        return failure("forbidden", "You do not have permission to add documents to this project.");
    const request = parseBinderRequest(body);
    if (!request.ok) return request;
    const documents = await loadBinderDocuments(
        db, projectId, request.data.exhibits.map((exhibit) => exhibit.documentId),
    );
    const bytes = [...documents.values()].reduce((sum, document) => sum + (document.size_bytes ?? 0), 0);
    if (bytes > MAX_SOURCE_BYTES) return failure("validation", TOO_LARGE);
    return ok({ request: request.data, documents, orgId: access.project.org_id ?? null });
}

/** What the parser's own limits mean to the person building a binder. */
function parserFailure(error: unknown) {
    if (error instanceof ExtractionLimitError) return failure("validation", TOO_LARGE);
    if (error instanceof ExtractionBusyError) return failure("conflict", BUSY);
    return null;
}

type Inspected =
    | { problem: string }
    | { pages: (ExhibitInspection & { problem: null })["pages"]; badRedactions: number[] | "unchecked" | null };

async function inspectDocument(document: BinderDocument | undefined): Promise<Inspected> {
    const loaded = await loadExhibitPdf(document);
    if ("problem" in loaded) return loaded;
    const inspection = await runIsolatedExtraction("inspectExhibit", async () => loaded.pdf);
    if (inspection.problem) return { problem: PROBLEM_TEXT[inspection.problem] };
    let badRedactions: number[] | "unchecked" | null = null;
    if (doctorConfigured()) {
        badRedactions = await findBadRedactions(loaded.pdf)
            .then((found) => found.map(({ page }) => page))
            .catch((error: unknown) => {
                logError("binders", safeError(error));
                return "unchecked" as const;
            });
    }
    return { pages: inspection.pages, badRedactions };
}

/** "page 4", "pages 2, 5 and 9", "12 pages (1, 2, 3, 4, 5, 6 and more)". */
function pageList(pages: number[]): string {
    if (pages.length === 1) return `page ${pages[0]}`;
    if (pages.length > 6) return `${pages.length} pages (${pages.slice(0, 6).join(", ")} and more)`;
    return `pages ${pages.slice(0, -1).join(", ")} and ${pages.at(-1)}`;
}

function textFindings(request: ParsedBinderRequest): ExhibitBinderFinding[] {
    const findings: ExhibitBinderFinding[] = [];
    const respelled = (exhibit: string | null, text: string | null) => {
        const printed = text && printableText(text);
        if (printed && printed !== text?.normalize("NFC"))
            findings.push({
                severity: "warning", exhibit,
                message: `Some letters cannot be printed. The binder will read "${printed}".`,
            });
    };
    for (const text of [request.court, request.caseCaption, request.caseNumber, request.title, request.stampPrefix])
        respelled(null, text);
    // An index without any dates has no date column, so nothing is missing.
    const dated = request.exhibits.some((exhibit) => exhibit.date);
    for (const { label, title, date } of request.exhibits) {
        respelled(label, label);
        respelled(label, title);
        respelled(label, date);
        if (dated && !date)
            findings.push({ severity: "warning", exhibit: label, message: "No date. The index will say Undated." });
    }
    return findings;
}

/** Everything worth knowing before the binder is built. Errors stop the build. */
export async function checkBinder(
    db: Db,
    projectId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<ExhibitBinderCheck>> {
    const prepared = await prepare(db, projectId, caller, body);
    if (!prepared.ok) return prepared;
    const { request, documents } = prepared.data;

    const ids = [...new Set(request.exhibits.map((exhibit) => exhibit.documentId))];
    let inspected: Map<string, Inspected>;
    try {
        inspected = new Map(await mapWithConcurrency(ids, 2, async (id) =>
            [id, await inspectDocument(documents.get(id))] as const));
    } catch (error) {
        const known = parserFailure(error);
        if (known) return known;
        throw error;
    }

    const findings: ExhibitBinderFinding[] = [];
    let pageCount: number | null = 0;
    for (const { documentId, label, pages } of request.exhibits) {
        const add = (severity: ExhibitBinderFinding["severity"], message: string) =>
            findings.push({ severity, exhibit: label, message });
        const result = inspected.get(documentId)!;
        if ("problem" in result) {
            add("error", result.problem);
            pageCount = null;
            continue;
        }
        const selection = parsePageSelection(pages, result.pages.length);
        if (!selection) {
            add("error", `This document has only ${result.pages.length} ${result.pages.length === 1 ? "page" : "pages"}. Change which pages to include.`);
            pageCount = null;
            continue;
        }
        if (pageCount !== null) pageCount += selection.length + (request.exhibitSheets ? 1 : 0);

        const included = [...new Set(selection)];
        const numbers = (test: (page: number) => boolean) => included.filter(test).map((page) => page + 1);
        if (result.badRedactions === "unchecked") {
            add("warning", "The redaction check did not run, so any redactions here are unchecked.");
        } else if (result.badRedactions) {
            const exposed = numbers((page) => (result.badRedactions as number[]).includes(page + 1));
            if (exposed.length)
                add("warning", `Failed redaction on ${pageList(exposed)}: the text under the box can still be copied. Redact it again before you file or send this.`);
        }
        const comments = numbers((page) => result.pages[page].comments > 0);
        if (comments.length)
            add("warning", `Comments or markup on ${pageList(comments)} will be in the binder.`);
        const scanned = numbers((page) => result.pages[page].scanned);
        if (scanned.length)
            add("warning", scanned.length === included.length
                ? "This is a scan with no searchable text. Some courts require searchable PDFs."
                : `No searchable text on ${pageList(scanned)}. Some courts require searchable PDFs.`);
        const landscape = numbers((page) => result.pages[page].landscape);
        if (landscape.length)
            add("warning", `Sideways (landscape) layout on ${pageList(landscape)}.`);
        const document = documents.get(documentId);
        if (document && isConvertedForBinder(document))
            add("warning", "Converted to PDF for the binder. Check its pages, because tracked changes still in the file will show.");
    }
    if (pageCount !== null && pageCount > BINDER_MAX_PAGES)
        findings.push({ severity: "error", exhibit: null, message: tooManyPages() });
    findings.push(...textFindings(request));
    findings.sort((a, b) => Number(a.severity === "warning") - Number(b.severity === "warning"));
    return ok({ findings, pageCount });
}

function tooManyPages() {
    return `A binder can have at most ${BINDER_MAX_PAGES.toLocaleString("en-US")} pages. Split it into volumes.`;
}

function binderFilename(title: string): string {
    const stem = title.normalize("NFC").replace(/[^\p{L}\p{M}\p{N} '&.,()-]/gu, " ")
        .replace(/\s+/g, " ").trim().slice(0, 120).replace(/[ .]+$/, "");
    return `${stem || "Exhibit binder"}.pdf`;
}

export async function createBinder(
    db: Db,
    projectId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<ExhibitBinderResult>> {
    const prepared = await prepare(db, projectId, caller, body);
    if (!prepared.ok) return prepared;
    const { request, documents, orgId } = prepared.data;

    const ids = [...new Set(request.exhibits.map((exhibit) => exhibit.documentId))];
    const loaded = await mapWithConcurrency(ids, 2, (id) => loadExhibitPdf(documents.get(id)));
    const files: Uint8Array[] = [];
    for (const [i, file] of loaded.entries()) {
        if ("problem" in file) {
            const label = request.exhibits.find((exhibit) => exhibit.documentId === ids[i])!.label;
            return failure("validation", `Exhibit ${label}: ${file.problem}`);
        }
        files.push(new Uint8Array(file.pdf));
    }
    // Converted documents can be larger than what was uploaded.
    if (files.reduce((sum, file) => sum + file.byteLength, 0) > MAX_SOURCE_BYTES)
        return failure("validation", TOO_LARGE);

    let built;
    try {
        const packed = packBinder({
            ...request,
            producer: brandName(),
            exhibits: request.exhibits.map(({ documentId, ...exhibit }) => ({
                ...exhibit, file: ids.indexOf(documentId),
            })),
        }, files);
        built = await runIsolatedExtraction("buildBinder", async () => packed);
    } catch (error) {
        const known = parserFailure(error);
        if (known) return known;
        throw error;
    }
    if (!built.ok) {
        return failure("validation", built.exhibit === null
            ? tooManyPages()
            : `Exhibit ${request.exhibits[built.exhibit].label}: ${PROBLEM_TEXT[built.problem]}`);
    }

    const filename = binderFilename(request.title);
    const saved = await saveBinder(db, { projectId, orgId, caller, filename, pdf: built.pdf, pageCount: built.pageCount });
    if (!saved.ok) return saved;
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId,
        action: "document.generated",
        title: filename,
        surface: "project",
        projectId,
        documentId: saved.data,
        detail: { exhibits: request.exhibits.length, pages: built.pageCount },
    });
    return ok({ documentId: saved.data, filename, pageCount: built.pageCount });
}

async function saveBinder(
    db: Db,
    args: {
        projectId: string;
        orgId: string | null;
        caller: Caller;
        filename: string;
        pdf: Uint8Array;
        pageCount: number;
    },
): Promise<ServiceResult<string>> {
    const { projectId, orgId, caller, filename, pdf, pageCount } = args;
    const documentId = randomUUID();
    const key = generatedDocKey(caller.userId, documentId, filename);
    const bytes = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
    await uploadFile(key, bytes, "application/pdf");
    const { error } = await db.from("documents").insert({
        id: documentId, project_id: projectId, org_id: orgId, user_id: caller.userId, status: "ready",
    });
    if (error) {
        await deleteFileBestEffort(key, "binder-rollback");
        return internalFailure(error);
    }
    const version = await createDocumentVersion(db, {
        document_id: documentId,
        storage_path: key,
        pdf_storage_path: null,
        source: "generated",
        version_number: 1,
        filename,
        file_type: "pdf",
        size_bytes: bytes.byteLength,
        page_count: pageCount,
        content_sha256: contentSha256(bytes),
    });
    if (version.error || !version.data) {
        await Promise.all([
            deleteFileBestEffort(key, "binder-rollback"),
            db.from("documents").delete().eq("id", documentId),
        ]);
        return internalFailure(version.error ?? new Error("The binder's version was not created"));
    }
    return ok(documentId);
}
