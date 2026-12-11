// The intake lifecycle: open an intake with the people involved (which runs
// the conflict check at once), clear a possible conflict, take the client's
// account of the matter, and accept it as a new matter or decline it.
//
// The order is enforced here, not only in the UI: the story cannot be saved
// until the conflict check has come back clear or an attorney has cleared
// it, and an intake with an open possible conflict cannot become a matter.

import type {
    ClientIntake,
    ClientIntakeListItem,
    IntakeEmergencyScreen,
    IntakeSensitiveDataKind,
} from "@mike/contracts";
import { recordAudit } from "../../lib/audit";
import { failure, ok, type ServiceResult } from "../../lib/serviceResult";
import type { Db } from "../../lib/supabase";
import { createProject } from "../projects/projects.service";
import { findConflicts } from "./intake.conflicts";
import {
    raiseUrgency,
    removeSensitiveData,
    screenEmergency,
} from "./intake.guards";
import {
    conflictAllowsStory,
    INTAKE_COLUMNS,
    loadIntake,
    loadParties,
    MAX_NAME_LENGTH,
    MAX_STORY_LENGTH,
    nowIso,
    optionalText,
    parseParties,
    resolveIntakeWorkspace,
    toIntakeDto,
    toListItem,
    type Caller,
    type IntakeRow,
    type PartyInput,
    type PartyRow,
} from "./intake.shared";
import { normalizeName } from "./intake.matching";

const LIST_LIMIT = 200;

export async function listIntakes(
    db: Db,
    caller: Caller,
    workspaceRaw: unknown,
): Promise<ServiceResult<{ intakes: ClientIntakeListItem[] }>> {
    const workspace = await resolveIntakeWorkspace(db, caller, workspaceRaw);
    if (!workspace.ok) return workspace;
    const query = db.from("client_intakes").select(INTAKE_COLUMNS);
    const scoped = workspace.data.orgId
        ? query.eq("org_id", workspace.data.orgId)
        : query.eq("personal_user_id", caller.userId);
    const { data, error } = await scoped
        .order("created_at", { ascending: false })
        .limit(LIST_LIMIT);
    if (error) throw error;
    return ok({ intakes: ((data ?? []) as IntakeRow[]).map(toListItem) });
}

export async function getIntake(
    db: Db,
    intakeId: string,
    caller: Caller,
): Promise<ServiceResult<ClientIntake>> {
    const intake = await loadIntake(db, intakeId, caller);
    if (!intake.ok) return intake;
    return ok(toIntakeDto(intake.data, await loadParties(db, intakeId)));
}

async function replaceParties(
    db: Db,
    intakeId: string,
    parties: PartyInput[],
): Promise<PartyRow[]> {
    const { error: deleteError } = await db
        .from("client_intake_parties")
        .delete()
        .eq("intake_id", intakeId);
    if (deleteError) throw deleteError;
    if (parties.length > 0) {
        const { error } = await db.from("client_intake_parties").insert(
            parties.map((party) => ({
                intake_id: intakeId,
                name: party.name,
                normalized_name: party.normalized,
                role: party.role,
            })),
        );
        if (error) throw error;
    }
    return loadParties(db, intakeId);
}

/** The prospect is always a party, whether or not the form listed them. */
function withProspect(prospectName: string, parties: PartyInput[]): PartyInput[] {
    const normalized = normalizeName(prospectName);
    const others = parties.filter(
        (party) => !(party.role === "prospect" && party.normalized === normalized),
    );
    return [{ name: prospectName, normalized, role: "prospect" }, ...others];
}

/** Run the conflict check and store its result. */
async function recheck(
    db: Db,
    intake: IntakeRow,
    parties: PartyRow[],
    caller: Caller,
): Promise<IntakeRow> {
    const result = await findConflicts(db, intake, parties, caller);
    const { data, error } = await db
        .from("client_intakes")
        .update({
            conflict_status: result.status,
            conflict_hits: result.hits,
            conflict_checked_at: nowIso(),
            conflict_cleared_by: null,
            conflict_cleared_at: null,
            conflict_clearance_note: null,
            updated_at: nowIso(),
        })
        .eq("id", intake.id)
        .select(INTAKE_COLUMNS)
        .single();
    if (error) throw error;
    return data as IntakeRow;
}

