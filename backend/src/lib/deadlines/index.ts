// Court-rule deadline engine: rule sets as data plus FRCP 6(a)-style
// counting. Pure code with no I/O, so the API, the assistant and tests all
// compute the same dates.
//
// Like the docket-watcher agent this grew from, a computed deadline is a
// lead, not a calendar entry: every result carries its rule citation, a
// confidence level and a needs-verification flag, and the deadlines module
// only syncs a deadline to a calendar after a person has verified it.

import { parseCalendarDate } from "./calendarDate";
import { computePeriod, SERVICE_METHODS, type ServiceMethod } from "./compute";
import { FEDERAL_CIVIL } from "./federal";
import { FLORIDA_CIVIL } from "./florida";
import { NORTH_CAROLINA_CIVIL } from "./northCarolina";
import { SOUTH_CAROLINA_CIVIL } from "./southCarolina";
import { WISCONSIN_CIVIL } from "./wisconsin";
import type {
    ComputedDeadline,
    DeadlineRule,
    RuleSet,
    TriggerFacts,
    TriggerInput,
} from "./types";

export type { CalendarDate } from "./calendarDate";
export { formatCalendarDate, parseCalendarDate } from "./calendarDate";
export type { ServiceMethod } from "./compute";
export { SERVICE_METHODS, serviceMethodLabel } from "./compute";
export type {
    ComputedDeadline,
    DeadlineConfidence,
    DeadlineRule,
    RuleSet,
    TriggerDefinition,
    TriggerFacts,
    TriggerInput,
} from "./types";
export { TRIGGER_FACT_KEYS } from "./types";

export const RULE_SETS: readonly RuleSet[] = [
    FEDERAL_CIVIL,
    FLORIDA_CIVIL,
    NORTH_CAROLINA_CIVIL,
    SOUTH_CAROLINA_CIVIL,
    WISCONSIN_CIVIL,
];

export function findRuleSet(id: string): RuleSet | null {
    return RULE_SETS.find((set) => set.id === id) ?? null;
}

export class DeadlineInputError extends Error {}

function ruleApplies(rule: DeadlineRule, facts: TriggerFacts): boolean {
    if (!rule.when) return true;
    return Object.entries(rule.when).every(
        ([key, expected]) =>
            (facts[key as keyof TriggerFacts] ?? false) === expected,
    );
}

/** Validate untrusted trigger input against a rule set. */
export function parseTriggerInput(
    ruleSet: RuleSet,
    input: {
        triggerId?: unknown;
        triggerDate?: unknown;
        serviceMethod?: unknown;
        facts?: unknown;
    },
): TriggerInput {
    const trigger = ruleSet.triggers.find((t) => t.id === input.triggerId);
    if (!trigger)
        throw new DeadlineInputError("Choose a triggering event from the list.");
    const triggerDate = parseCalendarDate(input.triggerDate);
    if (!triggerDate)
        throw new DeadlineInputError("Enter the trigger date as YYYY-MM-DD.");
    let serviceMethod: ServiceMethod | null = null;
    if (input.serviceMethod !== undefined && input.serviceMethod !== null) {
        if (!SERVICE_METHODS.includes(input.serviceMethod as ServiceMethod))
            throw new DeadlineInputError("Choose how the paper was served.");
        serviceMethod = input.serviceMethod as ServiceMethod;
    }
    const facts: TriggerFacts = {};
    if (input.facts && typeof input.facts === "object") {
        const raw = input.facts as Record<string, unknown>;
        if (typeof raw.governmentParty === "boolean")
            facts.governmentParty = raw.governmentParty;
        if (typeof raw.tortOrInsurer === "boolean")
            facts.tortOrInsurer = raw.tortOrInsurer;
    }
    return { triggerId: trigger.id, triggerDate, serviceMethod, facts };
}

export function computeDeadlines(
    ruleSet: RuleSet,
    input: TriggerInput,
): ComputedDeadline[] {
    const trigger = ruleSet.triggers.find((t) => t.id === input.triggerId);
    if (!trigger) throw new DeadlineInputError("Unknown triggering event.");
    const facts = input.facts ?? {};
    const serviceMethod = trigger.asksServiceMethod
        ? (input.serviceMethod ?? null)
        : null;

    return trigger.rules
        .filter((rule) => ruleApplies(rule, facts))
        .map((rule) => {
            const extension =
                rule.runsFromService && serviceMethod
                    ? ruleSet.serviceExtension(serviceMethod)
                    : null;
            const result = computePeriod({
                triggerDate: input.triggerDate,
                days: rule.days,
                unit: rule.unit,
                direction: rule.direction,
                method: ruleSet.counting,
                serviceExtension: extension,
                serviceMethod,
                extraClosures: input.extraClosures,
            });
            const unknownService =
                !!rule.runsFromService &&
                !!trigger.asksServiceMethod &&
                !serviceMethod;
            const explanation = [...result.steps];
            if (unknownService)
                explanation.push(
                    "How the paper was served was not given, so no days were added for service. Mail service can add days.",
                );
            return {
                ruleId: rule.id,
                title: rule.title,
                citation: rule.citation,
                dueDate: result.dueDate,
                confidence: rule.confidence,
                needsVerification:
                    unknownService ||
                    rule.confidence !== "high" ||
                    result.uncertainHolidayAffectsDate,
                explanation,
                note: rule.note ?? null,
            };
        });
}
