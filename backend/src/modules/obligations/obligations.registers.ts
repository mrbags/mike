// Contract registers and their obligations, per matter (project).
//
// Due dates are never stored: each read resolves them from the register's
// terms and events (obligations.resolve.ts). What a person adds, that an
// obligation is verified, done or dismissed, or an override date with its
// reason, lives on the obligation row. When a change to the terms moves an
// obligation's date, that obligation goes back to "proposed" and loses its
// override, so somebody looks at the new date.

import type {
    ContractObligation,
    ContractRegister,
    MatterObligationsResponse,
} from "@mike/contracts";
import { recordAudit } from "../../lib/audit";
import { addDays, parseCalendarDate, type CalendarDate } from "../../lib/deadlines/calendarDate";
import { failure, internalFailure, ok, type ServiceResult } from "../../lib/serviceResult";
import type { Db } from "../../lib/supabase";
import { buildCalendar } from "./obligations.ics";
import {
    datesMoved,
    resolveObligations,
    termEnd,
    type Resolution,
} from "./obligations.resolve";
import {
    eventLabel,
    resolveProject,
    triggerEvent,
    usesBusinessDays,
    type Caller,
    type ObligationRow,
    type RegisterRow,
} from "./obligations.shared";

const MAX_UPCOMING = 12;
/** A reading this old has no worker behind it any more. */
export const READ_ABANDONED_MS = 45 * 60_000;
export const READ_INTERRUPTED =
    "Reading this contract was interrupted. Try again.";

export function readAbandoned(row: RegisterRow, now = Date.now()): boolean {
    return (
        row.state === "reading" &&
        now - Date.parse(row.read_started_at) > READ_ABANDONED_MS
    );
}

/** The caller's own calendar day when it sent a real one, else today in UTC. */
function todayFrom(value: unknown): CalendarDate {
    return parseCalendarDate(value) ?? new Date().toISOString().slice(0, 10);
}

function resolveRows(
    register: RegisterRow,
    obligations: ObligationRow[],
    today: CalendarDate,
): Map<string, Resolution> {
    return resolveObligations(
        {
            effectiveDate: register.effective_date,
            expiryDate: register.expiry_date,
            events: register.events,
            calendar: register.business_day_calendar,
        },
        obligations.map((row) => ({
            key: row.key,
            description: row.description,
            trigger: row.trigger,
            overrideDate: row.override_date,
        })),
        today,
    );
}

function dueDate(row: ObligationRow, resolved: Resolution, today: CalendarDate) {
    if (row.override_date) return row.override_date;
    return (
        resolved.occurrences.find((date) => date >= today) ??
        resolved.occurrences.at(-1) ??
        resolved.computedDate
    );
}

function toObligationDto(
    row: ObligationRow,
    resolved: Resolution,
    today: CalendarDate,
): ContractObligation {
    return {
        id: row.id,
        registerId: row.register_id,
        obligor: row.obligor,
        obligee: row.obligee,
        category: row.category,
        description: row.description,
        clauseRef: row.clause_ref,
        quote: row.quote,
        quoteFound: row.quote_found,
        kind: row.trigger.kind,
        condition: row.condition,
        consequence: row.consequence,
        leadDays: row.lead_days,
        note: row.note,
        computedDate: resolved.computedDate,
        overrideDate: row.override_date,
        overrideReason: row.override_reason,
        dueDate: dueDate(row, resolved, today),
        actBy: row.override_date ? null : resolved.actBy,
        frequency: row.trigger.kind === "recurring" ? row.trigger.frequency : null,
        upcoming: row.override_date
            ? []
            : resolved.occurrences.filter((date) => date >= today).slice(0, MAX_UPCOMING),
        explanation: resolved.explanation,
        waitingFor: row.override_date ? null : resolved.waitingFor,
        status: row.status,
        verifiedAt: row.verified_at,
    };
}