export async function createIntake(
    db: Db,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<ClientIntake>> {
    const workspace = await resolveIntakeWorkspace(db, caller, body.workspace);
    if (!workspace.ok) return workspace;
    const prospectName = optionalText(body.prospectName, MAX_NAME_LENGTH);
    if (!prospectName) return failure("validation", "Enter the prospective client's name.");
    if (!normalizeName(prospectName))
        return failure("validation", "Enter the prospective client's name.");
    const parsed = parseParties(body.parties);
    if (!parsed.ok) return parsed;
    const orgId = workspace.data.orgId;
    const { data, error } = await db
        .from("client_intakes")
        .insert({
            org_id: orgId,
            personal_user_id: orgId ? null : caller.userId,
            created_by: caller.userId,
            prospect_name: prospectName,
            prospect_email: optionalText(body.prospectEmail, 320) ?? null,
            prospect_phone: optionalText(body.prospectPhone, 40) ?? null,
            matter_type: optionalText(body.matterType, 120) ?? null,
            urgency: "routine",
            urgency_reasons: [],
            sensitive_data_removed: [],
            conflict_status: "not_run",
            conflict_hits: [],
            status: "open",
        })
        .select(INTAKE_COLUMNS)
        .single();
    if (error) throw error;
    const row = data as IntakeRow;
    const parties = await replaceParties(db, row.id, withProspect(prospectName, parsed.data));
    const checked = await recheck(db, row, parties, caller);
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId,
        action: "intake.created",
        detail: {
            intake_id: row.id,
            party_count: parties.length,
            conflict_status: checked.conflict_status,
            hit_count: checked.conflict_hits.length,
        },
    });
    return ok(toIntakeDto(checked, parties));
}

/** Change the people involved; the conflict check runs again. */
export async function updateIntakeParties(
    db: Db,
    intakeId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<ClientIntake>> {
    const intake = await loadIntake(db, intakeId, caller);
    if (!intake.ok) return intake;
    if (intake.data.status !== "open")
        return failure("conflict", "This intake has already been decided.");
    const parsed = parseParties(body.parties);
    if (!parsed.ok) return parsed;
    const parties = await replaceParties(
        db,
        intakeId,
        withProspect(intake.data.prospect_name, parsed.data),
    );
    const checked = await recheck(db, intake.data, parties, caller);
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId: intake.data.org_id,
        action: "intake.conflict_rechecked",
        detail: {
            intake_id: intakeId,
            party_count: parties.length,
            conflict_status: checked.conflict_status,
            hit_count: checked.conflict_hits.length,
        },
    });
    return ok(toIntakeDto(checked, parties));
}

/** Run the conflict check again with the same parties (matters change). */
export async function rerunConflictCheck(
    db: Db,
    intakeId: string,
    caller: Caller,
): Promise<ServiceResult<ClientIntake>> {
    const intake = await loadIntake(db, intakeId, caller);
    if (!intake.ok) return intake;
    if (intake.data.status !== "open")
        return failure("conflict", "This intake has already been decided.");
    const parties = await loadParties(db, intakeId);
    const checked = await recheck(db, intake.data, parties, caller);
    return ok(toIntakeDto(checked, parties));
}

export async function clearConflict(
    db: Db,
    intakeId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<ClientIntake>> {
    const intake = await loadIntake(db, intakeId, caller);
    if (!intake.ok) return intake;
    if (intake.data.conflict_status !== "possible")
        return failure("conflict", "There is no possible conflict to clear on this intake.");
    const note = optionalText(body.note, 2000);
    if (!note)
        return failure("validation", "Explain why the possible conflict does not stop this intake.");
    const now = nowIso();
    const { data, error } = await db
        .from("client_intakes")
        .update({
            conflict_status: "cleared",
            conflict_cleared_by: caller.userId,
            conflict_cleared_at: now,
            conflict_clearance_note: note,
            updated_at: now,
        })
        .eq("id", intakeId)
        .eq("conflict_status", "possible")
        .select(INTAKE_COLUMNS)
        .maybeSingle();
    if (error) throw error;
    if (!data) return failure("conflict", "The conflict check changed. Review it again.");
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId: intake.data.org_id,
        action: "intake.conflict_cleared",
        detail: { intake_id: intakeId, hit_count: intake.data.conflict_hits.length },
    });
    return ok(toIntakeDto(data as IntakeRow, await loadParties(db, intakeId)));
}

export type ScreenResult = IntakeEmergencyScreen & {
    sensitiveData: IntakeSensitiveDataKind[];
};

/** Screen text as it is typed, without saving it. */
export function screenIntakeText(body: Record<string, unknown>): ServiceResult<ScreenResult> {
    if (typeof body.text !== "string")
        return failure("validation", "text is required.");
    const text = body.text.slice(0, MAX_STORY_LENGTH);
    return ok({
        ...screenEmergency(text),
        sensitiveData: removeSensitiveData(text).removed,
    });
}

