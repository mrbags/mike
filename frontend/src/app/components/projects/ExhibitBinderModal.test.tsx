import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addSelectedDocuments, emptyBinderDraft } from "@/app/lib/exhibitBinder";
import type { Document } from "@/app/components/shared/types";
import { ExhibitBinderModal } from "./ExhibitBinderModal";

const api = vi.hoisted(() => ({ check: vi.fn(), create: vi.fn() }));
vi.mock("@/app/lib/mikeApi", () => ({
    checkExhibitBinder: api.check,
    createExhibitBinder: api.create,
}));
const notify = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("@/app/lib/userFacingError", () => ({
    isAbortError: () => false,
    notifyError: notify.error,
    notifySuccess: notify.success,
}));

const documents = [
    { id: "d1", filename: "Lease.pdf" },
    { id: "d2", filename: "Notice.pdf" },
] as Document[];
const onClose = vi.fn();
const onBuilt = vi.fn(async () => {});

function Harness({ selected = documents }: { selected?: Document[] }) {
    const [draft, setDraft] = useState(() => addSelectedDocuments(emptyBinderDraft("Smith v. Jones"), selected));
    return (
        <ExhibitBinderModal
            open projectId="p1" documents={documents} draft={draft}
            onDraftChange={setDraft} onClose={onClose} onBuilt={onBuilt}
        />
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    api.check.mockResolvedValue({ findings: [], pageCount: 9 });
    api.create.mockResolvedValue({ documentId: "new", filename: "Trial Exhibits.pdf", pageCount: 10 });
});

describe("ExhibitBinderModal", () => {
    it("checks the files first, then builds what was checked", async () => {
        const user = userEvent.setup();
        render(<Harness />);
        await user.click(screen.getByRole("button", { name: "Check files" }));
        expect(await screen.findByText("Ready: 9 numbered pages plus the index.")).toBeInTheDocument();
        expect(api.create).not.toHaveBeenCalled();
        await user.click(screen.getByRole("button", { name: "Build binder" }));
        await waitFor(() => expect(onBuilt).toHaveBeenCalled());
        expect(api.create).toHaveBeenCalledWith("p1", api.check.mock.calls[0][1]);
        expect(notify.success).toHaveBeenCalledWith("Trial Exhibits.pdf saved to this project (10 pages)");
        expect(onClose).toHaveBeenCalled();
    });

    it("asks for a new check after an edit", async () => {
        const user = userEvent.setup();
        render(<Harness />);
        await user.click(screen.getByRole("button", { name: "Check files" }));
        await screen.findByRole("button", { name: "Build binder" });
        await user.click(screen.getByRole("button", { name: "Move exhibit B up" }));
        expect(screen.getByRole("button", { name: "Check files" })).toBeEnabled();
        expect(screen.getByRole("textbox", { name: "Description of exhibit A" })).toHaveValue("Notice");
    });

    it("shows each problem on its exhibit and keeps the binder unbuilt", async () => {
        api.check.mockResolvedValue({
            pageCount: null,
            findings: [
                { severity: "error", exhibit: "B", message: "This PDF needs a password to open." },
                { severity: "warning", exhibit: "A", message: "This is a scan." },
            ],
        });
        const user = userEvent.setup();
        render(<Harness />);
        await user.click(screen.getByRole("button", { name: "Check files" }));
        expect(await screen.findByText("1 problem to fix before the binder can be built.")).toBeInTheDocument();
        expect(screen.getByRole("listitem", { name: "Exhibit B" })).toHaveTextContent("Fix: This PDF needs a password to open.");
        expect(screen.getByRole("listitem", { name: "Exhibit A" })).toHaveTextContent("Check: This is a scan.");
        expect(screen.queryByRole("button", { name: "Build binder" })).not.toBeInTheDocument();
    });

    it("keeps the dialog open when the build fails", async () => {
        api.create.mockRejectedValue(new Error("no"));
        const user = userEvent.setup();
        render(<Harness />);
        await user.click(screen.getByRole("button", { name: "Check files" }));
        await user.click(await screen.findByRole("button", { name: "Build binder" }));
        await waitFor(() => expect(notify.error).toHaveBeenCalled());
        expect(onClose).not.toHaveBeenCalled();
        expect(onBuilt).not.toHaveBeenCalled();
    });

    it("starts empty and adds documents from the project", async () => {
        const user = userEvent.setup();
        render(<Harness selected={[]} />);
        expect(screen.getByRole("button", { name: "Check files" })).toBeDisabled();
        await user.click(screen.getByRole("button", { name: "Add a document" }));
        await user.click(await screen.findByRole("menuitem", { name: "Notice.pdf" }));
        expect(screen.getByRole("listitem", { name: "Exhibit A" })).toHaveTextContent("Notice.pdf");
        expect(screen.getByRole("button", { name: "Check files" })).toBeEnabled();
    });

    it("goes back to the automatic label when a typed one is cleared", async () => {
        const user = userEvent.setup();
        render(<Harness />);
        const label = screen.getByRole("textbox", { name: "Label of exhibit 1" });
        await user.clear(label);
        await user.tab();
        expect(label).toHaveValue("A");
    });
});
