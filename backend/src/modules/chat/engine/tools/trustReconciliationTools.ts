// The assistant's trust account reconciliation: the model copies figures from
// the bank statement, register and client ledgers, and the arithmetic is done
// here (lib/trustReconciliation.ts), never by the model.
import {
  reconcileTrustAccount,
  TrustReconciliationInputError,
  type TrustAdjustment,
} from "../../../../lib/trustReconciliation";

export const RECONCILE_TRUST_ACCOUNT_TOOL_NAME = "reconcile_trust_account";

const MAX_ROWS = 5_000;
const amount = (description: string) => ({ type: "string", description });

const outstandingItems = (description: string) => ({
  type: "array",
  description,
  items: {
    type: "object",
    properties: {
      id: { type: "string", description: "Check number or other reference, unique in this list." },
      date: { type: "string", description: "Date in the firm's register, YYYY-MM-DD." },
      amount: amount("Positive dollar amount as printed, e.g. \"1,250.00\"."),
    },
    required: ["id", "date", "amount"],
  },
});

export const RECONCILE_TRUST_ACCOUNT_TOOL = {
  type: "function",
  function: {
    name: RECONCILE_TRUST_ACCOUNT_TOOL_NAME,
    description:
      "Reconcile a lawyer's trust account (IOLTA) to the cent: adjusted bank balance against the general ledger or checkbook register, and against the total of the client ledgers. Always use it for trust account reconciliations instead of adding figures yourself. Copy every amount exactly as the records print it; negative amounts may be \"-50.00\" or \"(50.00)\". Never change, net or leave out a figure to make the balances agree. Leave out `client_ledgers` only for a two-way monthly reconciliation. Reports the differences, overdrawn client ledgers, old outstanding checks and negative balances. It compares the figures it is given: agreement does not show that they were copied correctly or that each payment was proper.",
    parameters: {
      type: "object",
      properties: {
        statement_date: { type: "string", description: "Ending date of the bank statement, YYYY-MM-DD. All balances must be as of this date." },
        bank_statement_balance: amount("Ending balance on the bank statement, in dollars."),
        register_balance: amount("Balance in the firm's general ledger or checkbook register on the statement date, in dollars. Take it from the firm's records, not the bank statement."),
        deposits_in_transit: outstandingItems("Deposits in the register by the statement date that the bank statement does not show. Pass [] when there are none."),
        outstanding_disbursements: outstandingItems("Checks, wires and other disbursements in the register by the statement date that have not cleared the bank, however old. Pass [] when there are none."),
        client_ledgers: {
          type: "array",
          description: "Every client ledger with its balance on the statement date, negative ones included, plus the administrative ledger for the firm's own funds kept for bank charges.",
          items: {
            type: "object",
            properties: {
              id: { type: "string", description: "Client and matter, unique in this list." },
              balance: amount("Signed dollar balance as printed."),
            },
            required: ["id", "balance"],
          },
        },
        stale_after_days: { type: "integer", description: "Age at which an outstanding disbursement is flagged. Default 180." },
      },
      required: ["statement_date", "bank_statement_balance", "register_balance", "deposits_in_transit", "outstanding_disbursements"],
    },
  },
} as const;

/** "$1,234.56", "-1234.56" and "(1,234.56)" to cents; anything unclear is refused. */
function parseDollars(value: unknown, field: string): bigint {
  const text = typeof value === "string" ? value.trim() : "";
  const match = /^(\()?(-)?\$?(-)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?(\))?$/.exec(text);
  const signs = match ? [match[1], match[2], match[3]].filter(Boolean).length : 0;
  if (!match || signs > 1 || Boolean(match[1]) !== Boolean(match[6]))
    throw new TrustReconciliationInputError(
      `${field} must be a dollar amount as printed, such as "1,250.00" or "(50.00)"`,
    );
  const cents = BigInt(match[4].replaceAll(",", "") + (match[5] ?? "00"));
  return signs ? -cents : cents;
}

function dollars(cents: bigint): string {
  const absolute = cents < 0n ? -cents : cents;
  const whole = String(absolute / 100n).replace(/\B(?=(\d{3})+$)/g, ",");
  return `${cents < 0n ? "-" : ""}$${whole}.${String(absolute % 100n).padStart(2, "0")}`;
}

function rowsOf(value: unknown, field: string): Array<Record<string, unknown>> {
  if (!Array.isArray(value) || value.some((row) => !row || typeof row !== "object" || Array.isArray(row)))
    throw new TrustReconciliationInputError(`${field} must be a list; pass [] when there are none`);
  if (value.length > MAX_ROWS)
    throw new TrustReconciliationInputError(`${field} has more than ${MAX_ROWS} rows`);
  return value;
}

const textOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function outstanding(value: unknown, field: string): TrustAdjustment[] {
  return rowsOf(value, field).map((row, index) => ({
    id: textOf(row.id),
    date: textOf(row.date),
    amountCents: parseDollars(row.amount, `${field}[${index}].amount`),
  }));
}

/** Run one call; always returns the JSON text the model reads. */
export function runTrustReconciliation(args: Record<string, unknown>): string {
  try {
    const threeWay = args.client_ledgers !== undefined && args.client_ledgers !== null;
    const deposits = outstanding(args.deposits_in_transit, "deposits_in_transit");
    const disbursements = outstanding(args.outstanding_disbursements, "outstanding_disbursements");
    const ledgers = threeWay
      ? rowsOf(args.client_ledgers, "client_ledgers").map((row, index) => ({
          id: textOf(row.id),
          balanceCents: parseDollars(row.balance, `client_ledgers[${index}].balance`),
        }))
      : [];
    const { totals, proof, ...result } = reconcileTrustAccount({
      statementDate: textOf(args.statement_date),
      statementBalanceCents: parseDollars(args.bank_statement_balance, "bank_statement_balance"),
      checkbookBalanceCents: parseDollars(args.register_balance, "register_balance"),
      depositsInTransit: deposits,
      outstandingChecks: disbursements,
      matterLedgers: ledgers,
      ...(typeof args.stale_after_days === "number" ? { staleCheckDays: args.stale_after_days } : {}),
    });

    const exceptions: string[] = [];
    if (proof.adjustedBankMinusCheckbookCents !== 0n)
      exceptions.push(`The adjusted bank balance and the register differ by ${dollars(proof.adjustedBankMinusCheckbookCents)} (bank minus register).`);
    if (threeWay && proof.checkbookMinusMatterLedgersCents !== 0n)
      exceptions.push(`The register and the client ledgers differ by ${dollars(proof.checkbookMinusMatterLedgersCents)} (register minus the signed ledger total).`);
    for (const row of result.negativeMatters)
      exceptions.push(`Ledger ${row.id} is overdrawn: ${dollars(row.balanceCents)}. Other clients' money may have covered it.`);
    if (threeWay && proof.tiesOut && !proof.agreesOnPositiveLedgers)
      exceptions.push(`The balances agree only if overdrawn ledgers are netted. Counting positive balances alone, the ledgers exceed the register by ${dollars(totals.positiveMatterLedgerTotalCents - totals.checkbookBalanceCents)}.`);
    if (result.bankStatementOverdraft) exceptions.push("The bank statement itself shows an overdraft.");
    for (const row of result.staleChecks)
      exceptions.push(`Disbursement ${row.id} dated ${row.date} for ${dollars(row.amountCents)} has been outstanding for ${row.ageDays} days.`);
    if (totals.adjustedBankBalanceCents < 0n) exceptions.push("The adjusted bank balance is negative.");
    if (totals.checkbookBalanceCents < 0n) exceptions.push("The register balance is negative.");

    return JSON.stringify({
      reconciliation: threeWay ? "three-way" : "two-way (bank and register only; client ledgers not checked)",
      statement_date: result.statementDate,
      agrees: threeWay ? proof.agreesOnPositiveLedgers : proof.adjustedBankMinusCheckbookCents === 0n,
      lines: {
        ...(threeWay ? { "1_total_of_positive_ledger_balances": dollars(totals.positiveMatterLedgerTotalCents) } : {}),
        "2_register_balance": dollars(totals.checkbookBalanceCents),
        "3_bank_statement_balance": dollars(totals.statementBalanceCents),
        "4_plus_deposits_in_transit": { count: deposits.length, amount: dollars(totals.depositsInTransitCents) },
        "5_minus_outstanding_disbursements": { count: disbursements.length, amount: dollars(totals.outstandingChecksCents) },
        "6_adjusted_bank_balance": dollars(totals.adjustedBankBalanceCents),
      },
      ...(threeWay
        ? { client_ledgers: { count: ledgers.length, signed_total: dollars(totals.matterLedgerTotalCents), overdrawn: result.negativeMatters.length } }
        : {}),
      needs_review: exceptions.length > 0,
      exceptions,
    });
  } catch (error) {
    if (error instanceof TrustReconciliationInputError)
      return JSON.stringify({ error: `${error.message}. Nothing was reconciled.` });
    throw error;
  }
}
