// Triggering events and the deadlines they start, per matter (project).
//
// A trigger row records the event a lawyer entered; its deadlines are always
// recomputed from it by the rule engine (lib/deadlines), never edited
// directly. What a person adds on top — verification, an override date with
// its reason, dismissal — lives on the deadline row and survives a
// recompute unless the computed date itself moves, in which case the
// deadline returns to "proposed" so somebody looks at it again.

import type {
    ComputedDeadlinePreview,
    DeadlineRuleSetSummary,
    MatterDeadlinesResponse,
} from "@mike/contracts";
import { recordAudit } from "../../lib/audit";
import {
    computeDeadlines,
    DeadlineInputError,
    findRuleSet,
    parseCalendarDate,
    parseTriggerInput,
    RULE_SETS,
    SERVICE_METHODS,
    TRIGGER_FACT_KEYS,
    type ComputedDeadline,
    type RuleSet,
    type TriggerInput,
} from "../../lib/deadlines";
import {
    failure,
    internalFailure,
    ok,
    type ServiceResult,
} from "../../lib/serviceResult";
import type { Db } from "../../lib/supabase";
import {
    calendarStatusFor,
    removeCalendarEvents,
    resyncCalendarEvents,
} from "./deadlines.calendar";
import {
    resolveProject,
    toDeadlineDto,
    toTriggerDto,
    type Caller,
    type CalendarEventRow,
    type DeadlineRow,
    type TriggerRow,
} from "./deadlines.shared";

const MAX_TRIGGERS_PER_MATTER = 500;
const MAX_EXTRA_CLOSURES = 60;

/** Rule sets as the client needs them: no counting internals. */
export function listRuleSets(): DeadlineRuleSetSummary[] {
    return RULE_SETS.map((set) => ({
        id: set.id,
        name: set.name,
        jurisdiction: set.jurisdiction,
        verifiedAsOf: set.verifiedAsOf,
        caveat: set.caveat,
        serviceMethods: [...SERVICE_METHODS].filter(
            (method) =>
                method === "personal" ||
                method === "electronic" ||
                set.serviceExtension(method) !== null,
        ),
        triggers: set.triggers.map((trigger) => ({
            id: trigger.id,
            label: trigger.label,
            help: trigger.help,
            asksServiceMethod: !!trigger.asksServiceMethod,
            facts: TRIGGER_FACT_KEYS.filter((key) =>
                trigger.rules.some((rule) => rule.when && key in rule.when),
            ),
            rules: trigger.rules.map((rule) => ({
                id: rule.id,
                title: rule.title,
                citation: rule.citation,
                confidence: rule.confidence,
            })),
        })),
    }));
}

export type TriggerBody = {
    ruleSetId?: unknown;
    triggerId?: unknown;
    triggerDate?: unknown;
    serviceMethod?: unknown;
    facts?: unknown;
    label?: unknown;
    extraClosures?: unknown;
};

type ParsedTrigger = {
    ruleSet: RuleSet;
    input: TriggerInput;
    label: string | null;
};

function parseExtraClosures(value: unknown): { date: string; name: string }[] {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > MAX_EXTRA_CLOSURES)
        throw new DeadlineInputError(
            `List at most ${MAX_EXTRA_CLOSURES} court closures.`,
        );
    return value.map((entry) => {
        const date = parseCalendarDate(
            entry && typeof entry === "object" ? (entry as { date?: unknown }).date : entry,
        );
        if (!date)
            throw new DeadlineInputError("Enter each court closure as YYYY-MM-DD.");
        const rawName =
            entry && typeof entry === "object"
                ? (entry as { name?: unknown }).name
                : undefined;
        const name =
            typeof rawName === "string" && rawName.trim()
                ? rawName.trim().slice(0, 100)
                : "Court closure";
        return { date, name };
    });
}

