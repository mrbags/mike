// Types and helpers shared by the intake module's topic files.

import type {
    ClientIntake,
    ClientIntakeListItem,
    IntakeConflictHit,
    IntakeConflictStatus,
    IntakeEmergencyReason,
    IntakeParty,
    IntakePartyRole,
    IntakeSensitiveDataKind,
    IntakeStatus,
    IntakeSummary,
    IntakeUrgency,
} from "@mike/contracts";
import { getOrgRole } from "../../lib/access";
import { isPersonalOrg } from "../../lib/personalOrgs";
import { failure, ok, type ServiceResult } from "../../lib/serviceResult";
import type { Db } from "../../lib/supabase";
import { UUID_PATTERN } from "../../lib/uuid";
import { normalizeName } from "./intake.matching";

export type Caller = {
    userId: string;
    userEmail: string | undefined;
};

/** Where an intake lives: a firm workspace, or the caller's Personal one. */
export type IntakeWorkspace = { orgId: string | null };

export const PARTY_ROLES: readonly IntakePartyRole[] = [
    "prospect",
    "adverse",
    "related",
];
export const MAX_PARTIES = 40;
export const MAX_NAME_LENGTH = 200;
export const MAX_STORY_LENGTH = 20000;

export const INTAKE_COLUMNS =
    "id, org_id, personal_user_id, created_by, prospect_name, prospect_email, prospect_phone, matter_type, story, story_submitted_at, urgency, urgency_reasons, sensitive_data_removed, conflict_status, conflict_hits, conflict_checked_at, conflict_cleared_by, conflict_cleared_at, conflict_clearance_note, summary, client_message, summarized_at, status, project_id, decided_by, decided_at, decline_reason, created_at, updated_at";

export type IntakeRow = {
    id: string;
    org_id: string | null;
    personal_user_id: string | null;
    created_by: string | null;
    prospect_name: string;
    prospect_email: string | null;
    prospect_phone: string | null;
    matter_type: string | null;
    story: string | null;
    story_submitted_at: string | null;
    urgency: IntakeUrgency;
    urgency_reasons: IntakeEmergencyReason[];
    sensitive_data_removed: IntakeSensitiveDataKind[];
    conflict_status: IntakeConflictStatus;
    conflict_hits: IntakeConflictHit[];
    conflict_checked_at: string | null;
    conflict_cleared_by: string | null;
    conflict_cleared_at: string | null;
    conflict_clearance_note: string | null;
    summary: IntakeSummary | null;
    client_message: string | null;
    summarized_at: string | null;
    status: IntakeStatus;
    project_id: string | null;
    decided_by: string | null;
    decided_at: string | null;
    decline_reason: string | null;
    created_at: string;
    updated_at: string;
};

export type PartyRow = {
    id: string;
    intake_id: string;
    name: string;
    normalized_name: string;
    role: IntakePartyRole;
    created_at: string;
};

/**
 * The workspace named by `raw` ("personal" or an organization id) if the
 * caller belongs to it. Not a member reads as missing, never forbidden.
 */
export async function resolveIntakeWorkspace(
    db: Db,
    caller: Caller,
    raw: unknown,
): Promise<ServiceResult<IntakeWorkspace>> {
    if (raw === undefined || raw === null || raw === "" || raw === "personal")
        return ok({ orgId: null });
    if (typeof raw !== "string" || !UUID_PATTERN.test(raw))
        return failure("validation", "workspace must be \"personal\" or an organization id.");
    const orgId = raw.toLowerCase();
    const [role, personal] = await Promise.all([
        getOrgRole(caller.userId, orgId, db),
        isPersonalOrg(db, orgId),
    ]);
    if (!role || personal) return failure("not_found", "Workspace not found");
    return ok({ orgId });
}

