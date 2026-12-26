// Business logic for privileged matters: who may mark a project privileged,
// and who records which AI providers hold a zero-retention agreement. The
// rule itself, and its enforcement on every model call, live in
// lib/llm/matterPrivilege.ts.

import { checkProjectAccess, getOrgRole, isOrgAdmin } from "../../lib/access";
import { recordAudit } from "../../lib/audit";
import {
    approvableProviders,
    isMatterPrivilegeNotMigrated,
    loadMatterModelPolicy,
    loadZeroRetentionApprovals,
    ollamaServerIsLocal,
} from "../../lib/llm/matterPrivilege";
import { loadModelRegistry } from "../../lib/llm/registry";
import { can } from "../../lib/permissions";
import {
    failure,
    internalFailure,
    ok,
    type ServiceFailure,
    type ServiceResult,
} from "../../lib/serviceResult";
import type { Db } from "../../lib/supabase";
import {
    PERSONAL_WORKSPACE,
    resolveWorkspaceFilter,
} from "../../lib/workspace";

export type Caller = { userId: string; userEmail?: string };

export type MatterPrivilege = {
    privileged: boolean;
    can_edit: boolean;
    /**
     * What a model picker may offer in the project, or null when it is not
     * privileged: approval keys (a provider, or a declared model's own id)
     * and whether Ollama models run on the deployment's own machines.
     */
    allowed_models: { approved: string[]; ollama_local: boolean } | null;
};

const NOT_MIGRATED = failure(
    "unavailable",
    "Privileged projects are not available until the database is updated.",
);

function writeFailure(error: unknown): ServiceFailure {
    return isMatterPrivilegeNotMigrated(error)
        ? NOT_MIGRATED
        : internalFailure(error);
}

async function describe(
    db: Db,
    projectId: string,
    caller: Caller,
    canEdit: boolean,
): Promise<ServiceResult<MatterPrivilege>> {
    try {
        const policy = await loadMatterModelPolicy(
            db,
            { projectIds: [projectId] },
            caller.userId,
        );
        return ok({
            privileged: policy !== null,
            can_edit: canEdit,
            allowed_models: policy && {
                approved: [
                    ...policy.approved,
                    ...loadModelRegistry()
                        .models.filter((model) => model.location === "local")
                        .map((model) => model.id),
                ],
                ollama_local: ollamaServerIsLocal(),
            },
        });
    } catch (error) {
        return internalFailure(error);
    }
}

/** Anyone who can see the project may know what it allows. */
export async function getMatterPrivilege(
    db: Db,
    projectId: string,
    caller: Caller,
): Promise<ServiceResult<MatterPrivilege>> {
    const access = await checkProjectAccess(
        projectId,
        caller.userId,
        caller.userEmail,
        db,
    );
    if (!access.ok) return failure("not_found", "Project not found");
    return describe(
        db,
        projectId,
        caller,
        can(access.projectRole, "access.manage"),
    );
}

/** Project owners only, like the project's other access settings. */
export async function setMatterPrivilege(
    db: Db,
    projectId: string,
    caller: Caller,
    body: Record<string, unknown>,
): Promise<ServiceResult<MatterPrivilege>> {
    if (typeof body.privileged !== "boolean")
        return failure("validation", "privileged must be true or false");
    const access = await checkProjectAccess(
        projectId,
        caller.userId,
        caller.userEmail,
        db,
    );
    if (!access.ok) return failure("not_found", "Project not found");
    if (!can(access.projectRole, "access.manage"))
        return failure(
            "forbidden",
            "Only a project owner can change whether it is privileged.",
        );
    // Only a real change is written, so the audit trail names real changes.
    const { data, error } = await db
        .from("projects")
        .update({
            privileged: body.privileged,
            updated_at: new Date().toISOString(),
        })
        .eq("id", projectId)
        .eq("privileged", !body.privileged)
        .select("id, name");
    if (error) return writeFailure(error);
    const changed = (data ?? [])[0] as { name?: string | null } | undefined;
    if (changed) {
        await recordAudit(db, {
            userId: caller.userId,
            userEmail: caller.userEmail,
            orgId: access.project.org_id ?? null,
            action: body.privileged
                ? "project.privileged.on"
                : "project.privileged.off",
            title: changed.name ?? null,
            surface: "project",
            projectId,
        });
    }
    return describe(db, projectId, caller, true);
}

