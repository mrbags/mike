// Display helpers for the contract obligations register. Dates are calendar
// dates ("YYYY-MM-DD"), compared as dates; see lib/deadlines.ts.

import type {
    ContractObligation,
    ContractRegister,
    ObligationCategory,
    ObligationFrequency,
    ObligationStatus,
} from "@/app/lib/mikeApi";
import { daysUntil, formatDeadlineDate, relativeDueLabel } from "./deadlines";

export const OBLIGATION_STATUS_LABEL: Record<ObligationStatus, string> = {
    proposed: "Needs review",
    verified: "Verified",
    done: "Done",
    dismissed: "Dismissed",
};

export const OBLIGATION_CATEGORY_LABEL: Record<ObligationCategory, string> = {
    payment: "Payment",
    delivery: "Delivery",
    notice: "Notice",
    reporting: "Reporting",
    renewal: "Renewal",
    termination: "Termination",
    insurance: "Insurance",
    compliance: "Compliance",
    confidentiality: "Confidentiality",
    data: "Data",
    ip: "Intellectual property",
    other: "Other",
};

export const OBLIGATION_FREQUENCY_LABEL: Record<ObligationFrequency, string> = {
    weekly: "Every week",
    monthly: "Every month",
    quarterly: "Every quarter",
    annual: "Every year",
};

export function isOpenObligation(obligation: ContractObligation): boolean {
    return obligation.status === "proposed" || obligation.status === "verified";
}

/** A repeating obligation whose last date has passed. */
export function hasEnded(obligation: ContractObligation): boolean {
    return (
        obligation.frequency !== null &&
        obligation.dueDate !== null &&
        obligation.upcoming.length === 0
    );
}

export type ObligationTiming = {
    /** The large text in the date column. */
    primary: string;
    /** The line under it, or null when there is nothing to add. */
    secondary: string | null;
    tone: "overdue" | "soon" | "normal";
};

/** What the date column says, and how loudly. */
export function obligationTiming(
    obligation: ContractObligation,
    today: string,
): ObligationTiming {
    const { dueDate, waitingFor, leadDays } = obligation;
    if (!dueDate)
        return obligation.kind === "ongoing"
            ? { primary: "Ongoing", secondary: null, tone: "normal" }
            : {
                  primary: "No date yet",
                  secondary: waitingFor ? `Waiting for: ${waitingFor}` : null,
                  tone: "normal",
              };
    const primary = formatDeadlineDate(dueDate);
    if (!isOpenObligation(obligation)) return { primary, secondary: null, tone: "normal" };
    if (hasEnded(obligation)) return { primary, secondary: "Last date", tone: "normal" };
    const days = daysUntil(obligation.actBy ?? dueDate, today);
    return {
        primary,
        secondary: relativeDueLabel(dueDate, today),
        tone:
            days === null || days > leadDays ? "normal" : days < 0 ? "overdue" : "soon",
    };
}

function rank(obligation: ContractObligation): number {
    if (!isOpenObligation(obligation)) return 4;
    if (hasEnded(obligation)) return 3;
    if (obligation.dueDate) return 0;
    return obligation.kind === "ongoing" ? 2 : 1;
}

/**
 * Dated obligations soonest first, then those waiting for an event, standing
 * duties, repeats that ended, and finished ones. Ties keep contract order.
 */
export function sortObligations(obligations: ContractObligation[]): ContractObligation[] {
    return [...obligations].sort(
        (a, b) =>
            rank(a) - rank(b) || (a.dueDate ?? "").localeCompare(b.dueDate ?? ""),
    );
}

export function obligationMatchesSearch(
    obligation: ContractObligation,
    contractTitle: string,
    search: string,
): boolean {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return [
        contractTitle,
        obligation.description,
        obligation.obligor,
        obligation.obligee ?? "",
        obligation.clauseRef ?? "",
        obligation.quote,
        OBLIGATION_CATEGORY_LABEL[obligation.category],
    ]
        .join("\n")
        .toLowerCase()
        .includes(needle);
}

/** "Jan 1, 2027 to Dec 31, 2028. Renews for 12 months unless notice is given." */
export function termSummary(register: ContractRegister): string {
    const { effectiveDate, expiryDate, renewalMonths } = register;
    const term =
        effectiveDate && expiryDate
            ? `${formatDeadlineDate(effectiveDate)} to ${formatDeadlineDate(expiryDate)}.`
            : effectiveDate
              ? `From ${formatDeadlineDate(effectiveDate)}, no expiry date.`
              : expiryDate
                ? `Until ${formatDeadlineDate(expiryDate)}, no effective date.`
                : "No effective or expiry date.";
    return renewalMonths
        ? `${term} Renews for ${renewalMonths} month${renewalMonths === 1 ? "" : "s"} unless notice is given.`
        : term;
}

/** The term is over and the contract renews by itself, so it may have. */
export function mayHaveRenewed(register: ContractRegister, today: string): boolean {
    return (
        register.nextExpiryDate !== null &&
        register.expiryDate !== null &&
        register.expiryDate < today
    );
}
