import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMatterPrivilege, setMatterPrivilege } from "@/app/lib/mikeApi";
import {
    matterAllowsModel,
    useMatterModelFilter,
    useMatterPrivilege,
} from "./useMatterPrivilege";

vi.mock("@/app/lib/mikeApi", () => ({
    getMatterPrivilege: vi.fn(),
    setMatterPrivilege: vi.fn(),
    getConfiguredModels: vi.fn(async () => []),
}));

const OPEN = { privileged: false, can_edit: true, allowed_models: null };
const PRIVILEGED = {
    privileged: true,
    can_edit: true,
    allowed_models: { approved: ["claude"], ollama_local: true },
};

describe("matterAllowsModel", () => {
    const allowed = {
        approved: ["claude", "openrouter", "firm-gateway"],
        ollama_local: true,
    };

    it("allows everything where the project is not privileged", () => {
        expect(matterAllowsModel(null, "gpt-6.1-sol")).toBe(true);
    });

    it("allows approved providers, by who receives the request", () => {
        expect(matterAllowsModel(allowed, "claude-opus-5-5")).toBe(true);
        expect(matterAllowsModel(allowed, "gpt-6.1-sol")).toBe(false);
        // Routed: OpenRouter holds the request, whoever made the model.
        expect(matterAllowsModel(allowed, "openrouter/openai/gpt-6")).toBe(true);
    });

    it("allows local Ollama models, not its cloud ones", () => {
        expect(matterAllowsModel(allowed, "ollama/llama3.1:8b")).toBe(true);
        expect(matterAllowsModel(allowed, "ollama/gpt-oss:120b-cloud")).toBe(false);
        expect(
            matterAllowsModel(
                { approved: [], ollama_local: false },
                "ollama/llama3.1:8b",
            ),
        ).toBe(false);
    });

    it("judges a deployment's own models by their own approval", () => {
        const configured = ["firm-gateway", "other-gateway"];
        expect(matterAllowsModel(allowed, "firm-gateway", configured)).toBe(true);
        expect(matterAllowsModel(allowed, "other-gateway", configured)).toBe(false);
    });

    it("refuses a model whose provider is not known", () => {
        expect(matterAllowsModel(allowed, "mystery")).toBe(false);
    });
});

describe("useMatterPrivilege", () => {
    beforeEach(() => {
        vi.mocked(getMatterPrivilege).mockReset();
        vi.mocked(setMatterPrivilege).mockReset();
    });

    it("narrows every open picker as soon as the project is marked", async () => {
        vi.mocked(getMatterPrivilege).mockResolvedValue(OPEN);
        vi.mocked(setMatterPrivilege).mockResolvedValue(PRIVILEGED);
        const project = renderHook(() => useMatterPrivilege("p-1"));
        const picker = renderHook(() => useMatterModelFilter("p-1"));
        await waitFor(() =>
            expect(project.result.current.privilege).toEqual(OPEN),
        );
        expect(picker.result.current("gpt-6.1-sol")).toBe(true);

        await act(() => project.result.current.save(true));

        expect(setMatterPrivilege).toHaveBeenCalledWith("p-1", true);
        expect(picker.result.current("gpt-6.1-sol")).toBe(false);
        expect(picker.result.current("claude-opus-5-5")).toBe(true);
    });

    it("does not let a read that began before a save undo it", async () => {
        let finishRead!: (value: typeof OPEN) => void;
        vi.mocked(getMatterPrivilege).mockReturnValue(
            new Promise((resolve) => (finishRead = resolve)),
        );
        vi.mocked(setMatterPrivilege).mockResolvedValue(PRIVILEGED);
        const { result } = renderHook(() => useMatterPrivilege("p-2"));
        await act(() => result.current.save(true));
        await act(async () => finishRead(OPEN));
        expect(result.current.privilege).toEqual(PRIVILEGED);
    });

    it("says when it could not be read", async () => {
        vi.mocked(getMatterPrivilege).mockRejectedValue(new Error("down"));
        const { result } = renderHook(() => useMatterPrivilege("p-3"));
        await waitFor(() => expect(result.current.loadError).toBe(true));
        expect(result.current.privilege).toBeNull();
    });
});
