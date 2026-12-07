// Types and helpers shared by the deadlines module's topic files.

import type { MatterDeadline, MatterDeadlineTrigger } from "@mike/contracts";
import { checkProjectAccess } from "../../lib/access";
import { can, type Capability } from "../../lib/permissions";
import { failure, ok, type ServiceResult } from "../../lib/serviceResult";
import type { Db } from "../../lib/supabase";

export type Caller = {
    userId: string;
    userEmail: string | undefined;
};

export type ProjectContext = {
    projectId: string;
    projectName: string;
    orgId: string | null;
};

/**
 * The project, if the caller holds `required` in it. A project the caller
 * cannot see is reported as missing so the endpoint never doubles as an
 * existence oracle; a read-only member asking to write gets a 403.
 */
export async function resolveProject(
    db: Db,
    projectId: string,
    caller: Caller,
    required: Capability,
): Promise<ServiceResult<ProjectContext>> {
    const access = await checkProjectAccess(
        projectId,
        caller.userId,
        caller.userEmail,
        db,
    );
    if (!access.ok) return failure("not_found", "Project not found");
    if (!can(access.projectRole, required))
        return failure(
            "forbidden",
            "You do not have permission to change deadlines in this project.",
        );
    const { data, error } = await db
        .from("projects")
        .select("name")
        .eq("id", projectId)
        .maybeSingle();
    if (error) throw error;
    return ok({
        projectId,
        projectName: (data?.name as string | undefined) ?? "Matter",
        orgId: access.project.org_id ?? null,
    });
}

export type TriggerRow = {
    id: string;
    project_id: string;
    rule_set_id: string;
    trigger_id: string;
    trigger_date: string;
    service_method: string | null;
    facts: Record<string, unknown>;
    extra_closures: { date: string; name: string }[];
    label: string | null;
    created_by: string | null;
    created_at: string;
    updated_at: string;
};

export type DeadlineRow = {
    id: string;
    project_id: string;
    trigger_row_id: string;
    rule_id: string;
    title: string;
    citation: string;
    computed_date: string;
    override_date: string | null;
    override_reason: string | null;
    confidence: "high" | "medium" | "low";
    needs_verification: boolean;
    explanation: string[];
    note: string | null;
    status: "proposed" | "verified" | "dismissed";
    verified_by: string | null;
    verified_at: string | null;
    created_at: string;
    updated_at: string;
};

export type CalendarEventRow = {
    deadline_id: string;
    user_id: string;
    org_id: string | null;
    calendar_id: string;
    google_event_id: string;
    synced_date: string;
    synced_at: string;
};

export function effectiveDate(row: Pick<DeadlineRow, "computed_date" | "override_date">) {
    return row.override_date ?? row.computed_date;
}

export function toTriggerDto(row: TriggerRow): MatterDeadlineTrigger {
    return {
        id: row.id,
        ruleSetId: row.rule_set_id,
        triggerId: row.trigger_id,
        triggerDate: row.trigger_date,
        serviceMethod: row.service_method,
        facts: row.facts as MatterDeadlineTrigger["facts"],
        label: row.label,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

export function toDeadlineDto(
    row: DeadlineRow,
    syncedForCaller: CalendarEventRow | undefined,
): MatterDeadline {
    return {
        id: row.id,
        triggerRowId: row.trigger_row_id,
        ruleId: row.rule_id,
        title: row.title,
        citation: row.citation,
        computedDate: row.computed_date,
        overrideDate: row.override_date,
        overrideReason: row.override_reason,
        dueDate: effectiveDate(row),
        confidence: row.confidence,
        needsVerification: row.needs_verification,
        explanation: row.explanation,
        note: row.note,
        status: row.status,
        verifiedBy: row.verified_by,
        verifiedAt: row.verified_at,
        calendar: syncedForCaller
            ? {
                  synced: true,
                  syncedDate: syncedForCaller.synced_date,
                  stale: syncedForCaller.synced_date !== effectiveDate(row),
              }
            : { synced: false, syncedDate: null, stale: false },
    };
}