export async function submitStory(
    db: Db,
    intakeId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<{ intake: ClientIntake; screen: ScreenResult }>> {
    const intake = await loadIntake(db, intakeId, caller);
    if (!intake.ok) return intake;
    const row = intake.data;
    if (row.status !== "open")
        return failure("conflict", "This intake has already been decided.");
    if (!conflictAllowsStory(row.conflict_status))
        return failure(
            "conflict",
            row.conflict_status === "possible"
                ? "Stop before taking the client's story: the conflict check found a possible conflict. An attorney must clear it first."
                : "Run the conflict check before taking the client's story.",
        );
    if (typeof body.story !== "string" || !body.story.trim())
        return failure("validation", "Enter what happened.");
    if (body.story.length > MAX_STORY_LENGTH)
        return failure("validation", `Keep the story under ${MAX_STORY_LENGTH} characters.`);
    const cleaned = removeSensitiveData(body.story.trim());
    const screen = screenEmergency(cleaned.text);
    const urgency = raiseUrgency(row.urgency, screen.urgency);
    const reasons = [...new Set([...(row.urgency_reasons ?? []), ...screen.reasons])];
    const removed = [...new Set([...(row.sensitive_data_removed ?? []), ...cleaned.removed])];
    const matterType = optionalText(body.matterType, 120);
    const now = nowIso();
    const { data, error } = await db
        .from("client_intakes")
        .update({
            story: cleaned.text,
            story_submitted_at: now,
            urgency,
            urgency_reasons: reasons,
            sensitive_data_removed: removed,
            ...(matterType !== undefined ? { matter_type: matterType } : {}),
            // A new story makes an earlier summary stale.
            summary: null,
            client_message: null,
            summarized_at: null,
            updated_at: now,
        })
        .eq("id", intakeId)
        .select(INTAKE_COLUMNS)
        .single();
    if (error) throw error;
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId: row.org_id,
        action: "intake.story_submitted",
        detail: {
            intake_id: intakeId,
            urgency,
            urgency_reasons: reasons,
            sensitive_data_removed: cleaned.removed,
        },
    });
    return ok({
        intake: toIntakeDto(data as IntakeRow, await loadParties(db, intakeId)),
        screen: { ...screen, urgency, sensitiveData: cleaned.removed },
    });
}

const PARTY_ROLE_FOR_MATTER = {
    prospect: "client",
    adverse: "adverse",
    related: "related",
} as const;

export async function acceptIntake(
    db: Db,
    intakeId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<ClientIntake>> {
    const intake = await loadIntake(db, intakeId, caller);
    if (!intake.ok) return intake;
    const row = intake.data;
    if (row.status !== "open")
        return failure("conflict", "This intake has already been decided.");
    if (!conflictAllowsStory(row.conflict_status))
        return failure(
            "conflict",
            "Clear the conflict check before opening a matter from this intake.",
        );
    const name =
        optionalText(body.projectName, 200) ??
        `${row.prospect_name}${row.matter_type ? ` (${row.matter_type})` : ""}`;
    const created = await createProject(db, {
        userId: caller.userId,
        name,
        practice: row.matter_type ?? undefined,
        org_id: row.org_id,
        visibility: body.visibility,
    });
    if (!created.ok) {
        if (created.kind === "validation") return failure("validation", created.detail);
        throw created.error;
    }
    const projectId = created.project.id as string;
    const parties = await loadParties(db, intakeId);
    if (parties.length > 0) {
        const { error: partiesError } = await db.from("matter_parties").upsert(
            parties.map((party) => ({
                project_id: projectId,
                name: party.name,
                normalized_name: party.normalized_name,
                role: PARTY_ROLE_FOR_MATTER[party.role],
                created_by: caller.userId,
            })),
            { onConflict: "project_id,normalized_name,role", ignoreDuplicates: true },
        );
        if (partiesError) throw partiesError;
    }
    const now = nowIso();
    const { data, error } = await db
        .from("client_intakes")
        .update({
            status: "accepted",
            project_id: projectId,
            decided_by: caller.userId,
            decided_at: now,
            updated_at: now,
        })
        .eq("id", intakeId)
        .eq("status", "open")
        .select(INTAKE_COLUMNS)
        .maybeSingle();
    if (error) throw error;
    if (!data) return failure("conflict", "This intake has already been decided.");
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId: row.org_id,
        projectId,
        action: "intake.accepted",
        title: name,
        detail: { intake_id: intakeId, conflict_status: row.conflict_status },
    });
    return ok(toIntakeDto(data as IntakeRow, parties));
}

export async function declineIntake(
    db: Db,
    intakeId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<ClientIntake>> {
    const intake = await loadIntake(db, intakeId, caller);
    if (!intake.ok) return intake;
    if (intake.data.status !== "open")
        return failure("conflict", "This intake has already been decided.");
    const now = nowIso();
    const { data, error } = await db
        .from("client_intakes")
        .update({
            status: "declined",
            decline_reason: optionalText(body.reason, 2000) ?? null,
            decided_by: caller.userId,
            decided_at: now,
            updated_at: now,
        })
        .eq("id", intakeId)
        .eq("status", "open")
        .select(INTAKE_COLUMNS)
        .maybeSingle();
    if (error) throw error;
    if (!data) return failure("conflict", "This intake has already been decided.");
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId: intake.data.org_id,
        action: "intake.declined",
        detail: { intake_id: intakeId },
    });
    return ok(toIntakeDto(data as IntakeRow, await loadParties(db, intakeId)));
}
