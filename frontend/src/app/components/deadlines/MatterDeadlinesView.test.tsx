import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import type {
    DeadlineRuleSetSummary,
    MatterDeadline,
    MatterDeadlinesResponse,
} from "@/app/lib/mikeApi";
import { MatterDeadlinesView } from "./MatterDeadlinesView";

const api = vi.hoisted(() => ({
    listDeadlineRuleSets: vi.fn(),
    getMatterDeadlines: vi.fn(),
    updateMatterDeadline: vi.fn(),
    syncMatterDeadlines: vi.fn(),
    previewMatterDeadlines: vi.fn(),
}));

vi.mock("@/app/lib/mikeApi", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/app/lib/mikeApi")>()),
    listDeadlineRuleSets: (...args: unknown[]) => api.listDeadlineRuleSets(...args),
    getMatterDeadlines: (...args: unknown[]) => api.getMatterDeadlines(...args),
    updateMatterDeadline: (...args: unknown[]) => api.updateMatterDeadline(...args),
    syncMatterDeadlines: (...args: unknown[]) => api.syncMatterDeadlines(...args),
    previewMatterDeadlines: (...args: unknown[]) =>
        api.previewMatterDeadlines(...args),
}));

vi.mock("@/app/components/projects/ProjectWorkspace", () => ({
    ProjectSectionToolbar: ({ actions }: { actions?: ReactNode }) => (
        <div data-testid="toolbar">{actions}</div>
    ),
}));

const ruleSet: DeadlineRuleSetSummary = {
    id: "us-nc-civil",
    name: "North Carolina civil (superior and district court)",
    jurisdiction: "North Carolina",
    verifiedAsOf: "2026-12-07",
    caveat: "Check local rules.",
    serviceMethods: ["personal", "mail"],
    triggers: [
        {
            id: "complaint_served",
            label: "Complaint served on the defendant",
            help: "The date the defendant was served.",
            asksServiceMethod: false,
            facts: [],
            rules: [],
        },
    ],
};

function deadline(overrides: Partial<MatterDeadline> = {}): MatterDeadline {
    return {
        id: "d1",
        triggerRowId: "t1",
        ruleId: "answer",
        title: "Answer due",
        citation: "N.C. R. Civ. P. 12(a)(1)",
        computedDate: "2099-03-02",
        overrideDate: null,
        overrideReason: null,
        dueDate: "2099-03-02",
        confidence: "high",
        needsVerification: false,
        explanation: ["Start from the service date.", "Add 30 days."],
        note: null,
        status: "proposed",
        verifiedBy: null,
        verifiedAt: null,
        calendar: { synced: false, syncedDate: null, stale: false },
        ...overrides,
    };
}

function response(
    overrides: Partial<MatterDeadlinesResponse> = {},
): MatterDeadlinesResponse {
    return {
        triggers: [
            {
                id: "t1",
                ruleSetId: "us-nc-civil",
                triggerId: "complaint_served",
                triggerDate: "2099-01-31",
                serviceMethod: null,
                facts: {},
                label: null,
                createdAt: "2099-01-31T00:00:00Z",
                updatedAt: "2099-01-31T00:00:00Z",
            },
        ],
        deadlines: [deadline()],
        canEdit: true,
        calendar: { available: true, connected: true, writeEnabled: true },
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    api.listDeadlineRuleSets.mockResolvedValue([ruleSet]);
});

describe("MatterDeadlinesView", () => {
    it("lists each deadline with its rule, source event and status as text", async () => {
        api.getMatterDeadlines.mockResolvedValue(
            response({
                deadlines: [
                    deadline({ needsVerification: true, confidence: "medium" }),
                ],
            }),
        );
        render(<MatterDeadlinesView projectId="p1" search="" />);

        const row = await screen.findByRole("button", { name: /Answer due/ });
        expect(row).toHaveTextContent("N.C. R. Civ. P. 12(a)(1)");
        expect(row).toHaveTextContent(
            "From Complaint served on the defendant, Sat, Jan 31, 2099",
        );
        expect(row).toHaveTextContent("Needs review");
        expect(row).toHaveTextContent("Check against the rule");
    });

    it("shows the empty state with an add action when there are no events", async () => {
        api.getMatterDeadlines.mockResolvedValue(
            response({ triggers: [], deadlines: [] }),
        );
        render(<MatterDeadlinesView projectId="p1" search="" />);

        expect(await screen.findByText("No deadlines yet")).toBeInTheDocument();
        expect(screen.getAllByRole("button", { name: /Add event/ })).toHaveLength(2);
    });

    it("hides edit actions from a read-only member", async () => {
        api.getMatterDeadlines.mockResolvedValue(response({ canEdit: false }));
        render(<MatterDeadlinesView projectId="p1" search="" />);

        await screen.findByRole("button", { name: /Answer due/ });
        expect(screen.queryByRole("button", { name: /Add event/ })).toBeNull();
        expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
    });

    it("verifies a deadline from its details and reloads", async () => {
        api.getMatterDeadlines.mockResolvedValueOnce(response());
        api.getMatterDeadlines.mockResolvedValueOnce(
            response({ deadlines: [deadline({ status: "verified" })] }),
        );
        api.updateMatterDeadline.mockResolvedValue(undefined);
        render(<MatterDeadlinesView projectId="p1" search="" />);

        fireEvent.click(await screen.findByRole("button", { name: /Answer due/ }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Add 30 days.")).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole("button", { name: "Mark verified" }));

        await waitFor(() =>
            expect(api.updateMatterDeadline).toHaveBeenCalledWith("p1", "d1", {
                status: "verified",
            }),
        );
        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: /Answer due/ }),
            ).toHaveTextContent("Verified"),
        );
    });

    it("asks to connect Google Calendar instead of offering a sync", async () => {
        api.getMatterDeadlines.mockResolvedValue(
            response({
                calendar: { available: true, connected: false, writeEnabled: false },
            }),
        );
        render(<MatterDeadlinesView projectId="p1" search="" />);

        expect(
            await screen.findByRole("link", { name: "Connect Google Calendar" }),
        ).toHaveAttribute("href", "/settings/connectors");
        expect(
            screen.queryByRole("button", { name: /Sync to Google Calendar/ }),
        ).toBeNull();
    });

    it("filters by the header search", async () => {
        api.getMatterDeadlines.mockResolvedValue(response());
        render(<MatterDeadlinesView projectId="p1" search="jury demand" />);

        expect(
            await screen.findByText("No deadlines match your search."),
        ).toBeInTheDocument();
    });
});
