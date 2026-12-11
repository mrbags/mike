// Conflict checks. An intake's parties are compared with the parties of
// every matter in its workspace and with the parties of the workspace's
// other intakes (a prospective client is owed confidentiality too: NC RPC
// 1.18). Matching is in intake.matching.ts.
//
// The check reads the whole workspace, including matters the caller cannot
// open: a conflict check that only saw your own matters would miss the ones
// that matter. A hit on a matter the caller cannot open names the party but
// not the matter.

import type {
    IntakeConflictHit,
    IntakeConflictStatus,
    MatterPartyRole,
} from "@mike/contracts";
import { checkProjectAccess } from "../../lib/access";
import type { Db } from "../../lib/supabase";
import { matchName } from "./intake.matching";
import type { Caller, IntakeRow, PartyRow } from "./intake.shared";

const PAGE = 1000;
const IN_BATCH = 50;
/** Hits kept per intake, best first. More than this is a review, not a list. */
export const MAX_HITS = 100;

type MatterPartyRow = {
    project_id: string;
    name: string;
    normalized_name: string;
    role: MatterPartyRole;
};

type OtherIntakeRow = {
    id: string;
    status: IntakeRow["status"];
    created_at: string;
};

async function pageAll<T>(
    query: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await query(from, from + PAGE - 1);
        if (error) throw error;
        const page = (data ?? []) as T[];
        rows.push(...page);
        if (page.length < PAGE) return rows;
    }
}

async function selectIn<T>(
    db: Db,
    table: string,
    columns: string,
    column: string,
    ids: string[],
): Promise<T[]> {
    const rows: T[] = [];
    for (let i = 0; i < ids.length; i += IN_BATCH) {
        const batch = ids.slice(i, i + IN_BATCH);
        rows.push(
            ...(await pageAll<T>((from, to) =>
                db.from(table).select(columns).in(column, batch).order("id").range(from, to),
            )),
        );
    }
    return rows;
}

/** Every matter in the intake's workspace, with its name. */
async function workspaceProjects(db: Db, intake: IntakeRow) {
    return pageAll<{ id: string; name: string }>((from, to) => {
        const query = db.from("projects").select("id, name");
        const scoped = intake.org_id
            ? query.eq("org_id", intake.org_id)
            : query.is("org_id", null).eq("user_id", intake.personal_user_id as string);
        return scoped.order("id").range(from, to);
    });
}

async function workspaceIntakes(db: Db, intake: IntakeRow) {
    return pageAll<OtherIntakeRow>((from, to) => {
        const query = db.from("client_intakes").select("id, status, created_at");
        const scoped = intake.org_id
            ? query.eq("org_id", intake.org_id)
            : query.eq("personal_user_id", intake.personal_user_id as string);
        return scoped.neq("id", intake.id).order("id").range(from, to);
    });
}

export type ConflictResult = {
    status: Extract<IntakeConflictStatus, "clear" | "possible">;
    hits: IntakeConflictHit[];
};

export async function findConflicts(
    db: Db,
    intake: IntakeRow,
    parties: PartyRow[],
    caller: Caller,
): Promise<ConflictResult> {
    if (parties.length === 0) return { status: "clear", hits: [] };
    const [projects, intakes] = await Promise.all([
        workspaceProjects(db, intake),
        workspaceIntakes(db, intake),
    ]);
    const projectNames = new Map(projects.map((p) => [p.id, p.name]));
    const intakeById = new Map(intakes.map((i) => [i.id, i]));
    const [matterParties, intakeParties] = await Promise.all([
        selectIn<MatterPartyRow>(
            db,
            "matter_parties",
            "id, project_id, name, normalized_name, role",
            "project_id",
            [...projectNames.keys()],
        ),
        selectIn<PartyRow>(
            db,
            "client_intake_parties",
            "id, intake_id, name, normalized_name, role, created_at",
            "intake_id",
            [...intakeById.keys()],
        ),
    ]);

    const hits: IntakeConflictHit[] = [];
    for (const party of parties) {
        for (const other of matterParties) {
            const match = matchName(party.name, other.name, other.normalized_name);
            if (!match) continue;
            hits.push({
                partyName: party.name,
                partyRole: party.role,
                matchedName: other.name,
                matchKind: match.kind,
                score: Math.round(match.score * 100) / 100,
                source: {
                    kind: "matter",
                    role: other.role,
                    projectId: other.project_id,
                    projectName: projectNames.get(other.project_id) ?? null,
                },
            });
        }
        for (const other of intakeParties) {
            const match = matchName(party.name, other.name, other.normalized_name);
            const source = intakeById.get(other.intake_id);
            if (!match || !source) continue;
            hits.push({
                partyName: party.name,
                partyRole: party.role,
                matchedName: other.name,
                matchKind: match.kind,
                score: Math.round(match.score * 100) / 100,
                source: {
                    kind: "intake",
                    role: other.role,
                    intakeId: source.id,
                    intakeStatus: source.status,
                    createdAt: source.created_at,
                },
            });
        }
    }
    hits.sort((a, b) => b.score - a.score);
    const kept = hits.slice(0, MAX_HITS);

    // Name a matter only to someone who can open it.
    const projectIds = [
        ...new Set(
            kept.flatMap((hit) => (hit.source.kind === "matter" ? [hit.source.projectId] : [])),
        ),
    ];
    const visible = new Set<string>();
    await Promise.all(
        projectIds.map(async (projectId) => {
            const access = await checkProjectAccess(
                projectId,
                caller.userId,
                caller.userEmail,
                db,
            );
            if (access.ok) visible.add(projectId);
        }),
    );
    for (const hit of kept) {
        if (hit.source.kind === "matter" && !visible.has(hit.source.projectId))
            hit.source.projectName = null;
    }
    return { status: kept.length > 0 ? "possible" : "clear", hits: kept };
}
