import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import type { ClientIntake } from "@/app/lib/mikeApi";
import { IntakeDetailView } from "./IntakeDetailView";

const api = vi.hoisted(() => ({
    getIntake: vi.fn(),
    screenIntakeText: vi.fn(),
    clearIntakeConflict: vi.fn(),
}));

vi.mock("@/app/lib/mikeApi", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/app/lib/mikeApi")>()),
    getIntake: (...args: unknown[]) => api.getIntake(...args),
    screenIntakeText: (...args: unknown[]) => api.screenIntakeText(...args),
    clearIntakeConflict: (...args: unknown[]) => api.clearIntakeConflict(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/app/components/shared/PageHeader", () => ({
    PageHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/app/hooks/useDebouncedValue", () => ({
    useDebouncedValue: <T,>(value: T) => value,
}));

function intake(overrides: Partial<ClientIntake> = {}): ClientIntake {
    return {
        id: "i1",
        orgId: null,
        prospectName: "Pat Lee",
        prospectEmail: null,
        prospectPhone: null,
        matterType: "Landlord-tenant",
        parties: [
            { id: "p1", name: "Pat Lee", role: "prospect" },
            { id: "p2", name: "Acme LLC", role: "adverse" },
        ],
        story: null,
        storySubmittedAt: null,
        urgency: "routine",
        urgencyReasons: [],
        sensitiveDataRemoved: [],
        conflictStatus: "clear",
        conflictHits: [],
        conflictCheckedAt: "2026-12-11T10:00:00Z",
        conflictClearedAt: null,
        conflictClearanceNote: null,
        summary: null,
        clientMessage: null,
        summarizedAt: null,
        status: "open",
        projectId: null,
        decidedAt: null,
        declineReason: null,
        createdAt: "2026-12-11T10:00:00Z",
        updatedAt: "2026-12-11T10:00:00Z",
        ...overrides,
    };
}

beforeEach(() => {
    api.getIntake.mockReset();
    api.screenIntakeText.mockReset();
    api.clearIntakeConflict.mockReset();
});

describe("IntakeDetailView", () => {
    it("locks the story while a possible conflict is open", async () => {
        api.getIntake.mockResolvedValue(
            intake({
                conflictStatus: "possible",
                conflictHits: [
                    {
                        partyName: "Acme LLC",
                        partyRole: "adverse",
                        matchedName: "Acme Holdings",
                        matchKind: "exact",
                        score: 1,
                        source: { kind: "matter", role: "client", projectId: "m1", projectName: null },
                    },
                ],
            }),
        );
        render(<IntakeDetailView intakeId="i1" />);
        expect(await screen.findByText("Locked until an attorney clears the possible conflict.")).toBeTruthy();
        expect(screen.queryByLabelText("In the client's own words")).toBeNull();
        expect(screen.getByText(/on a matter you can't open/)).toBeTruthy();
        expect(
            (screen.getByRole("button", { name: "Accept and open matter" }) as HTMLButtonElement).disabled,
        ).toBe(true);

        api.clearIntakeConflict.mockResolvedValue(
            intake({ conflictStatus: "cleared", conflictClearedAt: "2026-12-11T11:00:00Z", conflictClearanceNote: "Different Acme." }),
        );
        fireEvent.change(screen.getByLabelText("Attorney's reason the intake can go on"), {
            target: { value: "Different Acme." },
        });
        fireEvent.click(screen.getByRole("button", { name: "Clear and continue" }));
        expect(await screen.findByLabelText("In the client's own words")).toBeTruthy();
        expect(api.clearIntakeConflict).toHaveBeenCalledWith("i1", "Different Acme.");
    });

    it("shows emergency help as soon as the story mentions it", async () => {
        api.getIntake.mockResolvedValue(intake());
        api.screenIntakeText.mockResolvedValue({
            urgency: "emergency",
            reasons: ["violence"],
            resources: [
                { id: "call_911", label: "If you are in immediate danger, call 911.", detail: "" },
            ],
            sensitiveData: ["ssn"],
        });
        render(<IntakeDetailView intakeId="i1" />);
        fireEvent.change(await screen.findByLabelText("In the client's own words"), {
            target: { value: "He threatened to kill me. SSN 123-45-6789" },
        });
        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toContain("Emergency");
        expect(alert.textContent).toContain("call 911");
        await waitFor(() =>
            expect(screen.getByText(/includes a Social Security number/)).toBeTruthy(),
        );
    });
});