function parseTriggerBody(body: TriggerBody): ParsedTrigger {
    const ruleSet =
        typeof body.ruleSetId === "string" ? findRuleSet(body.ruleSetId) : null;
    if (!ruleSet) throw new DeadlineInputError("Choose a rule set.");
    const input = parseTriggerInput(ruleSet, body);
    input.extraClosures = parseExtraClosures(body.extraClosures);
    let label: string | null = null;
    if (body.label !== undefined && body.label !== null) {
        if (typeof body.label !== "string" || body.label.length > 200)
            throw new DeadlineInputError("Keep the label under 200 characters.");
        label = body.label.trim() || null;
    }
    return { ruleSet, input, label };
}

function compute(parsed: ParsedTrigger): ComputedDeadline[] {
    return computeDeadlines(parsed.ruleSet, parsed.input);
}

/** Compute without saving, for the "add trigger" form's live preview. */
export async function previewDeadlines(
    db: Db,
    projectId: string,
    caller: Caller,
    body: TriggerBody,
): Promise<ServiceResult<ComputedDeadlinePreview[]>> {
    const project = await resolveProject(db, projectId, caller, "project.view");
    if (!project.ok) return project;
    try {
        return ok(compute(parseTriggerBody(body)));
    } catch (error) {
        if (error instanceof DeadlineInputError)
            return failure("validation", error.message);
        return internalFailure(error);
    }
}

async function loadMatter(db: Db, projectId: string) {
    const [triggers, deadlines] = await Promise.all([
        db
            .from("matter_deadline_triggers")
            .select("*")
            .eq("project_id", projectId)
            .order("trigger_date", { ascending: true })
            .limit(MAX_TRIGGERS_PER_MATTER),
        db
            .from("matter_deadlines")
            .select("*")
            .eq("project_id", projectId)
            .order("computed_date", { ascending: true }),
    ]);
    if (triggers.error) throw triggers.error;
    if (deadlines.error) throw deadlines.error;
    return {
        triggers: (triggers.data ?? []) as TriggerRow[],
        deadlines: (deadlines.data ?? []) as DeadlineRow[],
    };
}

async function callerEvents(
    db: Db,
    userId: string,
    deadlineIds: string[],
): Promise<Map<string, CalendarEventRow>> {
    if (!deadlineIds.length) return new Map();
    const { data, error } = await db
        .from("matter_deadline_calendar_events")
        .select("*")
        .eq("user_id", userId)
        .in("deadline_id", deadlineIds);
    if (error) throw error;
    return new Map(
        ((data ?? []) as CalendarEventRow[]).map((row) => [row.deadline_id, row]),
    );
}

export async function getMatterDeadlines(
    db: Db,
    projectId: string,
    caller: Caller,
): Promise<ServiceResult<MatterDeadlinesResponse>> {
    const project = await resolveProject(db, projectId, caller, "project.view");
    if (!project.ok) return project;
    try {
        const editor = await resolveProject(db, projectId, caller, "content.edit");
        const { triggers, deadlines } = await loadMatter(db, projectId);
        const events = await callerEvents(
            db,
            caller.userId,
            deadlines.map((d) => d.id),
        );
        return ok({
            triggers: triggers.map(toTriggerDto),
            deadlines: deadlines
                .map((row) => toDeadlineDto(row, events.get(row.id)))
                .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
            canEdit: editor.ok,
            calendar: await calendarStatusFor(db, {
                userId: caller.userId,
                orgId: project.data.orgId,
            }),
        });
    } catch (error) {
        return internalFailure(error);
    }
}

function deadlineInsert(
    projectId: string,
    triggerRowId: string,
    computed: ComputedDeadline,
) {
    return {
        project_id: projectId,
        trigger_row_id: triggerRowId,
        rule_id: computed.ruleId,
        title: computed.title,
        citation: computed.citation,
        computed_date: computed.dueDate,
        confidence: computed.confidence,
        needs_verification: computed.needsVerification,
        explanation: computed.explanation,
        note: computed.note,
        status: "proposed" as const,
    };
}

