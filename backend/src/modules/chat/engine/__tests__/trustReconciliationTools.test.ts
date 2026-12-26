import { describe, expect, it, vi } from "vitest";
import { runToolCalls } from "../tools/toolDispatcher";

const figures = {
  statement_date: "2026-12-31",
  bank_statement_balance: "$10,000.00",
  register_balance: "10,500.00",
  deposits_in_transit: [{ id: "D-1", date: "2026-12-31", amount: "1,250.00" }],
  outstanding_disbursements: [{ id: "1041", date: "2026-12-20", amount: "750" }],
  client_ledgers: [
    { id: "Smith 26-001", balance: "10,400.00" },
    { id: "Administrative", balance: "100.00" },
  ],
};

async function run(changes: Record<string, unknown> = {}) {
  const batch = await runToolCalls(
    [{ id: "t1", function: { name: "reconcile_trust_account", arguments: JSON.stringify({ ...figures, ...changes }) } }],
    new Map(), "user-1", {} as never, vi.fn(),
  );
  return JSON.parse(String((batch.toolResults[0] as { content?: unknown }).content));
}

describe("reconcile_trust_account", () => {
  it("reports a clean three-way reconciliation on the State Bar form's lines", async () => {
    expect(await run()).toEqual({
      reconciliation: "three-way",
      statement_date: "2026-12-31",
      agrees: true,
      lines: {
        "1_total_of_positive_ledger_balances": "$10,500.00",
        "2_register_balance": "$10,500.00",
        "3_bank_statement_balance": "$10,000.00",
        "4_plus_deposits_in_transit": { count: 1, amount: "$1,250.00" },
        "5_minus_outstanding_disbursements": { count: 1, amount: "$750.00" },
        "6_adjusted_bank_balance": "$10,500.00",
      },
      client_ledgers: { count: 2, signed_total: "$10,500.00", overdrawn: 0 },
      needs_review: false,
      exceptions: [],
    });
  });

  it.each(["-50.00", "(50.00)", "-$50.00", "$-50.00", "($50.00)"])(
    "does not agree when ledger %s is overdrawn, even if the signed total matches", async (balance) => {
      const result = await run({ client_ledgers: [{ id: "Smith", balance: "10,550.00" }, { id: "Jones", balance }] });
      expect(result).toMatchObject({ agrees: false, needs_review: true, client_ledgers: { signed_total: "$10,500.00", overdrawn: 1 } });
      expect(result.exceptions).toEqual([
        "Ledger Jones is overdrawn: -$50.00. Other clients' money may have covered it.",
        "The balances agree only if overdrawn ledgers are netted. Counting positive balances alone, the ledgers exceed the register by $50.00.",
      ]);
    },
  );

  it("reports a one-cent difference and an old check", async () => {
    const result = await run({
      register_balance: "10,500.01",
      outstanding_disbursements: [{ id: "988", date: "2026-07-04", amount: "750.00" }],
    });
    expect(result.agrees).toBe(false);
    expect(result.exceptions).toEqual([
      "The adjusted bank balance and the register differ by -$0.01 (bank minus register).",
      "The register and the client ledgers differ by $0.01 (register minus the signed ledger total).",
      "Disbursement 988 dated 2026-07-04 for $750.00 has been outstanding for 180 days.",
    ]);
  });

  it("does a two-way reconciliation without client ledgers, and says so", async () => {
    const result = await run({ client_ledgers: undefined });
    expect(result).toMatchObject({ agrees: true, reconciliation: expect.stringContaining("client ledgers not checked") });
    expect(result.lines).not.toHaveProperty("1_total_of_positive_ledger_balances");
    expect(result).not.toHaveProperty("client_ledgers");
  });

  it.each(["", "1,00.00", "12.5", "1.234,56", "about 500", "(50.00", "-(50.00)", "1e5", "10,500.001"])(
    "refuses the amount %j instead of guessing", async (register_balance) => {
      const result = await run({ register_balance });
      expect(result.error).toContain("register_balance must be a dollar amount as printed");
      expect(result).not.toHaveProperty("agrees");
    },
  );

  it("refuses duplicate ledgers and items after the statement date", async () => {
    const ledger = { id: "Smith", balance: "1.00" };
    expect((await run({ client_ledgers: [ledger, ledger] })).error).toContain("duplicate");
    expect((await run({ deposits_in_transit: [{ id: "D", date: "2027-01-02", amount: "1.00" }] })).error)
      .toContain("after statementDate");
    expect((await run({ outstanding_disbursements: "none" })).error).toContain("pass []");
  });
});