function toRegisterDto(
    row: RegisterRow,
    obligations: ObligationRow[],
    today: CalendarDate,
): ContractRegister {
    const resolved = resolveRows(row, obligations, today);
    const abandoned = readAbandoned(row);
    const eventNames = new Set(Object.keys(row.events));
    for (const obligation of obligations) {
        const event = triggerEvent(obligation.trigger);
        if (event) eventNames.add(event);
    }
    return {
        id: row.id,
        documentId: row.document_id,
        title: row.title,
        state: abandoned ? "failed" : row.state,
        error: abandoned ? READ_INTERRUPTED : row.error,
        parties: row.parties,
        effectiveDate: row.effective_date,
        expiryDate: row.expiry_date,
        renewalMonths: row.renewal_months,
        nextExpiryDate:
            row.expiry_date && row.renewal_months
                ? termEnd(addDays(row.expiry_date, 1), row.renewal_months)
                : null,
        termQuote: row.term_quote,
        governingLaw: row.governing_law,
        events: [...eventNames].sort().map((name) => ({
            name,
            label: eventLabel(name),
            date: row.events[name] ?? null,
        })),
        businessDayCalendar: row.business_day_calendar,
        usesBusinessDays: obligations.some((o) => usesBusinessDays(o.trigger)),
        businessDayQuote: row.business_day_quote,
        noticeQuote: row.notice_quote,
        warnings: row.warnings,
        obligations: obligations.map((o) => toObligationDto(o, resolved.get(o.key)!, today)),
    };
}

async function loadRegister(db: Db, projectId: string, registerId: string) {
    const { data, error } = await db
        .from("contract_registers")
        .select("*")
        .eq("id", registerId)
        .eq("project_id", projectId)
        .maybeSingle();
    if (error) throw error;
    return data as RegisterRow | null;
}

async function loadObligations(db: Db, registerId: string): Promise<ObligationRow[]> {
    const { data, error } = await db
        .from("contract_obligations")
        .select("*")
        .eq("register_id", registerId)
        .order("position", { ascending: true });
    if (error) throw error;
    return (data ?? []) as ObligationRow[];
}

async function loadMatter(db: Db, projectId: string) {
    const { data, error } = await db
        .from("contract_registers")
        .select("*")
        .eq("project_id", projectId)
        .order("created_at", { ascending: true });
    if (error) throw error;
    // One query per register: a matter-wide read could pass the row cap.
    return Promise.all(
        ((data ?? []) as RegisterRow[]).map(async (register) => ({
            register,
            obligations: await loadObligations(db, register.id),
        })),
    );
}

export async function getMatterObligations(
    db: Db,
    projectId: string,
    caller: Caller,
    todayParam?: unknown,
): Promise<ServiceResult<MatterObligationsResponse>> {
    const project = await resolveProject(db, projectId, caller, "project.view");
    if (!project.ok) return project;
    try {
        const today = todayFrom(todayParam);
        const matter = await loadMatter(db, projectId);
        return ok({
            registers: matter.map(({ register, obligations }) =>
                toRegisterDto(register, obligations, today),
            ),
            canEdit: project.data.canEdit,
        });
    } catch (error) {
        return internalFailure(error);
    }
}

/** Send every obligation whose date changed back for a person to check. */
async function reopenMoved(
    db: Db,
    obligations: ObligationRow[],
    before: Map<string, Resolution>,
    after: Map<string, Resolution>,
    exceptId?: string,
): Promise<number> {
    const moved = obligations
        .filter(
            (row) =>
                row.id !== exceptId &&
                row.status !== "dismissed" &&
                (row.status !== "proposed" || row.override_date !== null) &&
                datesMoved(before.get(row.key)!, after.get(row.key)!),
        )
        .map((row) => row.id);
    for (let i = 0; i < moved.length; i += 50) {
        const { error } = await db
            .from("contract_obligations")
            .update({
                status: "proposed",
                verified_by: null,
                verified_at: null,
                override_date: null,
                override_reason: null,
                updated_at: new Date().toISOString(),
            })
            .in("id", moved.slice(i, i + 50));
        if (error) throw error;
    }
    return moved.length;
}

export type RegisterBody = {
    title?: unknown;
    effectiveDate?: unknown;
    expiryDate?: unknown;
    events?: unknown;
    businessDayCalendar?: unknown;
};

const DATE_DETAIL = "Enter dates as YYYY-MM-DD.";

type RegisterPatch = Partial<
    Pick<
        RegisterRow,
        "title" | "effective_date" | "expiry_date" | "events" | "business_day_calendar"
    >
>;

