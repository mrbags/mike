// The parties of a matter: who the firm represents and who is on the other
// side. Intake conflict checks read them. Accepting an intake fills them in;
// these functions let a matter's members keep them current.

import type { MatterParty, MatterPartyRole } from "@mike/contracts";
import { checkProjectAccess } from "../../lib/access";
import { recordAudit } from "../../lib/audit";
import { can, type Capability } from "../../lib/permissions";
import { failure, ok, type ServiceResult } from "../../lib/serviceResult";
import type { Db } from "../../lib/supabase";
import { UUID_PATTERN } from "../../lib/uuid";
import { normalizeName } from "./intake.matching";
import { MAX_NAME_LENGTH, optionalText, type Caller } from "./intake.shared";

const MATTER_ROLES: readonly MatterPartyRole[] = ["client", "adverse", "related"];
const MAX_MATTER_PARTIES = 500;

type MatterPartyRow = {
    id: string;
    project_id: string;
    name: string;
    role: MatterPartyRole;
    created_at: string;
};

async function resolveProject(
    db: Db,
    projectId: string,
    caller: Caller,
    required: Capability,
): Promise<ServiceResult<{ orgId: string | null }>> {
    if (!UUID_PATTERN.test(projectId)) return failure("not_found", "Project not found");
    const access = await checkProjectAccess(projectId, caller.userId, caller.userEmail, db);
    if (!access.ok) return failure("not_found", "Project not found");
    if (!can(access.projectRole, required))
        return failure("forbidden", "You do not have permission to change this matter's parties.");
    return ok({ orgId: access.project.org_id ?? null });
}

function toDto(row: MatterPartyRow): MatterParty {
    return { id: row.id, name: row.name, role: row.role, createdAt: row.created_at };
}

async function listRows(db: Db, projectId: string): Promise<MatterPartyRow[]> {
    const { data, error } = await db
        .from("matter_parties")
        .select("id, project_id, name, role, created_at")
        .eq("project_id", projectId)
        .order("created_at", { ascending: true })
        .limit(MAX_MATTER_PARTIES);
    if (error) throw error;
    return (data ?? []) as MatterPartyRow[];
}

export async function listMatterParties(
    db: Db,
    projectId: string,
    caller: Caller,
): Promise<ServiceResult<{ parties: MatterParty[]; canEdit: boolean }>> {
    const project = await resolveProject(db, projectId, caller, "project.view");
    if (!project.ok) return project;
    const editor = await checkProjectAccess(projectId, caller.userId, caller.userEmail, db);
    const canEdit = editor.ok && can(editor.projectRole, "content.edit");
    return ok({ parties: (await listRows(db, projectId)).map(toDto), canEdit });
}

export async function addMatterParty(
    db: Db,
    projectId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<MatterParty>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    const name = optionalText(body.name, MAX_NAME_LENGTH);
    if (!name) return failure("validation", "Enter a name.");
    const normalized = normalizeName(name);
    if (!normalized) return failure("validation", "Enter a name.");
    if (typeof body.role !== "string" || !MATTER_ROLES.includes(body.role as MatterPartyRole))
        return failure("validation", "A party's role must be client, adverse or related.");
    const existing = await listRows(db, projectId);
    if (existing.length >= MAX_MATTER_PARTIES)
        return failure("validation", `A matter can list at most ${MAX_MATTER_PARTIES} parties.`);
    const { data, error } = await db
        .from("matter_parties")
        .insert({
            project_id: projectId,
            name,
            normalized_name: normalized,
            role: body.role,
            created_by: caller.userId,
        })
        .select("id, project_id, name, role, created_at")
        .single();
    if (error) {
        if ((error as { code?: string }).code === "23505")
            return failure("conflict", "That party is already listed on this matter.");
        throw error;
    }
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId: project.data.orgId,
        projectId,
        action: "matter_party.added",
        detail: { role: body.role },
    });
    return ok(toDto(data as MatterPartyRow));
}

export async function removeMatterParty(
    db: Db,
    projectId: string,
    partyId: string,
    caller: Caller,
): Promise<ServiceResult<null>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    if (!UUID_PATTERN.test(partyId)) return failure("not_found", "Party not found");
    const { data, error } = await db
        .from("matter_parties")
        .delete()
        .eq("id", partyId)
        .eq("project_id", projectId)
        .select("id");
    if (error) throw error;
    if (!(data as unknown[] | null)?.length) return failure("not_found", "Party not found");
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId: project.data.orgId,
        projectId,
        action: "matter_party.removed",
    });
    return ok(null);
}
