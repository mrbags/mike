import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    getZeroRetentionProviders,
    setZeroRetentionProviders,
    type ZeroRetentionProviders,
} from "@/app/lib/mikeApi";
import { notifyError } from "@/app/lib/userFacingError";
import { ZeroRetentionSection } from "./ZeroRetentionSection";

vi.mock("@/app/lib/mikeApi", () => ({
    getZeroRetentionProviders: vi.fn(),
    setZeroRetentionProviders: vi.fn(),
}));
vi.mock("@/app/lib/userFacingError", () => ({ notifyError: vi.fn() }));

const answer = (approved: string[], can_edit = true): ZeroRetentionProviders => ({
    providers: [
        { id: "claude", label: "Anthropic (Claude)" },
        { id: "bedrock", label: "Amazon Bedrock" },
    ].map((p) => ({ ...p, approved: approved.includes(p.id) })),
    can_edit,
});
const bedrock = () =>
    screen.findByRole("switch", {
        name: "Approve Amazon Bedrock as zero-retention",
    });

describe("ZeroRetentionSection", () => {
    beforeEach(() => vi.clearAllMocks());

    it("adds an approval to the workspace's list", async () => {
        vi.mocked(getZeroRetentionProviders).mockResolvedValue(answer(["claude"]));
        vi.mocked(setZeroRetentionProviders).mockResolvedValue(
            answer(["claude", "bedrock"]),
        );
        render(<ZeroRetentionSection workspace="org-1" />);
        await userEvent.click(await bedrock());
        expect(setZeroRetentionProviders).toHaveBeenCalledWith("org-1", [
            "claude",
            "bedrock",
        ]);
        await waitFor(async () => expect(await bedrock()).toBeChecked());
    });

    it("goes back to the saved answer when a change is refused", async () => {
        vi.mocked(getZeroRetentionProviders).mockResolvedValue(answer([]));
        vi.mocked(setZeroRetentionProviders).mockRejectedValue(new Error("no"));
        render(<ZeroRetentionSection workspace="personal" />);
        await userEvent.click(await bedrock());
        await waitFor(() => expect(notifyError).toHaveBeenCalled());
        expect(await bedrock()).not.toBeChecked();
    });

    it("does not offer the switches to someone who may not change them", async () => {
        vi.mocked(getZeroRetentionProviders).mockResolvedValue(answer([], false));
        render(<ZeroRetentionSection workspace="org-1" />);
        expect(await bedrock()).toBeDisabled();
    });

    it("offers a retry when the list cannot be read", async () => {
        vi.mocked(getZeroRetentionProviders)
            .mockRejectedValueOnce(new Error("down"))
            .mockResolvedValueOnce(answer([]));
        render(<ZeroRetentionSection workspace="personal" />);
        await userEvent.click(await screen.findByRole("button", { name: "Retry" }));
        expect(await bedrock()).toBeInTheDocument();
    });
});
