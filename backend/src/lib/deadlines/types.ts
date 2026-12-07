import type { CalendarDate } from "./calendarDate";
import type {
    CountingDirection,
    CountingMethod,
    CountingUnit,
    ServiceExtension,
    ServiceMethod,
} from "./compute";

/**
 * How sure the rule set is that a rule applies as written. As in the
 * docket-watcher agent this reflects the clarity of the rule basis, not the
 * arithmetic: a federal rule that controls by default is high; one that a
 * local rule, standing order or scheduling order commonly changes is medium;
 * one that depends on facts the rule set cannot see is low.
 */
export type DeadlineConfidence = "high" | "medium" | "low";

/** Facts about the case that select between alternative rules. */
export type TriggerFacts = {
    /** The government (federal or state, per the rule set) is the responding party. */
    governmentParty?: boolean;
    /** Wisconsin: a defendant is an insurer, or a claim is founded in tort. */
    tortOrInsurer?: boolean;
};

export const TRIGGER_FACT_KEYS = ["governmentParty", "tortOrInsurer"] as const;

export type DeadlineRule = {
    /** Stable id, saved with each computed deadline. */
    id: string;
    title: string;
    citation: string;
    days: number;
    unit: CountingUnit;
    direction: CountingDirection;
    /** The period runs from service of a paper, so service extensions apply. */
    runsFromService?: boolean;
    confidence: DeadlineConfidence;
    /** What a lawyer should check before relying on the date. */
    note?: string;
    /** Only applies when every listed fact matches. */
    when?: Partial<TriggerFacts>;
};

export type TriggerDefinition = {
    id: string;
    label: string;
    /** Shown under the trigger: what date to enter. */
    help: string;
    /** Ask how the paper was served (for service extensions). */
    asksServiceMethod?: boolean;
    rules: DeadlineRule[];
};

export type RuleSet = {
    id: string;
    name: string;
    jurisdiction: string;
    /** When a person last checked these rules against their source. */
    verifiedAsOf: CalendarDate;
    sourceUrls: string[];
    /** Known amendments that will change these rules, for whoever updates them. */
    pendingChanges?: string;
    counting: CountingMethod;
    serviceExtension(method: ServiceMethod): ServiceExtension | null;
    /** Shown with every deadline from this rule set. */
    caveat: string;
    triggers: TriggerDefinition[];
};

export type TriggerInput = {
    triggerId: string;
    triggerDate: CalendarDate;
    serviceMethod?: ServiceMethod | null;
    facts?: TriggerFacts;
    extraClosures?: { date: CalendarDate; name: string }[];
};

export type ComputedDeadline = {
    ruleId: string;
    title: string;
    citation: string;
    dueDate: CalendarDate;
    confidence: DeadlineConfidence;
    needsVerification: boolean;
    /** How the date was counted, one sentence per step. */
    explanation: string[];
    note: string | null;
};
