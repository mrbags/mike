// Google Calendar sync for verified deadlines.
//
// Each member syncs to their own primary calendar through the Google
// Calendar connection they already made for the project's workspace
// (Settings → Connectors); nothing new is authorized here. An event is an
// all-day entry carrying the deadline's id as a private extended property,
// so a retry after a lost response finds the event instead of creating a
// second one. matter_deadline_calendar_events remembers every event so a
// later change to the deadline can update or remove it.
//
// Calendars hold verified deadlines only: the matters topic calls
// removeCalendarEvents when a deadline is dismissed, reopened or deleted,
// and resyncCalendarEvents when a verified deadline's date moves. Those
// follow-ups are best effort: the deadline change itself has already been
// saved, and an event that could not be updated shows as stale in the list.

import type {
    DeadlineSyncResult,
    MatterDeadlinesCalendarStatus,
} from "@mike/contracts";
import type { ConnectorOwner } from "../../lib/connectorOwner";
import { addDays } from "../../lib/deadlines/calendarDate";
import { googleJson, GoogleApiError } from "../../lib/integrations/googleWorkspaceApi";
import {
    GoogleWorkspaceError,
    googleWorkspaceEnv,
    isWorkspaceProviderAvailable,
    loadWorkspaceGrant,
    workspaceAccessToken,
} from "../../lib/integrations/googleWorkspaceAuth";
import { logError } from "../../lib/log";
import { safeError } from "../../lib/safeError";
import {
    failure,
    internalFailure,
    ok,
    type ServiceResult,
} from "../../lib/serviceResult";
import type { Db } from "../../lib/supabase";
import {
    effectiveDate,
    resolveProject,
    type CalendarEventRow,
    type Caller,
    type DeadlineRow,
    type ProjectContext,
} from "./deadlines.shared";

const PROVIDER = "google-calendar" as const;
const CALENDAR_ID = "primary";
const MAX_SYNC_BATCH = 200;

export async function calendarStatusFor(
    db: Db,
    owner: ConnectorOwner,
): Promise<MatterDeadlinesCalendarStatus> {
    const env = googleWorkspaceEnv();
    const available =
        isWorkspaceProviderAvailable(PROVIDER) && !!(env.clientId && env.clientSecret);
    if (!available) return { available, connected: false, writeEnabled: false };
    const grant = await loadWorkspaceGrant(db, owner, PROVIDER);
    return {
        available,
        connected: !!grant && grant.enabled !== false,
        writeEnabled: grant?.write_enabled === true && grant.enabled !== false,
    };
}

function matterLink(projectId: string): string | null {
    const base = process.env.FRONTEND_URL?.trim().replace(/\/+$/, "");
    return base ? `${base}/projects/${projectId}?tab=deadlines` : null;
}

export function eventBody(row: DeadlineRow, project: ProjectContext) {
    const date = effectiveDate(row);
    const lines = [
        `${row.title}`,
        `Rule: ${row.citation}`,
        row.override_date
            ? `Date set by override (computed date was ${row.computed_date}): ${row.override_reason ?? ""}`
            : `Computed under ${row.citation}.`,
        row.verified_at ? `Verified in Mike on ${row.verified_at.slice(0, 10)}.` : "",
        row.note ? `Note: ${row.note}` : "",
        matterLink(project.projectId) ?? "",
    ].filter(Boolean);
    return {
        summary: `${project.projectName}: ${row.title}`.slice(0, 1000),
        description: lines.join("\n").slice(0, 8000),
        start: { date },
        end: { date: addDays(date, 1) },
        transparency: "transparent",
        reminders: {
            useDefault: false,
            overrides: [
                { method: "popup", minutes: 7 * 24 * 60 },
                { method: "popup", minutes: 24 * 60 },
            ],
        },
        extendedProperties: { private: { mikeDeadlineId: row.id } },
    };
}

function eventsPath(eventId?: string) {
    return `/calendars/${encodeURIComponent(CALENDAR_ID)}/events${eventId ? `/${encodeURIComponent(eventId)}` : ""}`;
}

/** An event a lost response left behind, found by its private property. */
async function findExistingEvent(token: string, deadlineId: string) {
    const found = await googleJson(PROVIDER, token, eventsPath(), {
        privateExtendedProperty: `mikeDeadlineId=${deadlineId}`,
        maxResults: "1",
        showDeleted: "false",
    });
    const items = Array.isArray(found.items) ? found.items : [];
    const first = items[0] as { id?: unknown } | undefined;
    return typeof first?.id === "string" ? first.id : null;
}

function isGone(error: unknown) {
    return error instanceof GoogleApiError && [404, 410].includes(error.status);
}

