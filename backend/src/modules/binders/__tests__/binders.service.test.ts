import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { tableDb } from "../../../__tests__/helpers/tableDb";

const mocks = vi.hoisted(() => ({
    role: "editor" as "owner" | "editor" | "viewer" | null,
    files: new Map<string, ArrayBuffer>(),
    uploads: new Map<string, ArrayBuffer>(),
    deleted: [] as string[],
    versionError: null as { message: string } | null,
    versions: [] as Record<string, unknown>[],
    doctor: false,
    redactions: vi.fn(async (): Promise<{ page: number; text: string }[]> => []),
}));
vi.mock("../../../lib/access", () => ({
    checkProjectAccess: vi.fn(async (projectId: string) =>
        mocks.role
            ? { ok: true, projectRole: mocks.role, project: { id: projectId, org_id: "org-1" } }
            : { ok: false }),
}));
vi.mock("../../../lib/audit", () => ({ recordAudit: vi.fn(async () => {}) }));
vi.mock("../../../lib/doctor", async (actual) => ({
    ...(await actual<typeof import("../../../lib/doctor")>()),
    doctorConfigured: () => mocks.doctor,
    findBadRedactions: mocks.redactions,
}));
vi.mock("../../../lib/storage", async (actual) => ({
    ...(await actual<typeof import("../../../lib/storage")>()),
    downloadFile: vi.fn(async (key: string) => mocks.files.get(key) ?? null),
    uploadFile: vi.fn(async (key: string, bytes: ArrayBuffer) => void mocks.uploads.set(key, bytes)),
    deleteFileBestEffort: vi.fn(async (key: string) => void mocks.deleted.push(key)),
}));
vi.mock("../../documents/documents.service", () => ({
    createDocumentVersion: vi.fn(async (_db: unknown, version: Record<string, unknown>) => {
        if (mocks.versionError) return { data: null, error: mocks.versionError };
        mocks.versions.push(version);
        return { data: { id: "v-new", ...version }, error: null };
    }),
}));

import { recordAudit } from "../../../lib/audit";
import { stopExtractionProcess } from "../../../lib/extraction/isolated";
import { checkBinder, createBinder } from "../binders.service";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const doc = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const caller = { userId: "user-1", userEmail: "a@example.com" };

async function pdf(pages: number, text = true): Promise<ArrayBuffer> {
    const file = await PDFDocument.create();
    const font = await file.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < pages; i++) {
        const page = file.addPage();
        if (text) page.drawText("Agreement text", { x: 72, y: 400, font });
    }
    return Uint8Array.from(await file.save()).buffer;
}

function setup() {
    const version = (n: number, file_type: string, more = {}) => ({
        id: `v${n}`, document_id: doc(n), storage_path: `file-${n}`, filename: `${n}.${file_type}`,
        file_type, size_bytes: 1000, version_number: 1, deleted_at: null, ...more,
    });
    const row = (n: number, project = PROJECT) => ({
        id: doc(n), project_id: project, status: "ready", current_version_id: `v${n}`,
    });
    return tableDb({
        documents: [row(1), row(2), row(3), row(4, "another-project"), row(5)],
        document_versions: [
            version(1, "pdf"), version(2, "pdf"), version(3, "xlsx"), version(4, "pdf"),
            version(5, "pdf", { size_bytes: 200 * 1024 * 1024 }),
        ],
    }).db;
}

const request = (exhibits: Record<string, unknown>[], more = {}) => ({
    title: "Trial Exhibits: Smith/Jones",
    exhibits: exhibits.map((exhibit, i) => ({ label: "ABC"[i], title: `Doc ${i + 1}`, ...exhibit })),
    ...more,
});

beforeEach(async () => {
    mocks.role = "editor";
    mocks.files = new Map([["file-1", await pdf(2)], ["file-2", await pdf(3, false)], ["file-4", await pdf(1)]]);
    mocks.uploads.clear();
    mocks.deleted = [];
    mocks.versions = [];
    mocks.versionError = null;
    mocks.doctor = false;
    mocks.redactions.mockReset().mockResolvedValue([]);
    vi.mocked(recordAudit).mockClear();
});
afterAll(() => stopExtractionProcess());

const check = (body: Record<string, unknown>) => checkBinder(setup(), PROJECT, caller, body);
const messages = (result: Awaited<ReturnType<typeof check>>) => {
    if (!result.ok) throw new Error("check failed");
    return result.data.findings.map((finding) => `${finding.severity} ${finding.exhibit}: ${finding.message}`);
};