export async function createTrigger(
    db: Db,
    projectId: string,
    caller: Caller,
    body: TriggerBody,
): Promise<ServiceResult<{ triggerId: string }>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    let parsed: ParsedTrigger;
    let computed: ComputedDeadline[];
    try {
        parsed = parseTriggerBody(body);
        computed = compute(parsed);
    } catch (error) {
        if (error instanceof DeadlineInputError)
            return failure("validation", error.message);
        return internalFailure(error);
    }
    try {
        const { count, error: countError } = await db
            .from("matter_deadline_triggers")
            .select("id", { count: "exact", head: true })
            .eq("project_id", projectId);
        if (countError) throw countError;
        if ((count ?? 0) >= MAX_TRIGGERS_PER_MATTER)
            return failure(
                "conflict",
                "This matter has reached the limit of triggering events.",
            );
        const { data: trigger, error } = await db
            .from("matter_deadline_triggers")
            .insert({
                project_id: projectId,
                rule_set_id: parsed.ruleSet.id,
                trigger_id: parsed.input.triggerId,
                trigger_date: parsed.input.triggerDate,
                service_method: parsed.input.serviceMethod ?? null,
                facts: parsed.input.facts ?? {},
                extra_closures: parsed.input.extraClosures ?? [],
                label: parsed.label,
                created_by: caller.userId,
            })
            .select("id")
            .single();
        if (error) throw error;
        const triggerRowId = trigger.id as string;
        if (computed.length) {
            const { error: insertError } = await db
                .from("matter_deadlines")
                .insert(computed.map((c) => deadlineInsert(projectId, triggerRowId, c)));
            if (insertError) {
                // Keep the matter consistent: no trigger without its deadlines.
                await db.from("matter_deadline_triggers").delete().eq("id", triggerRowId);
                throw insertError;
            }
        }
        await recordAudit(db, {
            userId: caller.userId,
            userEmail: caller.userEmail,
            orgId: project.data.orgId,
            projectId,
            action: "deadlines.trigger_created",
            title: project.data.projectName,
            detail: {
                ruleSetId: parsed.ruleSet.id,
                triggerId: parsed.input.triggerId,
                triggerDate: parsed.input.triggerDate,
                deadlines: computed.length,
            },
        });
        return ok({ triggerId: triggerRowId });
    } catch (error) {
        return internalFailure(error);
    }
}

async function loadTrigger(db: Db, projectId: string, triggerRowId: string) {
    const { data, error } = await db
        .from("matter_deadline_triggers")
        .select("*")
        .eq("id", triggerRowId)
        .eq("project_id", projectId)
        .maybeSingle();
    if (error) throw error;
    return data as TriggerRow | null;
}

