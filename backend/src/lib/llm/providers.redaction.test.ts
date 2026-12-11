import { afterEach, expect, it, vi } from "vitest";
import { completeWithProvider } from "./providers";

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

function anthropicReply(text: string) {
    return new Response(
        JSON.stringify({
            id: "msg_1",
            type: "message",
            role: "assistant",
            model: "claude-fable-5-1",
            content: [{ type: "text", text }],
            stop_reason: "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 1, output_tokens: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
    );
}

it("sends placeholders instead of client details and restores them in the answer", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "server-key");
    let sentBody = "";
    vi.stubGlobal(
        "fetch",
        vi.fn(async (_url: unknown, init?: RequestInit) => {
            sentBody = String(init?.body ?? "");
            const placeholder = /\[PERSON_[a-z0-9]+_\d+\]/.exec(sentBody)?.[0];
            return anthropicReply(`Re: ${placeholder ?? "none"}`);
        }),
    );

    const answer = await completeWithProvider({
        model: "claude-fable-5-1",
        user: "Write a subject line for John Smith's eviction notice.",
        apiKeys: { redactClientDetails: true },
    });

    expect(sentBody).not.toContain("John Smith");
    expect(sentBody).toMatch(/\[PERSON_[a-z0-9]+_\d+\]/);
    expect(answer).toMatch(/^Re: John Smith/);
});

it("sends text unchanged when redaction is off", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "server-key");
    let sentBody = "";
    vi.stubGlobal(
        "fetch",
        vi.fn(async (_url: unknown, init?: RequestInit) => {
            sentBody = String(init?.body ?? "");
            return anthropicReply("ok");
        }),
    );

    await completeWithProvider({
        model: "claude-fable-5-1",
        user: "Write a subject line for John Smith's eviction notice.",
        apiKeys: {},
    });

    expect(sentBody).toContain("John Smith");
});
