// Rule-based guards for client intake. They run in code, before and after
// any model call, so a prompt change can never switch them off:
//
//   screenEmergency     flags words that mean the person needs help now
//                       ("court today", a lockout, a threat, self-harm)
//   raiseUrgency        urgency only ever goes up, never down
//   removeSensitiveData strips Social Security, card and bank numbers
//   guardClientMessage  replaces any text that gives legal advice or predicts
//                       an outcome before a prospective client can read it
//
// Pure functions: no database, no network. Every pattern is static.

export type IntakeUrgency = "routine" | "urgent" | "emergency";

const URGENCY_RANK: Record<IntakeUrgency, number> = {
    routine: 0,
    urgent: 1,
    emergency: 2,
};

export const URGENCY_LEVELS: readonly IntakeUrgency[] = [
    "routine",
    "urgent",
    "emergency",
];

/** The higher of two urgencies. Nothing can lower one already recorded. */
export function raiseUrgency(
    current: IntakeUrgency,
    next: IntakeUrgency,
): IntakeUrgency {
    return URGENCY_RANK[next] > URGENCY_RANK[current] ? next : current;
}

export function isUrgency(value: unknown): value is IntakeUrgency {
    return typeof value === "string" && value in URGENCY_RANK;
}

export type EmergencyReason =
    | "self_harm"
    | "violence"
    | "court_soon"
    | "lockout"
    | "arrest"
    | "deadline_soon";

export type EmergencyResource = {
    id: "call_911" | "crisis_988" | "domestic_violence" | "call_firm";
    label: string;
    detail: string;
};

export type EmergencyScreen = {
    urgency: IntakeUrgency;
    reasons: EmergencyReason[];
    resources: EmergencyResource[];
};

const WHEN_SOON = String.raw`(?:today|tonight|tomorrow|this morning|this afternoon|in (?:an? |one |two |a few )?hours?)`;