/** Change a trigger's date, service method, facts or label and recompute. */
export async function updateTrigger(
    db: Db,
    projectId: string,
    triggerRowId: string,
    caller: Caller,
    body: TriggerBody,
): Promise<ServiceResult<{ triggerId: string }>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    try {
        const existing = await loadTrigger(db, projectId, triggerRowId);
        if (!existing) return failure("not_found", "Triggering event not found");
        let parsed: ParsedTrigger;
        let computed: ComputedDeadline[];
        try {
            parsed = parseTriggerBody({
                ruleSetId: existing.rule_set_id,
                triggerId: existing.trigger_id,
                triggerDate: body.triggerDate ?? existing.trigger_date,
                serviceMethod:
                    body.serviceMethod !== undefined
                        ? body.serviceMethod
                        : existing.service_method,
                facts: body.facts ?? existing.facts,
                label: body.label !== undefined ? body.label : existing.label,
                extraClosures: body.extraClosures ?? existing.extra_closures,
            });
            computed = compute(parsed);
        } catch (error) {
            if (error instanceof DeadlineInputError)
                return failure("validation", error.message);
            throw error;
        }
        const { error } = await db
            .from("matter_deadline_triggers")
            .update({
                trigger_date: parsed.input.triggerDate,
                service_method: parsed.input.serviceMethod ?? null,
                facts: parsed.input.facts ?? {},
                extra_closures: parsed.input.extraClosures ?? [],
                label: parsed.label,
                updated_at: new Date().toISOString(),
            })
            .eq("id", triggerRowId)
            .eq("project_id", projectId);
        if (error) throw error;

        const { data: currentRows, error: currentError } = await db
            .from("matter_deadlines")
            .select("*")
            .eq("trigger_row_id", triggerRowId);
        if (currentError) throw currentError;
        const current = new Map(
            ((currentRows ?? []) as DeadlineRow[]).map((row) => [row.rule_id, row]),
        );
        const keep = new Set(computed.map((c) => c.ruleId));
        const gone = [...current.values()].filter((row) => !keep.has(row.rule_id));
        const reopened: string[] = [];
        const changed: string[] = [];
        for (const c of computed) {
            const row = current.get(c.ruleId);
            if (!row) {
                const { error: insertError } = await db
                    .from("matter_deadlines")
                    .insert(deadlineInsert(projectId, triggerRowId, c));
                if (insertError) throw insertError;
                continue;
            }
            const moved = row.computed_date !== c.dueDate;
            const patch: Record<string, unknown> = {
                title: c.title,
                citation: c.citation,
                computed_date: c.dueDate,
                confidence: c.confidence,
                needs_verification: c.needsVerification,
                explanation: c.explanation,
                note: c.note,
                updated_at: new Date().toISOString(),
            };
            if (moved && row.status === "verified") {
                patch.status = "proposed";
                patch.verified_by = null;
                patch.verified_at = null;
                reopened.push(row.id);
            } else if (moved) {
                changed.push(row.id);
            }
            const { error: updateError } = await db
                .from("matter_deadlines")
                .update(patch)
                .eq("id", row.id);
            if (updateError) throw updateError;
        }
        // Calendars hold verified deadlines only: take down events for the
        // deadlines that went away or need verifying again.
        await removeCalendarEvents(db, [...gone.map((r) => r.id), ...reopened]);
        if (gone.length) {
            const { error: deleteError } = await db
                .from("matter_deadlines")
                .delete()
                .in(
                    "id",
                    gone.map((r) => r.id),
                );
            if (deleteError) throw deleteError;
        }
        if (changed.length) await resyncCalendarEvents(db, changed, project.data);
        await recordAudit(db, {
            userId: caller.userId,
            userEmail: caller.userEmail,
            orgId: project.data.orgId,
            projectId,
            action: "deadlines.trigger_updated",
            title: project.data.projectName,
            detail: {
                triggerId: existing.trigger_id,
                triggerDate: parsed.input.triggerDate,
                reopened: reopened.length,
                removed: gone.length,
            },
        });
        return ok({ triggerId: triggerRowId });
    } catch (error) {
        return internalFailure(error);
    }
}

export async function deleteTrigger(
    db: Db,
    projectId: string,
    triggerRowId: string,
    caller: Caller,
): Promise<ServiceResult<null>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    try {
        const existing = await loadTrigger(db, projectId, triggerRowId);
        if (!existing) return failure("not_found", "Triggering event not found");
        const { data: rows, error: rowsError } = await db
            .from("matter_deadlines")
            .select("id")
            .eq("trigger_row_id", triggerRowId);
        if (rowsError) throw rowsError;
        await removeCalendarEvents(
            db,
            (rows ?? []).map((r) => r.id as string),
        );
        const { error } = await db
            .from("matter_deadline_triggers")
            .delete()
            .eq("id", triggerRowId)
            .eq("project_id", projectId);
        if (error) throw error;
        await recordAudit(db, {
            userId: caller.userId,
            userEmail: caller.userEmail,
            orgId: project.data.orgId,
            projectId,
            action: "deadlines.trigger_deleted",
            title: project.data.projectName,
            detail: {
                triggerId: existing.trigger_id,
                triggerDate: existing.trigger_date,
            },
        });
        return ok(null);
    } catch (error) {
        return internalFailure(error);
    }
}

