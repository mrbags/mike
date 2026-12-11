import { describe, expect, it, vi } from "vitest";
import {
  ClientRedactionUnavailableError,
  ClientRedactor,
  createClientRedactor,
  redactCompleteParams,
  streamRedacted,
  type RedactionEngine,
} from "./clientRedaction";
import type { StreamChatParams } from "./types";

/** A deterministic engine that knows a fixed list of names. */
function fakeEngine(names: Record<string, string>): RedactionEngine {
  return (sessionId) => {
    const assigned = new Map<string, string>();
    let next = 1;
    return {
      redact(text) {
        if (text.includes(`_${sessionId}_`))
          throw new Error("Input contains a placeholder reserved by this redaction session");
        let out = text;
        const map = new Map<string, string>();
        for (const [name, label] of Object.entries(names)) {
          if (!out.includes(name)) continue;
          let placeholder = assigned.get(name);
          if (!placeholder) {
            placeholder = `[${label}_${sessionId}_${next++}]`;
            assigned.set(name, placeholder);
          }
          out = out.split(name).join(placeholder);
          map.set(placeholder, name);
        }
        return { text: out, map };
      },
    };
  };
}

const engine = fakeEngine({
  "John Smith": "PERSON",
  "Acme Holdings LLC": "ORGANIZATION",
  "North Carolina": "ADDRESS",
});

describe("ClientRedactor", () => {
  it("replaces details and restores them", () => {
    const redactor = new ClientRedactor(engine, "ab12");
    const redacted = redactor.redact("John Smith owns Acme Holdings LLC.");
    expect(redacted).toBe("[PERSON_ab12_1] owns [ORGANIZATION_ab12_2].");
    expect(redactor.restore(redacted)).toBe("John Smith owns Acme Holdings LLC.");
    expect(redactor.replacedCount).toBe(2);
  });

  it("keeps US jurisdictions readable", () => {
    const redactor = new ClientRedactor(engine, "ab12");
    expect(redactor.redact("John Smith lives in North Carolina.")).toBe(
      "[PERSON_ab12_1] lives in North Carolina.",
    );
  });

  it("re-detects text that echoes its own placeholders", () => {
    const redactor = new ClientRedactor(engine, "ab12");
    redactor.redact("John Smith");
    expect(redactor.redact("Ask [PERSON_ab12_1] again")).toBe(
      "Ask [PERSON_ab12_1] again",
    );
  });

  it("leaves unknown placeholders and other sessions' text alone", () => {
    const redactor = new ClientRedactor(engine, "ab12");
    redactor.redact("John Smith");
    expect(redactor.restore("[PERSON_ab12_9] and [PERSON_zz99_1] [1]")).toBe(
      "[PERSON_ab12_9] and [PERSON_zz99_1] [1]",
    );
  });

  it("fails closed when the detector throws", () => {
    const broken: RedactionEngine = () => ({
      redact() {
        throw new Error("native failure");
      },
    });
    const redactor = new ClientRedactor(broken, "ab12");
    expect(() => redactor.redact("John Smith")).toThrow(
      ClientRedactionUnavailableError,
    );
  });

  it("restores placeholders split across streamed deltas", () => {
    const redactor = new ClientRedactor(engine, "ab12");
    redactor.redact("John Smith");
    const stream = redactor.streamRestorer();
    const out = [
      stream.push("Dear [PER"),
      stream.push("SON_ab"),
      stream.push("12_1], see [1"),
      stream.push("] and [note"),
      stream.flush(),
    ].join("");
    expect(out).toBe("Dear John Smith, see [1] and [note");
  });

  it("restores strings nested in tool inputs", () => {
    const redactor = new ClientRedactor(engine, "ab12");
    redactor.redact("John Smith");
    expect(
      redactor.restoreDeep({ query: "[PERSON_ab12_1]", list: ["[PERSON_ab12_1]", 3] }),
    ).toEqual({ query: "John Smith", list: ["John Smith", 3] });
  });
});