function userMessage(error: unknown): string {
    return error instanceof GoogleWorkspaceError
        ? error.message
        : "Google Calendar could not complete this request.";
}

async function upsertEvent(
    db: Db,
    token: string,
    owner: ConnectorOwner,
    row: DeadlineRow,
    existing: CalendarEventRow | undefined,
    project: ProjectContext,
): Promise<DeadlineSyncResult["outcome"]> {
    const body = eventBody(row, project);
    const date = effectiveDate(row);
    let eventId = existing?.google_event_id ?? null;
    let outcome: DeadlineSyncResult["outcome"] = "updated";
    if (eventId) {
        try {
            await googleJson(PROVIDER, token, eventsPath(eventId), {}, {
                method: "PUT",
                body: JSON.stringify(body),
            });
        } catch (error) {
            if (!isGone(error)) throw error;
            eventId = null; // Deleted in Google; make a new one.
        }
    }
    if (!eventId) {
        eventId = await findExistingEvent(token, row.id);
        if (eventId) {
            await googleJson(PROVIDER, token, eventsPath(eventId), {}, {
                method: "PUT",
                body: JSON.stringify(body),
            });
        } else {
            const created = await googleJson(PROVIDER, token, eventsPath(), {}, {
                method: "POST",
                body: JSON.stringify(body),
            });
            if (typeof created.id !== "string")
                throw new GoogleWorkspaceError("Google Calendar did not return the new event.");
            eventId = created.id;
            outcome = "created";
        }
    }
    const { error } = await db.from("matter_deadline_calendar_events").upsert(
        {
            deadline_id: row.id,
            user_id: owner.userId,
            org_id: owner.orgId,
            calendar_id: CALENDAR_ID,
            google_event_id: eventId,
            synced_date: date,
            synced_at: new Date().toISOString(),
        },
        { onConflict: "deadline_id,user_id" },
    );
    if (error) throw error;
    return outcome;
}

/**
 * Put the caller's verified deadlines on their Google Calendar: the listed
 * ones, or every verified deadline in the matter. Each deadline reports its
 * own outcome, so one failure does not hide the others.
 */
export async function syncDeadlines(
    db: Db,
    projectId: string,
    caller: Caller,
    deadlineIds: unknown,
): Promise<ServiceResult<DeadlineSyncResult[]>> {
    const project = await resolveProject(db, projectId, caller, "project.view");
    if (!project.ok) return project;
    if (
        deadlineIds !== undefined &&
        (!Array.isArray(deadlineIds) ||
            deadlineIds.length > MAX_SYNC_BATCH ||
            !deadlineIds.every((id) => typeof id === "string"))
    )
        return failure("validation", "List the deadlines to sync.");
    const owner: ConnectorOwner = {
        userId: caller.userId,
        orgId: project.data.orgId,
    };
    try {
        const status = await calendarStatusFor(db, owner);
        if (!status.available)
            return failure("unavailable", "Google Calendar is not offered on this Mike server.");
        if (!status.connected)
            return failure(
                "conflict",
                "Connect Google Calendar in Settings → Connectors to sync deadlines.",
                "calendar_not_connected",
            );
        if (!status.writeEnabled)
            return failure(
                "conflict",
                "Google Calendar is connected without permission to add events. Reconnect it and allow calendar access.",
                "calendar_read_only",
            );
        let query = db
            .from("matter_deadlines")
            .select("*")
            .eq("project_id", projectId);
        if (Array.isArray(deadlineIds)) query = query.in("id", deadlineIds as string[]);
        else query = query.eq("status", "verified");
        const { data, error } = await query.limit(MAX_SYNC_BATCH);
        if (error) throw error;
        const rows = (data ?? []) as DeadlineRow[];
        const { data: eventData, error: eventError } = await db
            .from("matter_deadline_calendar_events")
            .select("*")
            .eq("user_id", caller.userId)
            .in(
                "deadline_id",
                rows.map((r) => r.id),
            );
        if (eventError) throw eventError;
        const events = new Map(
            ((eventData ?? []) as CalendarEventRow[]).map((e) => [e.deadline_id, e]),
        );
        const token = await workspaceAccessToken(db, owner, PROVIDER);
        const results: DeadlineSyncResult[] = [];
        for (const row of rows) {
            if (row.status !== "verified") {
                results.push({
                    deadlineId: row.id,
                    outcome: "skipped",
                    detail: "Verify this deadline before adding it to a calendar.",
                });
                continue;
            }
            const existing = events.get(row.id);
            if (existing && existing.synced_date === effectiveDate(row)) {
                results.push({ deadlineId: row.id, outcome: "unchanged" });
                continue;
            }
            try {
                const outcome = await upsertEvent(db, token, owner, row, existing, project.data);
                results.push({ deadlineId: row.id, outcome });
            } catch (error) {
                logError("deadlines.calendar", safeError(error));
                results.push({
                    deadlineId: row.id,
                    outcome: "failed",
                    detail: userMessage(error),
                });
            }
        }
        return ok(results);
    } catch (error) {
        if (error instanceof GoogleWorkspaceError)
            return failure("conflict", error.message, "calendar_failed");
        return internalFailure(error);
    }
}

