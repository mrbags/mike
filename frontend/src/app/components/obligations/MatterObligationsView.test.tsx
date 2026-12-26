import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import type { Document } from "@/app/components/shared/types";
import type {
    ContractObligation,
    ContractRegister,
    MatterObligationsResponse,
} from "@/app/lib/mikeApi";
import { MatterObligationsView } from "./MatterObligationsView";

const api = vi.hoisted(() => ({
    getMatterObligations: vi.fn(),
    readContractObligations: vi.fn(),
    updateContractRegister: vi.fn(),
    updateContractObligation: vi.fn(),
    deleteContractRegister: vi.fn(),
    getObligationsCalendar: vi.fn(),
}));
vi.mock("@/app/lib/mikeApi", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/app/lib/mikeApi")>()),
    ...api,
}));
vi.mock("@/app/components/projects/ProjectWorkspace", () => ({
    ProjectSectionToolbar: ({ actions }: { actions?: ReactNode }) => (
        <div data-testid="toolbar">{actions}</div>
    ),
}));

function obligation(overrides: Partial<ContractObligation> = {}): ContractObligation {
    return {
        id: "o1",
        registerId: "r1",
        obligor: "Beta",
        obligee: "Acme",
        category: "renewal",
        description: "Give notice of non-renewal",
        clauseRef: "8.3",
        quote: "not less than ninety (90) days before expiry",
        quoteFound: true,
        kind: "relative",
        condition: null,
        consequence: "Renews for 12 months",
        leadDays: 45,
        note: null,
        computedDate: "2098-10-02",
        overrideDate: null,
        overrideReason: null,
        dueDate: "2098-10-02",
        actBy: null,
        frequency: null,
        upcoming: [],
        explanation: ["Count 90 days back."],
        waitingFor: null,
        status: "proposed",
        verifiedAt: null,
        ...overrides,
    };
}
function register(overrides: Partial<ContractRegister> = {}): ContractRegister {
    return {
        id: "r1",
        documentId: "d1",
        title: "Supply Agreement",
        state: "ready",
        error: null,
        parties: ["Acme", "Beta"],
        effectiveDate: "2097-01-01",
        expiryDate: "2098-12-31",
        renewalMonths: 12,
        nextExpiryDate: "2099-12-31",
        termQuote: null,
        governingLaw: null,
        events: [{ name: "termination", label: "Termination", date: null }],
        businessDayCalendar: "federal",
        usesBusinessDays: false,
        businessDayQuote: null,
        noticeQuote: null,
        warnings: [],
        obligations: [obligation()],
        ...overrides,
    };
}
function respond(registers: ContractRegister[], canEdit = true) {
    api.getMatterObligations.mockResolvedValue({
        registers,
        canEdit,
    } satisfies MatterObligationsResponse);
}
const documents = [
    { id: "d1", filename: "supply.pdf", file_type: "pdf" },
    { id: "d2", filename: "lease.docx", file_type: "docx" },
    { id: "d3", filename: "budget.xlsx", file_type: "xlsx" },
] as Document[];
const view = (search = "") =>
    render(<MatterObligationsView projectId="p1" documents={documents} search={search} />);

beforeEach(() => {
    for (const mock of Object.values(api)) mock.mockReset().mockResolvedValue(undefined);
    api.updateContractRegister.mockResolvedValue({ reopened: 0 });
});
afterEach(() => vi.useRealTimers());

describe("MatterObligationsView", () => {
    it("offers only PDF and Word documents not already in the register", async () => {
        respond([register()]);
        view();
        await screen.findByText("Give notice of non-renewal");
        fireEvent.click(screen.getByRole("button", { name: "Add contract" }));
        fireEvent.pointerDown(await screen.findByLabelText("Signed contract"), { button: 0, ctrlKey: false });
        fireEvent.click(await screen.findByText("lease.docx"));
        expect(screen.queryByText("budget.xlsx")).toBeNull();
        expect(screen.queryByText("supply.pdf")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Read contract" }));
        await waitFor(() => expect(api.readContractObligations).toHaveBeenCalledWith("p1", "d2"));
    });

    it("shows the clause and verifies an obligation", async () => {
        respond([register({ obligations: [obligation({ quoteFound: false })] })]);
        view();
        fireEvent.click(await screen.findByRole("button", { name: /Give notice of non-renewal/ }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText(/ninety \(90\) days/)).toBeTruthy();
        expect(within(dialog).getByText(/exact words were not found/)).toBeTruthy();
        fireEvent.click(within(dialog).getByRole("button", { name: "Mark verified" }));
        await waitFor(() =>
            expect(api.updateContractObligation).toHaveBeenCalledWith("p1", "o1", { status: "verified" }),
        );
    });

    it("saves an event date with the terms", async () => {
        respond([register()]);
        view();
        fireEvent.click(await screen.findByRole("button", { name: /Terms and events/ }));
        fireEvent.change(await screen.findByLabelText("Termination"), { target: { value: "2098-03-01" } });
        fireEvent.click(screen.getByRole("button", { name: "Save and recompute" }));
        await waitFor(() =>
            expect(api.updateContractRegister).toHaveBeenCalledWith(
                "p1",
                "r1",
                expect.objectContaining({ events: { termination: "2098-03-01" }, expiryDate: "2098-12-31" }),
            ),
        );
    });

    it("moves a renewed contract to its next term", async () => {
        respond([register({ effectiveDate: "2019-01-01", expiryDate: "2020-12-31", nextExpiryDate: "2021-12-31" })]);
        view();
        fireEvent.click(await screen.findByRole("button", { name: "Move to the renewed term" }));
        await waitFor(() =>
            expect(api.updateContractRegister).toHaveBeenCalledWith("p1", "r1", { expiryDate: "2021-12-31" }),
        );
    });

    it("picks up a contract when its reading finishes", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        respond([register({ state: "reading", obligations: [] })]);
        view();
        expect(await screen.findByText(/is reading this contract/)).toBeTruthy();
        respond([register()]);
        await act(() => vi.advanceTimersByTimeAsync(4100));
        expect(await screen.findByText("Give notice of non-renewal")).toBeTruthy();
    });

    it("offers another try after a failed reading", async () => {
        respond([register({ state: "failed", error: "No text could be read from this document.", obligations: [] })]);
        view();
        expect((await screen.findByRole("alert")).textContent).toContain("No text could be read");
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await waitFor(() => expect(api.readContractObligations).toHaveBeenCalledWith("p1", "d1"));
    });

    it("lets a viewer read but not change anything", async () => {
        respond([register()], false);
        view();
        fireEvent.click(await screen.findByRole("button", { name: /Give notice of non-renewal/ }));
        await screen.findByRole("dialog");
        for (const name of ["Mark verified", "Dismiss", "Change date", "Add contract"])
            expect(screen.queryByRole("button", { name })).toBeNull();
    });

    it("only downloads a calendar once something is verified", async () => {
        respond([register()]);
        view();
        const button = await screen.findByRole("button", { name: /Download calendar/ });
        expect((button as HTMLButtonElement).disabled).toBe(true);
    });
});