function parseRegisterPatch(body: RegisterBody, row: RegisterRow): ServiceResult<RegisterPatch> {
    const patch: RegisterPatch = {};
    if (body.title !== undefined) {
        const title = typeof body.title === "string" ? body.title.trim() : "";
        if (!title || title.length > 300)
            return failure("validation", "Give the contract a name of up to 300 characters.");
        patch.title = title;
    }
    for (const [field, column] of [
        ["effectiveDate", "effective_date"],
        ["expiryDate", "expiry_date"],
    ] as const) {
        const value = body[field];
        if (value === undefined) continue;
        const date = value === null ? null : parseCalendarDate(value);
        if (value !== null && !date) return failure("validation", DATE_DETAIL);
        patch[column] = date;
    }
    if (body.events !== undefined) {
        if (!body.events || typeof body.events !== "object" || Array.isArray(body.events))
            return failure("validation", DATE_DETAIL);
        const events = { ...row.events };
        for (const [name, value] of Object.entries(body.events)) {
            if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 80)
                return failure("validation", "Choose an event from the contract.");
            const date = value === null ? null : parseCalendarDate(value);
            if (value !== null && !date) return failure("validation", DATE_DETAIL);
            if (date) events[name] = date;
            else delete events[name];
        }
        if (Object.keys(events).length > 100)
            return failure("validation", "Choose an event from the contract.");
        patch.events = events;
    }
    if (body.businessDayCalendar !== undefined) {
        if (body.businessDayCalendar !== "federal" && body.businessDayCalendar !== "weekdays")
            return failure("validation", "Choose how business days are counted.");
        patch.business_day_calendar = body.businessDayCalendar;
    }
    const next = { ...row, ...patch };
    if (next.effective_date && next.expiry_date && next.expiry_date < next.effective_date)
        return failure("validation", "The expiry date is before the effective date.");
    return ok(patch);
}

/** Change a contract's terms or an event's date, and move what depends on it. */
export async function updateRegister(
    db: Db,
    projectId: string,
    registerId: string,
    caller: Caller,
    body: RegisterBody,
): Promise<ServiceResult<{ reopened: number }>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    try {
        const row = await loadRegister(db, projectId, registerId);
        if (!row) return failure("not_found", "Contract not found");
        if (row.state !== "ready")
            return failure("conflict", "Wait until this contract has been read.");
        const patch = parseRegisterPatch(body, row);
        if (!patch.ok) return patch;
        const obligations = await loadObligations(db, registerId);
        const today = todayFrom(undefined);
        const before = resolveRows(row, obligations, today);
        const after = resolveRows({ ...row, ...patch.data }, obligations, today);
        const { error } = await db
            .from("contract_registers")
            .update({ ...patch.data, updated_at: new Date().toISOString() })
            .eq("id", registerId)
            .eq("project_id", projectId);
        if (error) throw error;
        const reopened = await reopenMoved(db, obligations, before, after);
        await recordAudit(db, {
            userId: caller.userId,
            userEmail: caller.userEmail,
            orgId: project.data.orgId,
            projectId,
            documentId: row.document_id,
            action: "obligations.register_updated",
            title: row.title,
            detail: { fields: Object.keys(patch.data), reopened },
        });
        return ok({ reopened });
    } catch (error) {
        return internalFailure(error);
    }
}

export async function deleteRegister(
    db: Db,
    projectId: string,
    registerId: string,
    caller: Caller,
): Promise<ServiceResult<null>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    try {
        const row = await loadRegister(db, projectId, registerId);
        if (!row) return failure("not_found", "Contract not found");
        const { error } = await db
            .from("contract_registers")
            .delete()
            .eq("id", registerId)
            .eq("project_id", projectId);
        if (error) throw error;
        await recordAudit(db, {
            userId: caller.userId,
            userEmail: caller.userEmail,
            orgId: project.data.orgId,
            projectId,
            documentId: row.document_id,
            action: "obligations.register_deleted",
            title: row.title,
        });
        return ok(null);
    } catch (error) {
        return internalFailure(error);
    }
}

const STATUS_ACTION = {
    proposed: "obligations.reopened",
    verified: "obligations.verified",
    done: "obligations.completed",
    dismissed: "obligations.dismissed",
} as const;

export type ObligationBody = {
    status?: unknown;
    overrideDate?: unknown;
    overrideReason?: unknown;
};

/**
 * Verify, complete, dismiss or reopen an obligation, or set or clear an
 * override date. An override needs a reason, and a changed date has to be
 * verified again unless the same request verifies it.
 */
