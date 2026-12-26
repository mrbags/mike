import { describe, expect, it } from "vitest";
import {
    addSelectedDocuments,
    automaticLabel,
    binderRequest,
    emptyBinderDraft,
    moveRow,
    rowLabel,
    stampPreview,
    titleFromFilename,
} from "./exhibitBinder";

const documents = [
    { id: "d10", filename: "Email 10.pdf" },
    { id: "d2", filename: "Email 2.pdf" },
];

describe("exhibit binder draft", () => {
    it("adds a selection in filename order and never twice", () => {
        const draft = addSelectedDocuments(emptyBinderDraft("Smith v. Jones"), documents);
        expect(draft.rows.map((row) => row.title)).toEqual(["Email 2", "Email 10"]);
        expect(addSelectedDocuments(draft, documents)).toBe(draft);
    });

    it("relabels by position unless the label was typed", () => {
        const draft = addSelectedDocuments(emptyBinderDraft(""), documents);
        draft.rows[1].label = "Dep. 7";
        const moved = { ...draft, rows: moveRow(draft.rows, 1, -1), labelStyle: "plaintiff" as const };
        expect([rowLabel(moved, 0), rowLabel(moved, 1)]).toEqual(["Dep. 7", "PX-2"]);
        expect(moveRow(draft.rows, 0, -1)).toBe(draft.rows);
    });

    it("continues letters after Z", () => {
        expect([0, 25, 26, 27, 52].map((i) => automaticLabel("letters", i))).toEqual(["A", "Z", "AA", "AB", "BA"]);
    });

    it("previews the stamp and sends trimmed values", () => {
        const draft = {
            ...addSelectedDocuments(emptyBinderDraft(" Smith v. Jones "), documents.slice(0, 1)),
            stampPrefix: " SMITH ",
            startPage: "12",
        };
        expect(stampPreview(draft)).toBe("SMITH-0012");
        expect(stampPreview({ ...draft, stampPrefix: "", startPage: "" })).toBe("1");
        expect(binderRequest(draft)).toMatchObject({
            caseCaption: "Smith v. Jones", court: null, stampPrefix: "SMITH", startPage: 12,
            exhibits: [{ documentId: "d10", label: "A", title: "Email 10", date: null, pages: null }],
        });
    });

    it("numbers exhibits plainly or for the defendant", () => {
        expect(automaticLabel("numbers", 2)).toBe("3");
        expect(automaticLabel("defendant", 2)).toBe("DX-3");
    });

    it("sends every detail that was filled in, and starts at page 1", () => {
        const draft = {
            ...addSelectedDocuments(emptyBinderDraft(""), documents.slice(0, 1)),
            court: " Superior Court ",
            caseNumber: " 24 CVS 118 ",
            startPage: " ",
        };
        Object.assign(draft.rows[0], { date: " 2026-03-02 ", pages: " 1-3 " });
        expect(binderRequest(draft)).toMatchObject({
            court: "Superior Court",
            caseCaption: null,
            caseNumber: "24 CVS 118",
            stampPrefix: null,
            startPage: 1,
            exhibits: [{ date: "2026-03-02", pages: "1-3" }],
        });
    });

    it("reads a title from a filename", () => {
        expect(titleFromFilename("2026-03-02_Lease_agreement.v2.pdf")).toBe("2026-03-02 Lease agreement.v2");
        expect(titleFromFilename(".pdf")).toBe(".pdf");
    });
});
