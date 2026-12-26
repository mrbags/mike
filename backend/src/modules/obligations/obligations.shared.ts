// Types and helpers shared by the obligations module's topic files.

import type {
    BusinessDayCalendar,
    ObligationCategory,
    ObligationStatus,
    ObligationTrigger,
} from "@mike/contracts";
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
    canEdit: boolean;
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
            "You do not have permission to change obligations in this project.",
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
        canEdit: can(access.projectRole, "content.edit"),
    });
}

export type RegisterRow = {
    id: string;
    project_id: string;
    document_id: string | null;
    title: string;
    state: "reading" | "ready" | "failed";
    read_id: string;
    read_started_at: string;
    error: string | null;
    model: string | null;
    parties: string[];
    effective_date: string | null;
    expiry_date: string | null;
    renewal_months: number | null;
    term_quote: string | null;
    governing_law: string | null;
    events: Record<string, string>;
    business_day_calendar: BusinessDayCalendar;
    business_day_quote: string | null;
    notice_quote: string | null;
    warnings: string[];
    created_by: string | null;
    created_at: string;
    updated_at: string;
};

export type ObligationRow = {
    id: string;
    register_id: string;
    project_id: string;
    key: string;
    position: number;
    obligor: string;
    obligee: string | null;
    category: ObligationCategory;
    description: string;
    clause_ref: string | null;
    quote: string;
    quote_found: boolean;
    trigger: ObligationTrigger;
    condition: string | null;
    consequence: string | null;
    lead_days: number;
    note: string | null;
    override_date: string | null;
    override_reason: string | null;
    status: ObligationStatus;
    verified_by: string | null;
    verified_at: string | null;
    created_at: string;
    updated_at: string;
};

/** "Termination Date" -> "termination-date": how keys and events are named. */
export function slug(value: string): string {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 70)
        .replace(/^-+|-+$/g, "");
}

/** "data-breach-confirmed" -> "Data breach confirmed". */
export function eventLabel(name: string): string {
    const words = name.replace(/-/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The event an obligation runs from, or null when it runs from none. */
export function triggerEvent(trigger: ObligationTrigger): string | null {
    if (trigger.kind === "event") return trigger.event;
    if (trigger.kind === "relative" && trigger.anchor.startsWith("event:"))
        return trigger.anchor.slice("event:".length);
    return null;
}

export function usesBusinessDays(trigger: ObligationTrigger): boolean {
    return (
        (trigger.kind === "relative" && trigger.unit === "business_days") ||
        (trigger.kind === "recurring" && trigger.businessDayOfMonth !== null)
    );
}