describe("streamRedacted", () => {
  it("redacts what is sent and restores what comes back", async () => {
    const redactor = new ClientRedactor(engine, "ab12");
    const deltas: string[] = [];
    const toolStarts: unknown[] = [];
    const ranWith: unknown[] = [];
    let sent: StreamChatParams | undefined;
    let toolResult = "";

    const params: StreamChatParams = {
      model: "m",
      systemPrompt: "You act for Acme Holdings LLC.",
      messages: [{ role: "user", content: "Summarize John Smith's claim." }],
      runTools: async (calls) => {
        ranWith.push(...calls);
        return [{ tool_use_id: "t1", content: "John Smith signed in 2024." }];
      },
      followUp: (answer) => {
        expect(answer).toBe("John Smith wins.");
        return null;
      },
      callbacks: {
        onContentDelta: (text) => deltas.push(text),
        onToolCallStart: (call) => toolStarts.push(call),
      },
    };

    const result = await streamRedacted(params, redactor, async (p) => {
      sent = p;
      p.callbacks?.onToolCallStart?.({
        id: "t1",
        name: "search",
        input: { q: "[PERSON_ab12_2]" },
      });
      const [result] = await p.runTools!([
        { id: "t1", name: "search", input: { q: "[PERSON_ab12_2]" } },
      ]);
      toolResult = result.content;
      p.followUp?.("[PERSON_ab12_2] wins.");
      p.callbacks?.onContentDelta?.("[PERSON_ab");
      p.callbacks?.onContentDelta?.("12_2] wins.");
      return { fullText: "[PERSON_ab12_2] wins." };
    });

    expect(sent?.systemPrompt).toBe("You act for [ORGANIZATION_ab12_1].");
    expect(sent?.messages[0].content).toBe("Summarize [PERSON_ab12_2]'s claim.");
    expect(toolStarts).toEqual([
      { id: "t1", name: "search", input: { q: "John Smith" } },
    ]);
    expect(ranWith).toEqual([
      { id: "t1", name: "search", input: { q: "John Smith" } },
    ]);
    expect(toolResult).toBe("[PERSON_ab12_2] signed in 2024.");
    expect(deltas.join("")).toBe("John Smith wins.");
    expect(result.fullText).toBe("John Smith wins.");
  });

  it("flushes held-back text when the stream fails", async () => {
    const redactor = new ClientRedactor(engine, "ab12");
    const onContentDelta = vi.fn();
    await expect(
      streamRedacted(
        {
          model: "m",
          systemPrompt: "",
          messages: [],
          callbacks: { onContentDelta },
        },
        redactor,
        async (p) => {
          p.callbacks?.onContentDelta?.("Total: [");
          throw new Error("provider down");
        },
      ),
    ).rejects.toThrow("provider down");
    expect(onContentDelta.mock.calls.map(([text]) => text).join("")).toBe(
      "Total: [",
    );
  });

  it("redacts one-shot completions", () => {
    const redactor = new ClientRedactor(engine, "ab12");
    expect(
      redactCompleteParams(
        { model: "m", systemPrompt: "Title this", user: "John Smith's lease" },
        redactor,
      ),
    ).toMatchObject({ systemPrompt: "Title this", user: "[PERSON_ab12_1]'s lease" });
  });
});

describe("stella anonymize engine", () => {
  it("redacts names, contact details and identifiers but keeps dates and amounts", async () => {
    const redactor = await createClientRedactor();
    const text =
      "Our client John Smith (john.smith@example.com, 919-555-1234) of Acme Holdings LLC signed on March 3, 2025 for $250,000 in North Carolina.";
    const redacted = redactor.redact(text);
    expect(redacted).not.toContain("John Smith");
    expect(redacted).not.toContain("john.smith@example.com");
    expect(redacted).not.toContain("919-555-1234");
    expect(redacted).toContain("March 3, 2025");
    expect(redacted).toContain("$250,000");
    expect(redacted).toContain("North Carolina");
    expect(redactor.restore(redacted)).toBe(text);
  });
});

describe("whole-word sweep", () => {
  it("replaces a known name where the detector missed it, but not inside words", () => {
    const names: RedactionEngine = (sessionId) => {
      let first = true;
      return {
        redact(text) {
          // Detects "Ann" only the first time, like a detector that needs a cue.
          if (first && text.includes("Ann")) {
            first = false;
            return {
              text: text.replace("Ann", `[PERSON_${sessionId}_1]`),
              map: new Map([[`[PERSON_${sessionId}_1]`, "Ann"]]),
            };
          }
          return { text, map: new Map() };
        },
      };
    };
    const redactor = new ClientRedactor(names, "ab12");
    redactor.redact("Client: Ann");
    expect(redactor.redact("Ann filed the Annual report.")).toBe(
      "[PERSON_ab12_1] filed the Annual report.",
    );
  });
});
