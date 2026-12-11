// Display helpers for client intake. The rules themselves (emergency
// screening, the no-advice guard, conflict matching) run on the server.

import type {
    ClientIntake,
    IntakeConflictHit,
    IntakeConflictStatus,
    IntakeEmergencyResource,
    IntakePartyRole,
    IntakeSensitiveDataKind,
    IntakeStatus,
    IntakeUrgency,
    MatterPartyRole,
} from "@/app/lib/mikeApi";

type EmergencyReason = ClientIntake["urgencyReasons"][number];

export const URGENCY_LABEL: Record<IntakeUrgency, string> = {
    routine: "Routine",
    urgent: "Urgent",
    emergency: "Emergency",
};

export const URGENCY_TEXT_CLASS: Record<IntakeUrgency, string> = {
    routine: "text-gray-600",
    urgent: "text-amber-700",
    emergency: "text-red-700",
};

export const CONFLICT_STATUS_LABEL: Record<IntakeConflictStatus, string> = {
    not_run: "Not checked",
    clear: "No conflicts found",
    possible: "Possible conflict",
    cleared: "Cleared by attorney",
};

export const INTAKE_STATUS_LABEL: Record<IntakeStatus, string> = {
    open: "Open",
    accepted: "Matter opened",
    declined: "Declined",
};

export const PARTY_ROLE_LABEL: Record<IntakePartyRole, string> = {
    prospect: "Prospective client",
    adverse: "Other side",
    related: "Other person involved",
};

export const MATTER_PARTY_ROLE_LABEL: Record<MatterPartyRole, string> = {
    client: "Client",
    adverse: "Other side",
    related: "Other person involved",
};

export const REASON_LABEL: Record<EmergencyReason, string> = {
    self_harm: "Mentions self-harm",
    violence: "Mentions violence or a threat",
    court_soon: "Court date very soon",
    lockout: "Lockout or utilities shut off",
    arrest: "Arrest or warrant",
    deadline_soon: "Deadline very soon",
};

export const SENSITIVE_DATA_LABEL: Record<IntakeSensitiveDataKind, string> = {
    ssn: "a Social Security number",
    card_number: "a card number",
    bank_account: "a bank account number",
};

const RESOURCES: Record<IntakeEmergencyResource["id"], IntakeEmergencyResource> = {
    call_911: {
        id: "call_911",
        label: "If you are in immediate danger, call 911.",
        detail: "Emergency services",
    },
    crisis_988: {
        id: "crisis_988",
        label: "Call or text 988, the Suicide & Crisis Lifeline, any time.",
        detail: "988 Suicide & Crisis Lifeline",
    },
    domestic_violence: {
        id: "domestic_violence",
        label: "The National Domestic Violence Hotline is 1-800-799-7233 (text START to 88788).",
        detail: "National Domestic Violence Hotline",
    },
    call_firm: {
        id: "call_firm",
        label: "This sounds time-sensitive. Call the firm now rather than waiting for a reply to this form.",
        detail: "Call the firm",
    },
};

/** The help to show for a saved intake's reasons, matching the server's screen. */
export function resourcesForReasons(
    reasons: readonly EmergencyReason[],
): IntakeEmergencyResource[] {
    const out: IntakeEmergencyResource[] = [];
    if (reasons.includes("self_harm") || reasons.includes("violence"))
        out.push(RESOURCES.call_911);
    if (reasons.includes("self_harm")) out.push(RESOURCES.crisis_988);
    if (reasons.includes("violence")) out.push(RESOURCES.domestic_violence);
    if (reasons.length > 0) out.push(RESOURCES.call_firm);
    return out;
}

export function listSensitiveData(kinds: readonly IntakeSensitiveDataKind[]): string {
    const labels = kinds.map((kind) => SENSITIVE_DATA_LABEL[kind]);
    if (labels.length <= 1) return labels[0] ?? "";
    return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
}

/** One line describing where a conflict hit came from. */
export function describeHitSource(hit: IntakeConflictHit): string {
    if (hit.source.kind === "matter") {
        const role = MATTER_PARTY_ROLE_LABEL[hit.source.role].toLowerCase();
        return hit.source.projectName
            ? `${role} on the matter "${hit.source.projectName}"`
            : `${role} on a matter you can't open (ask its owner)`;
    }
    const role = PARTY_ROLE_LABEL[hit.source.role].toLowerCase();
    const date = new Date(hit.source.createdAt).toLocaleDateString();
    return `${role} on an earlier intake from ${date} (${INTAKE_STATUS_LABEL[hit.source.intakeStatus].toLowerCase()})`;
}

export const MATCH_KIND_LABEL: Record<IntakeConflictHit["matchKind"], string> = {
    exact: "Same name",
    contains: "Name contains the other",
    similar: "Similar spelling",
};

/** True once a person may take the client's account of the matter. */
export function storyUnlocked(status: IntakeConflictStatus): boolean {
    return status === "clear" || status === "cleared";
}