/** Take one deadline off the caller's own calendar. */
export async function unsyncDeadline(
    db: Db,
    projectId: string,
    deadlineId: string,
    caller: Caller,
): Promise<ServiceResult<null>> {
    const project = await resolveProject(db, projectId, caller, "project.view");
    if (!project.ok) return project;
    try {
        const { data: deadline, error: deadlineError } = await db
            .from("matter_deadlines")
            .select("id")
            .eq("id", deadlineId)
            .eq("project_id", projectId)
            .maybeSingle();
        if (deadlineError) throw deadlineError;
        if (!deadline) return failure("not_found", "Deadline not found");
        const { data, error } = await db
            .from("matter_deadline_calendar_events")
            .select("*")
            .eq("deadline_id", deadlineId)
            .eq("user_id", caller.userId)
            .maybeSingle();
        if (error) throw error;
        if (!data) return ok(null);
        const failed = await deleteEvents(db, [data as CalendarEventRow]);
        if (failed)
            return failure(
                "conflict",
                "Google Calendar could not remove the event. Try again.",
                "calendar_failed",
            );
        return ok(null);
    } catch (error) {
        return internalFailure(error);
    }
}

/** Delete events and their rows. Returns how many could not be deleted. */
async function deleteEvents(db: Db, rows: CalendarEventRow[]): Promise<number> {
    let failed = 0;
    const tokens = new Map<string, Promise<string>>();
    for (const row of rows) {
        const owner: ConnectorOwner = { userId: row.user_id, orgId: row.org_id };
        const key = `${row.user_id}:${row.org_id ?? ""}`;
        try {
            if (!tokens.has(key))
                tokens.set(key, workspaceAccessToken(db, owner, PROVIDER));
            const token = await tokens.get(key)!;
            try {
                await googleJson(
                    PROVIDER,
                    token,
                    `/calendars/${encodeURIComponent(row.calendar_id)}/events/${encodeURIComponent(row.google_event_id)}`,
                    {},
                    { method: "DELETE" },
                );
            } catch (error) {
                if (!isGone(error)) throw error;
            }
        } catch (error) {
            failed += 1;
            logError("deadlines.calendar", safeError(error));
            // Keep the row to retry later, unless the member's Google
            // connection is gone: then nothing here can reach the event.
            const unreachable =
                error instanceof GoogleWorkspaceError &&
                error.kind === "google.auth_failed";
            if (!unreachable) continue;
        }
        const { error } = await db
            .from("matter_deadline_calendar_events")
            .delete()
            .eq("deadline_id", row.deadline_id)
            .eq("user_id", row.user_id);
        if (error) throw error;
    }
    return failed;
}

/** Every member's event for these deadlines, removed best effort. */
export async function removeCalendarEvents(
    db: Db,
    deadlineIds: string[],
): Promise<void> {
    if (!deadlineIds.length) return;
    const { data, error } = await db
        .from("matter_deadline_calendar_events")
        .select("*")
        .in("deadline_id", deadlineIds);
    if (error) throw error;
    await deleteEvents(db, (data ?? []) as CalendarEventRow[]);
}

/** Move every member's event for these verified deadlines to the new date. */
export async function resyncCalendarEvents(
    db: Db,
    deadlineIds: string[],
    project: ProjectContext,
): Promise<void> {
    if (!deadlineIds.length) return;
    const [{ data: events, error }, { data: deadlines, error: dError }] =
        await Promise.all([
            db
                .from("matter_deadline_calendar_events")
                .select("*")
                .in("deadline_id", deadlineIds),
            db.from("matter_deadlines").select("*").in("id", deadlineIds),
        ]);
    if (error) throw error;
    if (dError) throw dError;
    const byId = new Map(((deadlines ?? []) as DeadlineRow[]).map((d) => [d.id, d]));
    for (const event of (events ?? []) as CalendarEventRow[]) {
        const row = byId.get(event.deadline_id);
        if (!row || row.status !== "verified") continue;
        const owner: ConnectorOwner = { userId: event.user_id, orgId: event.org_id };
        try {
            const token = await workspaceAccessToken(db, owner, PROVIDER);
            await upsertEvent(db, token, owner, row, event, project);
        } catch (error) {
            // Left stale: the list shows it, and the member can sync again.
            logError("deadlines.calendar", safeError(error));
        }
    }
}