// ---------------------------------------------------------------------------
// Zero-retention approvals
// ---------------------------------------------------------------------------

export type ZeroRetentionProviders = {
    providers: { id: string; label: string; approved: boolean }[];
    can_edit: boolean;
};

type Workspace = {
    owner: { orgId: string } | { userId: string };
    canEdit: boolean;
};

async function resolveOwner(
    db: Db,
    caller: Caller,
    workspace: unknown,
): Promise<ServiceResult<Workspace>> {
    const scope = await resolveWorkspaceFilter(db, caller.userId, workspace);
    if (!scope.ok)
        return scope.kind === "validation"
            ? failure("validation", "workspace is invalid")
            : failure("not_found", "Workspace not found", "workspace_not_found");
    if (!scope.workspace || scope.workspace === PERSONAL_WORKSPACE)
        return ok({ owner: { userId: caller.userId }, canEdit: true });
    const role = await getOrgRole(caller.userId, scope.workspace, db);
    if (!role) return failure("not_found", "Workspace not found");
    return ok({ owner: { orgId: scope.workspace }, canEdit: isOrgAdmin(role) });
}

function providersResponse(
    approved: readonly string[],
    canEdit: boolean,
): ZeroRetentionProviders {
    return {
        providers: approvableProviders().map((provider) => ({
            ...provider,
            approved: approved.includes(provider.id),
        })),
        can_edit: canEdit,
    };
}

export async function getZeroRetentionProviders(
    db: Db,
    caller: Caller,
    workspace: unknown,
): Promise<ServiceResult<ZeroRetentionProviders>> {
    const resolved = await resolveOwner(db, caller, workspace);
    if (!resolved.ok) return resolved;
    try {
        return ok(
            providersResponse(
                await loadZeroRetentionApprovals(db, resolved.data.owner),
                resolved.data.canEdit,
            ),
        );
    } catch (error) {
        return internalFailure(error);
    }
}

/**
 * Replace the approved list: a person's own in Personal, and in an
 * organization its owners' and admins' to set, as its provider keys are.
 */
export async function setZeroRetentionProviders(
    db: Db,
    caller: Caller,
    workspace: unknown,
    body: Record<string, unknown>,
): Promise<ServiceResult<ZeroRetentionProviders>> {
    const known = new Set(approvableProviders().map((provider) => provider.id));
    const requested = body.approved;
    if (
        !Array.isArray(requested) ||
        !requested.every(
            (id): id is string => typeof id === "string" && known.has(id),
        )
    )
        return failure("validation", "approved must list known providers");
    const resolved = await resolveOwner(db, caller, workspace);
    if (!resolved.ok) return resolved;
    const { owner, canEdit } = resolved.data;
    if (!canEdit)
        return failure(
            "forbidden",
            "Only an organization owner or admin can approve providers.",
        );
    const approved = [...new Set(requested)].sort();
    const change = {
        zero_retention_providers: approved,
        updated_at: new Date().toISOString(),
    };
    const { data, error } =
        "orgId" in owner
            ? await db
                  .from("organizations")
                  .update(change)
                  .eq("id", owner.orgId)
                  .select("id")
            : await db
                  .from("user_profiles")
                  .update(change)
                  .eq("user_id", owner.userId)
                  .select("user_id");
    if (error) return writeFailure(error);
    if (!data?.length) return failure("not_found", "Workspace not found");
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId: "orgId" in owner ? owner.orgId : null,
        action: "zero_retention_providers.updated",
        surface: "orgId" in owner ? "organization" : "settings",
        detail: { approved },
    });
    return ok(providersResponse(approved, true));
}
