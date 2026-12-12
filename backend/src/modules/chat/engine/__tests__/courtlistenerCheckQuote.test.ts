import { describe, expect, it, vi } from "vitest";
import { runToolCalls } from "../tools/toolDispatcher";
import { COURTLISTENER_TOOL_NAMES } from "../tools/courtlistenerTools";
import {
  upsertCourtlistenerCases,
  type CourtlistenerTurnState,
} from "../tools/courtlistenerTurnState";

function stateWithCase(): CourtlistenerTurnState {
  const state: CourtlistenerTurnState = { casesByClusterId: new Map() };
  upsertCourtlistenerCases(state, [
    {
      clusterId: 42,
      caseName: "Miller v. Cheshire",
      citation: "1 N.C. App. 1",
      opinions: [
        { id: 7, type: "020lead", text: "Rent is payable when the premises are fit to live in." },
        { id: 8, type: "040dissent", text: "Rent is owed regardless of the condition of the premises." },
      ],
    },
  ]);
  return state;
}

async function checkQuote(args: Record<string, unknown>, state = stateWithCase()) {
  const write = vi.fn();
  const batch = await runToolCalls(
    [{ id: "q1", function: { name: COURTLISTENER_TOOL_NAMES.checkQuote, arguments: JSON.stringify(args) } }],
    new Map(),
    "user-1",
    {} as never,
    write,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    null,
    state,
  );
  return {
    write,
    result: JSON.parse(String((batch.toolResults[0] as { content?: unknown }).content)),
  };
}

describe("courtlistener_check_quote", () => {
  it("checks the quote against the cached opinions and names the dissent", async () => {
    const { result, write } = await checkQuote({
      clusterId: 42,
      quote: "Rent is owed regardless of the condition of the premises.",
    });
    expect(result).toMatchObject({
      ok: true,
      cluster_id: 42,
      case_name: "Miller v. Cheshire",
      status: "exact",
      opinions_checked: 2,
      matched_opinions: [{ opinion_id: 8, role: "dissent" }],
    });
    // Reads only this turn's cache: no request, no streamed event.
    expect(write).not.toHaveBeenCalled();
  });

  it("checks only the named opinion when opinionId is given", async () => {
    const { result } = await checkQuote({
      clusterId: 42,
      opinionId: 7,
      quote: "Rent is owed regardless of the condition of the premises.",
    });
    expect(result).toMatchObject({ ok: true, status: "not_found", opinions_checked: 1 });
  });

  it("refuses a case that was not fetched this turn", async () => {
    const { result } = await checkQuote({ clusterId: 99, quote: "anything" });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("courtlistener_get_cases");
  });

  it("refuses an unknown opinionId and an empty quote", async () => {
    const unknown = await checkQuote({ clusterId: 42, opinionId: 1, quote: "Rent" });
    expect(unknown.result.ok).toBe(false);
    expect(unknown.result.opinions).toHaveLength(2);
    const empty = await checkQuote({ clusterId: 42, quote: "  " });
    expect(empty.result).toMatchObject({ ok: false, error: "quote is required." });
  });
});
