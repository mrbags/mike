import { describe, expect, it } from "vitest";
import { reconcileTrustAccount, type TrustReconciliationInput } from "../trustReconciliation";

// Ported from tests/iolta.test.mjs in iolta-three-way-trust-recon at 7aa42aa
// (MIT, see CREDITS.md), plus the North Carolina positive-ledger cases.
function fixture() {
  return {
    statementDate: "2026-11-30",
    statementBalanceCents: 1_000_000,
    checkbookBalanceCents: 1_050_000,
    depositsInTransit: [{ id: "D-1", date: "2026-11-30", amountCents: 125_000 }],
    outstandingChecks: [
      { id: "C-1", date: "2026-06-03", amountCents: 50_000 },
      { id: "C-2", date: "2026-06-04", amountCents: 25_000 },
    ],
    matterLedgers: [
      { id: "M-101", balanceCents: 1_055_000 },
      { id: "M-102", balanceCents: -5_000 },
    ],
  };
}
const reconcile = (changes: Record<string, unknown>) =>
  reconcileTrustAccount({ ...fixture(), ...changes } as TrustReconciliationInput);

describe("reconcileTrustAccount", () => {
  it("reconciles adjusted bank, checkbook and signed matter balances", () => {
    const { totals, proof } = reconcile({});
    expect(totals).toEqual({
      statementBalanceCents: 1_000_000n,
      depositsInTransitCents: 125_000n,
      outstandingChecksCents: 75_000n,
      adjustedBankBalanceCents: 1_050_000n,
      checkbookBalanceCents: 1_050_000n,
      matterLedgerTotalCents: 1_050_000n,
      positiveMatterLedgerTotalCents: 1_055_000n,
    });
    expect(proof).toMatchObject({
      adjustedBankMinusCheckbookCents: 0n,
      checkbookMinusMatterLedgersCents: 0n,
      adjustedBankMinusMatterLedgersCents: 0n,
      tiesOut: true,
    });
  });

  it("does not let an overdrawn ledger cancel out under the North Carolina total", () => {
    expect(reconcile({}).proof.agreesOnPositiveLedgers).toBe(false);
    expect(
      reconcile({ matterLedgers: [{ id: "A", balanceCents: 1_050_000 }, { id: "B", balanceCents: 0 }] })
        .proof.agreesOnPositiveLedgers,
    ).toBe(true);
  });

  it("flags a negative matter and a 180-day check even when the totals tie", () => {
    const result = reconcile({});
    expect(result.needsReview).toBe(true);
    expect(result.negativeMatters).toEqual([{ id: "M-102", balanceCents: -5_000n }]);
    expect(result.staleChecks).toEqual([{ id: "C-1", date: "2026-06-03", amountCents: 50_000n, ageDays: 180 }]);
    expect(result.negativeControlBalances).toEqual([]);
  });

  it("flags a bank overdraft that deposits in transit cover", () => {
    const result = reconcileTrustAccount({
      statementDate: "2026-11-30", statementBalanceCents: -100, checkbookBalanceCents: 100,
      depositsInTransit: [{ id: "D-1", date: "2026-11-30", amountCents: 200 }],
      matterLedgers: [{ id: "M-101", balanceCents: 100 }],
    });
    expect(result.proof.tiesOut).toBe(true);
    expect(result.bankStatementOverdraft).toBe(true);
    expect(result.needsReview).toBe(true);
  });

  it("keeps stale items in the adjustment and takes an inclusive custom age", () => {
    const result = reconcile({ staleCheckDays: 179 });
    expect(result.staleChecks.map((row) => row.ageDays)).toEqual([180, 179]);
    expect(result.proof.tiesOut).toBe(true);
  });

  it("detects a one-cent mismatch on either side", () => {
    expect(reconcile({ checkbookBalanceCents: 1_050_001 }).proof).toMatchObject({
      adjustedBankMinusCheckbookCents: -1n, checkbookMinusMatterLedgersCents: 1n,
      adjustedBankMinusMatterLedgersCents: 0n, tiesOut: false,
    });
    expect(reconcile({ matterLedgers: [{ id: "A", balanceCents: 1_050_001 }] }).proof).toMatchObject({
      adjustedBankMinusCheckbookCents: 0n, checkbookMinusMatterLedgersCents: -1n, tiesOut: false,
    });
  });

  it("handles a zero-balance close and a leap day", () => {
    const result = reconcileTrustAccount({
      statementDate: "2024-02-29", statementBalanceCents: 0, checkbookBalanceCents: 0,
    });
    expect(result.proof.tiesOut).toBe(true);
    expect(result.needsReview).toBe(false);
  });

  it("flags negative control balances and keeps large values exact", () => {
    const balance = -9_007_199_254_740_993n;
    const result = reconcileTrustAccount({
      statementDate: "2026-11-30", statementBalanceCents: balance,
      checkbookBalanceCents: balance, matterLedgers: [{ id: "A", balanceCents: balance }],
    });
    expect(result.totals.matterLedgerTotalCents).toBe(balance);
    expect(result.negativeControlBalances).toEqual([
      "adjustedBankBalanceCents", "checkbookBalanceCents", "matterLedgerTotalCents",
    ]);
  });

  it.each(["2026-02-29", "2026-2-01", "2026-11-30T00:00:00Z", "0000-01-01", null])(
    "rejects the statement date %s", (statementDate) => {
      expect(() => reconcile({ statementDate })).toThrow(/statementDate/);
    },
  );

  it("rejects items after the cutoff, bad amounts, duplicates and bad ages", () => {
    const [check] = fixture().outstandingChecks;
    expect(() => reconcile({ outstandingChecks: [{ ...check, date: "2026-12-01" }] })).toThrow(/after statementDate/);
    expect(() => reconcile({ depositsInTransit: [{ ...check, date: "2026-11-31" }] })).toThrow(/date/);
    for (const amountCents of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, "100"])
      expect(() => reconcile({ outstandingChecks: [{ ...check, amountCents }] })).toThrow(/amountCents/);
    expect(() => reconcile({ checkbookBalanceCents: NaN })).toThrow(/checkbookBalanceCents/);
    for (const staleCheckDays of [0, 1.5]) expect(() => reconcile({ staleCheckDays })).toThrow(/staleCheckDays/);
    expect(() => reconcile({ outstandingChecks: [check, check] })).toThrow(/duplicate/);
    expect(() => reconcile({ matterLedgers: [{ id: "A", balanceCents: 1 }, { id: "A", balanceCents: 2 }] })).toThrow(/duplicate/);
    expect(() => reconcile({ depositsInTransit: [{ ...check, id: "" }] })).toThrow(/id/);
  });
});