const DEADLINE_STATUS_ACTION = {
    proposed: "deadlines.deadline_reopened",
    verified: "deadlines.deadline_verified",
    dismissed: "deadlines.deadline_dismissed",
} as const;

export type DeadlineBody = {
    status?: unknown;
    overrideDate?: unknown;
    overrideReason?: unknown;
};

/**
 * Verify, reopen or dismiss a deadline, or set or clear an override date.
 * An override needs a reason, and changing the date of a verified deadline
 * without verifying it again in the same request reopens it.
 */
export async function updateDeadline(
    db: Db,
    projectId: string,
    deadlineId: string,
    caller: Caller,
    body: DeadlineBody,
): Promise<ServiceResult<null>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    const status = body.status;
    if (
        status !== undefined &&
        status !== "proposed" &&
        status !== "verified" &&
        status !== "dismissed"
    )
        return failure("validation", "Choose proposed, verified or dismissed.");
    let overrideDate: string | null | undefined;
    let overrideReason: string | null | undefined;
    if (body.overrideDate !== undefined) {
        if (body.overrideDate === null) {
            overrideDate = null;
            overrideReason = null;
        } else {
            overrideDate = parseCalendarDate(body.overrideDate);
            if (!overrideDate)
                return failure("validation", "Enter the override date as YYYY-MM-DD.");
            if (
                typeof body.overrideReason !== "string" ||
                !body.overrideReason.trim() ||
                body.overrideReason.length > 1000
            )
                return failure(
                    "validation",
                    "Give a reason for the override, such as the order that sets the date.",
                );
            overrideReason = body.overrideReason.trim();
        }
    }
    if (status === undefined && overrideDate === undefined)
        return failure("validation", "Nothing to change.");
    try {
        const { data, error } = await db
            .from("matter_deadlines")
            .select("*")
            .eq("id", deadlineId)
            .eq("project_id", projectId)
            .maybeSingle();
        if (error) throw error;
        const row = data as DeadlineRow | null;
        if (!row) return failure("not_found", "Deadline not found");

        const now = new Date().toISOString();
        const patch: Record<string, unknown> = { updated_at: now };
        const dateMoved =
            overrideDate !== undefined && overrideDate !== row.override_date;
        if (overrideDate !== undefined) {
            patch.override_date = overrideDate;
            patch.override_reason = overrideReason;
        }
        let nextStatus = status ?? row.status;
        if (status === undefined && dateMoved && row.status === "verified")
            nextStatus = "proposed";
        patch.status = nextStatus;
        if (nextStatus === "verified") {
            if (row.status !== "verified" || dateMoved) {
                patch.verified_by = caller.userId;
                patch.verified_at = now;
            }
        } else {
            patch.verified_by = null;
            patch.verified_at = null;
        }
        const { error: updateError } = await db
            .from("matter_deadlines")
            .update(patch)
            .eq("id", deadlineId)
            .eq("project_id", projectId);
        if (updateError) throw updateError;

        if (nextStatus !== "verified") await removeCalendarEvents(db, [deadlineId]);
        else if (dateMoved) await resyncCalendarEvents(db, [deadlineId], project.data);

        await recordAudit(db, {
            userId: caller.userId,
            userEmail: caller.userEmail,
            orgId: project.data.orgId,
            projectId,
            action: DEADLINE_STATUS_ACTION[nextStatus],
            title: `${row.title} (${row.citation})`,
            detail: {
                ruleId: row.rule_id,
                computedDate: row.computed_date,
                overrideDate: overrideDate === undefined ? row.override_date : overrideDate,
                ...(overrideReason ? { overrideReason } : {}),
            },
        });
        return ok(null);
    } catch (error) {
        return internalFailure(error);
    }
}