describe("checkBinder", () => {
    it("counts the pages and stays quiet about clean files", async () => {
        const result = await check(request([{ documentId: doc(1) }]));
        expect(result).toEqual({ ok: true, data: { findings: [], pageCount: 3 } });
    });

    it("lists errors first, then what to look at", async () => {
        const result = await check(request([
            { documentId: doc(2), pages: "1-2", date: "May 1, 2026" },
            { documentId: doc(3) },
            { documentId: doc(1), pages: "2-9" },
        ]));
        expect(messages(result)).toEqual([
            expect.stringContaining("error B: Spreadsheets cannot go in a binder"),
            "error C: This document has only 2 pages. Change which pages to include.",
            expect.stringContaining("warning A: This is a scan with no searchable text."),
            "warning B: No date. The index will say Undated.",
            "warning C: No date. The index will say Undated.",
        ]);
        expect(result).toMatchObject({ data: { pageCount: null } });
    });

    it("treats a document of another project as missing", async () => {
        expect(messages(await check(request([{ documentId: doc(4) }])))).toEqual([
            "error A: This document is no longer in the project.",
        ]);
    });

    it("warns about failed redactions on the pages that go in", async () => {
        mocks.doctor = true;
        mocks.redactions.mockResolvedValue([{ page: 1, text: "SSN" }, { page: 2, text: "SSN" }]);
        const [finding] = messages(await check(request([{ documentId: doc(1), pages: "2" }])));
        expect(finding).toContain("Failed redaction on page 2:");
        expect(finding).not.toContain("SSN");
        mocks.redactions.mockRejectedValue(new Error("down"));
        expect(messages(await check(request([{ documentId: doc(1) }])))[0]).toContain("unchecked");
    });

    it.each([
        ["no exhibits", { title: "T", exhibits: [] }, "Add at least one exhibit."],
        ["a repeated label", request([{ documentId: doc(1) }, { documentId: doc(2), label: "a" }]), "Two exhibits are labeled a."],
        ["a malformed page list", request([{ documentId: doc(1), pages: "one" }]), "write the pages like"],
        ["a bad start page", request([{ documentId: doc(1) }], { startPage: 0 }), "first page number"],
        ["too many bytes", request([{ documentId: doc(5) }]), "too large"],
    ])("refuses %s", async (_name, body, detail) => {
        expect(await check(body)).toMatchObject({ ok: false, kind: "validation", detail: expect.stringContaining(detail) });
    });
});

describe("createBinder", () => {
    const create = (body: Record<string, unknown>, db = setup()) => createBinder(db, PROJECT, caller, body);

    it("saves one PDF to the project", async () => {
        const db = setup();
        const result = await create(request([{ documentId: doc(1) }, { documentId: doc(2) }], { exhibitSheets: false }), db);
        expect(result).toMatchObject({ ok: true, data: { filename: "Trial Exhibits Smith Jones.pdf", pageCount: 6 } });
        const documentId = result.ok ? result.data.documentId : "";
        const { data: saved } = await db.from("documents").select("*").eq("id", documentId).single();
        expect(saved).toMatchObject({ project_id: PROJECT, org_id: "org-1", user_id: "user-1", status: "ready" });
        expect(mocks.versions).toEqual([expect.objectContaining({
            document_id: documentId, file_type: "pdf", page_count: 6, source: "generated",
        })]);
        const [bytes] = mocks.uploads.values();
        expect((await PDFDocument.load(bytes)).getPageCount()).toBe(6);
        expect(recordAudit).toHaveBeenCalledWith(db, expect.objectContaining({ action: "document.generated", documentId }));
    });

    it("saves nothing when an exhibit cannot be included", async () => {
        mocks.files.set("file-1", new Uint8Array([1, 2, 3]).buffer);
        expect(await create(request([{ documentId: doc(2) }, { documentId: doc(1) }]))).toMatchObject({
            ok: false, kind: "validation", detail: expect.stringMatching(/^Exhibit B: This PDF is damaged/),
        });
        expect(mocks.uploads.size).toBe(0);
    });

    it("removes the file and the row when the version cannot be recorded", async () => {
        mocks.versionError = { message: "boom" };
        const db = setup();
        expect(await create(request([{ documentId: doc(1) }]), db)).toMatchObject({ ok: false, kind: "error" });
        expect(mocks.deleted).toEqual([...mocks.uploads.keys()]);
        const { data } = await db.from("documents").select("*").eq("user_id", "user-1");
        expect(data).toEqual([]);
    });

    it.each([["viewer", "forbidden"], [null, "not_found"]] as const)("refuses a %s", async (role, kind) => {
        mocks.role = role;
        expect(await create(request([{ documentId: doc(1) }]))).toMatchObject({ ok: false, kind });
        expect(mocks.uploads.size).toBe(0);
    });
});