const RULES: { reason: EmergencyReason; urgency: IntakeUrgency; pattern: RegExp }[] = [
    {
        reason: "self_harm",
        urgency: "emergency",
        pattern:
            /\b(?:kill(?:ing)? myself|suicid(?:e|al)|end(?:ing)? my (?:own )?life|hurt(?:ing)? myself|self[- ]harm|don'?t want to (?:live|be alive)|better off dead)\b/i,
    },
    {
        reason: "violence",
        urgency: "emergency",
        pattern:
            /\b(?:threaten(?:ed|ing|s)? (?:to )?(?:kill|hurt|shoot|stab|harm) (?:me|us|my)|(?:going|gonna) to (?:kill|hurt|shoot) (?:me|us)|(?:has|had|pulled|waving) a (?:gun|knife|weapon)|(?:hit|hits|hitting|beat|beats|beating|choked|choking|strangled) (?:me|us|my (?:kids?|children|son|daughter))|afraid for my (?:life|safety)|in danger|domestic violence|abus(?:ing|es|ed) me)\b/i,
    },
    {
        reason: "court_soon",
        urgency: "urgent",
        pattern: new RegExp(
            String.raw`\b(?:(?:court|hearing|trial|arraignment|mediation|deposition)(?: date)?(?: is| was set| set)?(?: for)? ${WHEN_SOON}|${WHEN_SOON}(?: is| i have| we have)? (?:my |a |the )?(?:court|hearing|trial|arraignment))\b`,
            "i",
        ),
    },
    {
        reason: "lockout",
        urgency: "urgent",
        pattern:
            /\b(?:lock(?:ed)? (?:me |us )?out|lockout|changed the locks|threw (?:out )?(?:my|our) (?:stuff|things|belongings)|shut (?:off|down) (?:my|our|the) (?:power|electricity|water|heat|gas|utilities)|sheriff (?:is )?(?:coming|came)|writ of possession|being evicted (?:today|tomorrow))\b/i,
    },
    {
        reason: "arrest",
        urgency: "urgent",
        pattern:
            /\b(?:(?:was|been|got|being|just) arrested|in (?:jail|custody)|warrant (?:out )?for (?:my|his|her|their) arrest|(?:arrest )?warrant (?:is )?out)\b/i,
    },
    {
        reason: "deadline_soon",
        urgency: "urgent",
        pattern: new RegExp(
            String.raw`\b(?:deadline|due|respond|response|answer|appeal)(?: date)?(?: is| was| by| must be filed)?(?: due)? ${WHEN_SOON}|statute of limitations (?:runs|expires|is up|ends) (?:today|tomorrow|this week)\b`,
            "i",
        ),
    },
];

const RESOURCES: Record<EmergencyResource["id"], EmergencyResource> = {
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

/** Screen free text for anything that needs a person's attention now. */
export function screenEmergency(text: string): EmergencyScreen {
    const reasons: EmergencyReason[] = [];
    let urgency: IntakeUrgency = "routine";
    for (const rule of RULES) {
        if (rule.pattern.test(text)) {
            reasons.push(rule.reason);
            urgency = raiseUrgency(urgency, rule.urgency);
        }
    }
    const resources: EmergencyResource[] = [];
    if (reasons.includes("self_harm") || reasons.includes("violence"))
        resources.push(RESOURCES.call_911);
    if (reasons.includes("self_harm")) resources.push(RESOURCES.crisis_988);
    if (reasons.includes("violence")) resources.push(RESOURCES.domestic_violence);
    if (reasons.length > 0) resources.push(RESOURCES.call_firm);
    return { urgency, reasons, resources };
}

export type SensitiveDataKind = "ssn" | "card_number" | "bank_account";

export type SensitiveDataResult = {
    text: string;
    removed: SensitiveDataKind[];
};

function luhnValid(digits: string): boolean {
    let sum = 0;
    let double = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let d = digits.charCodeAt(i) - 48;
        if (double) {
            d *= 2;
            if (d > 9) d -= 9;
        }
        sum += d;
        double = !double;
    }
    return sum % 10 === 0;
}

const SSN_PATTERN = /\b(?!000|666|9\d\d)\d{3}([- ]?)(?!00)\d{2}\1(?!0000)\d{4}\b/g;
const CARD_PATTERN = /\b\d(?:[ -]?\d){12,18}\b/g;
const BANK_PATTERN =
    /\b((?:bank |checking |savings )?(?:account|acct|routing)(?: (?:number|no\.?|#))?[:#]?\s*)(\d[\d -]{4,20}\d)\b/gi;

/**
 * Remove identifiers a prospective client should never send through an
 * intake form. What was removed is reported by kind only.
 */
export function removeSensitiveData(input: string): SensitiveDataResult {
    const removed = new Set<SensitiveDataKind>();
    let text = input.replace(BANK_PATTERN, (_match, label: string) => {
        removed.add("bank_account");
        return `${label}[account number removed]`;
    });
    text = text.replace(CARD_PATTERN, (match) => {
        const digits = match.replace(/\D/g, "");
        if (digits.length < 13 || !luhnValid(digits)) return match;
        removed.add("card_number");
        return "[card number removed]";
    });
    text = text.replace(
        SSN_PATTERN,
        (match: string, separator: string, offset: number, whole: string) => {
        // Nine bare digits are too often a phone or case number; only the
        // written form 123-45-6789 / 123 45 6789 counts without a label.
        if (!separator) {
            const before = whole.slice(Math.max(0, offset - 32), offset);
            if (!/\b(?:ssn|social security(?: number| no\.?| #)?)\W*$/i.test(before))
                return match;
        }
        removed.add("ssn");
        return "[SSN removed]";
        },
    );
    return { text, removed: [...removed] };
}

export type AdviceCategory =
    | "recommendation"
    | "outcome_prediction"
    | "legal_conclusion";

const ADVICE_RULES: { category: AdviceCategory; pattern: RegExp }[] = [
    {
        category: "recommendation",
        pattern:
            /\b(?:you (?:should|shouldn'?t|should not|must|need to|ought to|have to)(?! (?:call|contact|reach|speak|talk|bring|gather|keep|save|write down|tell) )|i (?:would )?(?:recommend|advise|suggest) (?:that )?you|my (?:advice|recommendation) is|(?:don'?t|do not) (?:sign|pay|sue|file|move out|respond|answer|plead|settle)|(?:go ahead and|i'?d) (?:sign|sue|file|settle))\b/i,
    },
    {
        category: "outcome_prediction",
        pattern:
            /\b(?:you(?:'ll| will| would|'d) (?:likely |probably |definitely |certainly )?(?:win|lose|prevail|recover|get|be awarded|receive)|(?:good|strong|great|high|low|slim|no|decent) (?:chance|odds|likelihood)|chances? of (?:winning|success|prevailing)|\d{1,3} ?% (?:chance|likely)|(?:likely|unlikely) to (?:win|succeed|prevail|lose)|your case is (?:strong|weak|winnable|solid|good|bad)|(?:worth|get you) (?:about |around |up to )?\$\s?\d)/i,
    },
    {
        category: "legal_conclusion",
        pattern:
            /\b(?:you (?:have|'ve got) (?:a |an )?(?:strong |good |valid |solid |viable )?(?:case|claim|defense|lawsuit)|you are (?:legally )?(?:entitled|liable|not liable|responsible|at fault|not at fault|guilty|innocent)|(?:is|was|are|were|counts as|constitutes) (?:clearly |definitely |probably |likely )?(?:illegal|unlawful|negligence|discrimination|wrongful termination|retaliation|harassment|a breach|fraud|defamation|malpractice)|the law (?:says|requires|allows) (?:that )?you|legally,? you (?:can|cannot|can'?t|may|must))\b/i,
    },
];

export function adviceCategories(text: string): AdviceCategory[] {
    return ADVICE_RULES.filter((rule) => rule.pattern.test(text)).map(
        (rule) => rule.category,
    );
}

export type GuardedClientMessage = {
    text: string;
    replaced: boolean;
    categories: AdviceCategory[];
};

export function safeClientMessage(firmName: string): string {
    return `Thank you for telling us about your situation. An attorney at ${firmName} will review what you shared and contact you about next steps. We can't give legal advice or predict how a matter will turn out through this form, and no attorney-client relationship exists until the firm confirms it in writing.`;
}

/**
 * The text a prospective client may see. Anything that reads as legal
 * advice, a legal conclusion or an outcome prediction is replaced whole,
 * because rewriting part of a sentence can keep its meaning.
 */
export function guardClientMessage(
    text: string,
    firmName: string,
): GuardedClientMessage {
    const trimmed = text.trim();
    const categories = adviceCategories(trimmed);
    if (!trimmed || categories.length > 0)
        return { text: safeClientMessage(firmName), replaced: true, categories };
    return { text: trimmed, replaced: false, categories };
}