/** The intake, if the caller may see it: a member of its firm, or its owner. */
export async function loadIntake(
    db: Db,
    intakeId: string,
    caller: Caller,
): Promise<ServiceResult<IntakeRow>> {
    if (!UUID_PATTERN.test(intakeId)) return failure("not_found", "Intake not found");
    const { data, error } = await db
        .from("client_intakes")
        .select(INTAKE_COLUMNS)
        .eq("id", intakeId)
        .maybeSingle();
    if (error) throw error;
    const row = data as IntakeRow | null;
    if (!row) return failure("not_found", "Intake not found");
    if (row.org_id) {
        const role = await getOrgRole(caller.userId, row.org_id, db);
        if (!role) return failure("not_found", "Intake not found");
    } else if (row.personal_user_id !== caller.userId) {
        return failure("not_found", "Intake not found");
    }
    return ok(row);
}

export async function loadParties(db: Db, intakeId: string): Promise<PartyRow[]> {
    const { data, error } = await db
        .from("client_intake_parties")
        .select("id, intake_id, name, normalized_name, role, created_at")
        .eq("intake_id", intakeId)
        .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as PartyRow[];
}

export function optionalText(value: unknown, max: number): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim().replace(/\s+/g, " ");
    return trimmed ? trimmed.slice(0, max) : null;
}

export type PartyInput = { name: string; normalized: string; role: IntakePartyRole };

/**
 * Validated parties from a request body. Blank names are dropped; a name
 * that normalizes to nothing (only punctuation) is refused.
 */
export function parseParties(raw: unknown): ServiceResult<PartyInput[]> {
    if (raw === undefined || raw === null) return ok([]);
    if (!Array.isArray(raw)) return failure("validation", "parties must be a list.");
    if (raw.length > MAX_PARTIES)
        return failure("validation", `An intake can list at most ${MAX_PARTIES} people or companies.`);
    const parties: PartyInput[] = [];
    for (const entry of raw) {
        if (!entry || typeof entry !== "object")
            return failure("validation", "Each party needs a name and a role.");
        const { name, role } = entry as { name?: unknown; role?: unknown };
        const text = optionalText(name, MAX_NAME_LENGTH);
        if (!text) continue;
        if (typeof role !== "string" || !PARTY_ROLES.includes(role as IntakePartyRole))
            return failure("validation", "A party's role must be prospect, adverse or related.");
        const normalized = normalizeName(text);
        if (!normalized)
            return failure("validation", `"${text.slice(0, 40)}" is not a name that can be checked.`);
        parties.push({ name: text, normalized, role: role as IntakePartyRole });
    }
    return ok(parties);
}

export function toPartyDto(row: PartyRow): IntakeParty {
    return { id: row.id, name: row.name, role: row.role };
}

export function toIntakeDto(row: IntakeRow, parties: PartyRow[]): ClientIntake {
    return {
        id: row.id,
        orgId: row.org_id,
        prospectName: row.prospect_name,
        prospectEmail: row.prospect_email,
        prospectPhone: row.prospect_phone,
        matterType: row.matter_type,
        parties: parties.map(toPartyDto),
        story: row.story,
        storySubmittedAt: row.story_submitted_at,
        urgency: row.urgency,
        urgencyReasons: row.urgency_reasons ?? [],
        sensitiveDataRemoved: row.sensitive_data_removed ?? [],
        conflictStatus: row.conflict_status,
        conflictHits: row.conflict_hits ?? [],
        conflictCheckedAt: row.conflict_checked_at,
        conflictClearedAt: row.conflict_cleared_at,
        conflictClearanceNote: row.conflict_clearance_note,
        summary: row.summary,
        clientMessage: row.client_message,
        summarizedAt: row.summarized_at,
        status: row.status,
        projectId: row.project_id,
        decidedAt: row.decided_at,
        declineReason: row.decline_reason,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

export function toListItem(row: IntakeRow): ClientIntakeListItem {
    return {
        id: row.id,
        prospectName: row.prospect_name,
        matterType: row.matter_type,
        urgency: row.urgency,
        conflictStatus: row.conflict_status,
        status: row.status,
        hasStory: row.story_submitted_at !== null,
        projectId: row.project_id,
        createdAt: row.created_at,
    };
}

/** True once a person may hear the client's account of the matter. */
export function conflictAllowsStory(status: IntakeConflictStatus): boolean {
    return status === "clear" || status === "cleared";
}

export function nowIso(): string {
    return new Date().toISOString();
}
