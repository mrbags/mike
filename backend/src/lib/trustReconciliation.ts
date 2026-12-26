// Three-way reconciliation of a lawyer's trust account, in exact cents.
//
// Ported to TypeScript from iolta-three-way-trust-recon, src/index.js, at
// commit 7aa42aa887d069325d8f707e2a2801f02b8f83ec
// https://github.com/shihaowei49-cloud/iolta-three-way-trust-recon
// MIT License, Copyright (c) 2026 shihaowei49-cloud contributors (full text in
// CREDITS.md). The source was reviewed and copied, not installed, so nothing
// here follows later changes to that repository.
//
// One addition: `positiveMatterLedgerTotalCents` and
// `proof.agreesOnPositiveLedgers`. North Carolina Rule 1.15-3(d)(2)(B) totals
// the positive ledger balances only. The original sums signed balances, which
// lets one client's overdrawn ledger cancel against another client's money.

const DAY_MS = 86_400_000;

type Cents = number | bigint;

/** The figures supplied cannot be reconciled as given; the message says why. */
export class TrustReconciliationInputError extends Error {
  override name = "TrustReconciliationInputError";
}

export type TrustAdjustment = { id: string; date: string; amountCents: Cents };
export type TrustReconciliationInput = {
  statementDate: string;
  statementBalanceCents: Cents;
  checkbookBalanceCents: Cents;
  depositsInTransit?: TrustAdjustment[];
  outstandingChecks?: TrustAdjustment[];
  matterLedgers?: Array<{ id: string; balanceCents: Cents }>;
  staleCheckDays?: number;
};

const invalid = (message: string) => new TrustReconciliationInputError(message);

function cents(value: Cents, field: string): bigint {
  if (typeof value !== "bigint" && !Number.isSafeInteger(value))
    throw invalid(`${field} must be integer cents (safe Number or BigInt)`);
  return BigInt(value);
}

function uniqueId(value: string, seen: Set<string>, field: string): void {
  if (typeof value !== "string" || !value || value !== value.trim())
    throw invalid(`${field} must be a nonempty, trimmed string`);
  if (seen.has(value)) throw invalid(`${field} is a duplicate`);
  seen.add(value);
}

function dayNumber(value: string, field: string): number {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith("0000")) {
    const timestamp = Date.parse(`${value}T00:00:00.000Z`);
    if (Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value)
      return timestamp / DAY_MS;
  }
  throw invalid(`${field} must be a valid YYYY-MM-DD date`);
}

function adjustmentRows(entries: TrustAdjustment[], field: string, cutoff: number) {
  const seen = new Set<string>();
  return entries.map(({ id, date, amountCents }, index) => {
    const path = `${field}[${index}]`;
    uniqueId(id, seen, `${path}.id`);
    const ageDays = cutoff - dayNumber(date, `${path}.date`);
    if (ageDays < 0) throw invalid(`${path}.date falls after statementDate`);
    const amount = cents(amountCents, `${path}.amountCents`);
    if (amount <= 0n) throw invalid(`${path}.amountCents must be positive`);
    return { id, date, amountCents: amount, ageDays };
  });
}

/** Tie out three independently supplied period-end records and report exceptions. */
export function reconcileTrustAccount({
  statementDate, statementBalanceCents, checkbookBalanceCents, staleCheckDays = 180,
  depositsInTransit = [], outstandingChecks = [], matterLedgers = [],
}: TrustReconciliationInput) {
  const cutoff = dayNumber(statementDate, "statementDate");
  if (!Number.isSafeInteger(staleCheckDays) || staleCheckDays < 1)
    throw invalid("staleCheckDays must be a positive safe integer");
  const statement = cents(statementBalanceCents, "statementBalanceCents");
  const bankStatementOverdraft = statement < 0n;
  const checkbook = cents(checkbookBalanceCents, "checkbookBalanceCents");

  const deposits = adjustmentRows(depositsInTransit, "depositsInTransit", cutoff);
  const checks = adjustmentRows(outstandingChecks, "outstandingChecks", cutoff);
  const depositsInTransitCents = deposits.reduce((sum, row) => sum + row.amountCents, 0n);
  const outstandingChecksCents = checks.reduce((sum, row) => sum + row.amountCents, 0n);
  const adjustedBankBalanceCents = statement + depositsInTransitCents - outstandingChecksCents;
  const staleChecks = checks.filter((row) => row.ageDays >= staleCheckDays);

  const matterIds = new Set<string>();
  const negativeMatters: Array<{ id: string; balanceCents: bigint }> = [];
  let matterLedgerTotalCents = 0n;
  let positiveMatterLedgerTotalCents = 0n;
  for (const [index, { id, balanceCents }] of matterLedgers.entries()) {
    const field = `matterLedgers[${index}]`;
    uniqueId(id, matterIds, `${field}.id`);
    const balance = cents(balanceCents, `${field}.balanceCents`);
    matterLedgerTotalCents += balance;
    if (balance < 0n) negativeMatters.push({ id, balanceCents: balance });
    else positiveMatterLedgerTotalCents += balance;
  }

  const adjustedBankMinusCheckbookCents = adjustedBankBalanceCents - checkbook;
  const checkbookMinusMatterLedgersCents = checkbook - matterLedgerTotalCents;
  const adjustedBankMinusMatterLedgersCents = adjustedBankBalanceCents - matterLedgerTotalCents;
  const tiesOut = adjustedBankMinusCheckbookCents === 0n && checkbookMinusMatterLedgersCents === 0n;
  const agreesOnPositiveLedgers =
    adjustedBankMinusCheckbookCents === 0n && checkbook === positiveMatterLedgerTotalCents;
  const totals = {
    statementBalanceCents: statement,
    depositsInTransitCents,
    outstandingChecksCents,
    adjustedBankBalanceCents,
    checkbookBalanceCents: checkbook,
    matterLedgerTotalCents,
    positiveMatterLedgerTotalCents,
  };
  const negativeControlBalances = (
    ["adjustedBankBalanceCents", "checkbookBalanceCents", "matterLedgerTotalCents"] as const
  ).filter((field) => totals[field] < 0n);

  return {
    statementDate,
    staleCheckDays,
    totals,
    proof: {
      adjustedBankMinusCheckbookCents,
      checkbookMinusMatterLedgersCents,
      adjustedBankMinusMatterLedgersCents,
      tiesOut,
      agreesOnPositiveLedgers,
    },
    bankStatementOverdraft,
    negativeMatters,
    staleChecks,
    negativeControlBalances,
    needsReview:
      !tiesOut || bankStatementOverdraft || negativeMatters.length > 0 ||
      staleChecks.length > 0 || negativeControlBalances.length > 0,
  };
}