export async function updateObligation(
    db: Db,
    projectId: string,
    obligationId: string,
    caller: Caller,
    body: ObligationBody,
): Promise<ServiceResult<null>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    const { status } = body;
    if (
        status !== undefined &&
        status !== "proposed" &&
        status !== "verified" &&
        status !== "done" &&
        status !== "dismissed"
    )
        return failure("validation", "Choose proposed, verified, done or dismissed.");
    let overrideDate: string | null | undefined;
    let overrideReason: string | null = null;
    if (body.overrideDate !== undefined) {
        overrideDate = body.overrideDate === null ? null : parseCalendarDate(body.overrideDate);
        if (body.overrideDate !== null) {
            if (!overrideDate) return failure("validation", DATE_DETAIL);
            overrideReason =
                typeof body.overrideReason === "string" ? body.overrideReason.trim() : "";
            if (!overrideReason || overrideReason.length > 1000)
                return failure("validation", "Say why the date changed, in up to 1,000 characters.");
        }
    }
    if (status === undefined && overrideDate === undefined)
        return failure("validation", "Nothing to change.");
    try {
        const { data, error: loadError } = await db
            .from("contract_obligations")
            .select("*")
            .eq("id", obligationId)
            .eq("project_id", projectId)
            .maybeSingle();
        if (loadError) throw loadError;
        const row = data as ObligationRow | null;
        if (!row) return failure("not_found", "Obligation not found");
        if (row.trigger.kind === "recurring" && status === "done")
            return failure(
                "validation",
                "A repeating obligation stays open. Dismiss it if it no longer applies.",
            );
        if (row.trigger.kind === "recurring" && overrideDate)
            return failure("validation", "A repeating obligation has no single date to change.");

        const now = new Date().toISOString();
        const nextStatus =
            status ?? (overrideDate !== undefined && row.status !== "dismissed" ? "proposed" : row.status);
        const patch: Record<string, unknown> = { status: nextStatus, updated_at: now };
        if (nextStatus === "verified" && (row.status !== "verified" || overrideDate !== undefined)) {
            patch.verified_by = caller.userId;
            patch.verified_at = now;
        } else if (nextStatus === "proposed") {
            patch.verified_by = null;
            patch.verified_at = null;
        }
        if (overrideDate !== undefined) {
            patch.override_date = overrideDate;
            patch.override_reason = overrideReason;
        }
        const { error } = await db
            .from("contract_obligations")
            .update(patch)
            .eq("id", obligationId)
            .eq("project_id", projectId);
        if (error) throw error;

        // Other obligations may run from this one's date.
        let reopened = 0;
        if (overrideDate !== undefined) {
            const register = await loadRegister(db, projectId, row.register_id);
            if (register) {
                const siblings = await loadObligations(db, row.register_id);
                const today = todayFrom(undefined);
                const was = siblings.map((s) =>
                    s.id === row.id ? { ...s, override_date: row.override_date } : s,
                );
                const is = siblings.map((s) =>
                    s.id === row.id ? { ...s, override_date: overrideDate ?? null } : s,
                );
                reopened = await reopenMoved(
                    db,
                    siblings,
                    resolveRows(register, was, today),
                    resolveRows(register, is, today),
                    row.id,
                );
            }
        }
        await recordAudit(db, {
            userId: caller.userId,
            userEmail: caller.userEmail,
            orgId: project.data.orgId,
            projectId,
            action:
                overrideDate !== undefined && status === undefined
                    ? "obligations.date_changed"
                    : STATUS_ACTION[nextStatus],
            title: row.description,
            detail: { obligationId, overrideDate: overrideDate ?? null, reopened },
        });
        return ok(null);
    } catch (error) {
        return internalFailure(error);
    }
}

/** Verified obligations with a date still to come, as a calendar file. */
export async function exportObligationsCalendar(
    db: Db,
    projectId: string,
    caller: Caller,
    todayParam?: unknown,
): Promise<ServiceResult<string>> {
    const project = await resolveProject(db, projectId, caller, "project.view");
    if (!project.ok) return project;
    try {
        const today = todayFrom(todayParam);
        const matter = await loadMatter(db, projectId);
        const entries = matter.flatMap(({ register, obligations }) => {
            const resolved = resolveRows(register, obligations, today);
            return obligations
                .filter((row) => row.status === "verified")
                .flatMap((row) => {
                    const { occurrences, computedDate, actBy } = resolved.get(row.key)!;
                    const dates = row.override_date
                        ? [row.override_date]
                        : occurrences.length
                          ? occurrences
                          : computedDate
                            ? [computedDate]
                            : [];
                    return dates
                        .filter((date) => date >= today)
                        .map((date) => ({
                            row,
                            contract: register.title,
                            date,
                            actBy: row.override_date ? null : actBy,
                        }));
                });
        });
        if (!entries.length)
            return failure(
                "conflict",
                "Verify an obligation with an upcoming date first. Only verified obligations go in the calendar file.",
            );
        return ok(buildCalendar(project.data, entries, new Date()));
    } catch (error) {
        return internalFailure(error);
    }
}
