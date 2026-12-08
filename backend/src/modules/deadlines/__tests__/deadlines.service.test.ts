import { beforeEach, describe, expect, it, vi } from "vitest";
import { tableDb } from "../../../__tests__/helpers/tableDb";

const access = vi.hoisted(() => ({
    role: "owner" as "owner" | "editor" | "viewer" | null,
}));
vi.mock("../../../lib/access", () => ({
    checkProjectAccess: vi.fn(async (projectId: string) =>
        access.role
            ? {
                  ok: true,
                  isCreator: true,
                  orgRole: null,
                  projectRole: access.role,
                  project: { id: projectId, org_id: null },
              }
            : { ok: false },
    ),
}));
vi.mock("../../../lib/audit", () => ({ recordAudit: vi.fn(async () => {}) }));

const google = vi.hoisted(() => ({
    grant: { enabled: true, write_enabled: true } as Record<string, unknown> | null,
    calls: [] as { path: string; method: string; body?: unknown }[],
    nextId: 0,
}));
vi.mock("../../../lib/integrations/googleWorkspaceAuth", async (importActual) => {
    const actual =
        await importActual<typeof import("../../../lib/integrations/googleWorkspaceAuth")>();
    return {
        ...actual,
        googleWorkspaceEnv: () => ({ clientId: "id", clientSecret: "secret" }),
        isWorkspaceProviderAvailable: () => true,
        loadWorkspaceGrant: vi.fn(async () => google.grant),
        workspaceAccessToken: vi.fn(async () => "token"),
    };
});
vi.mock("../../../lib/integrations/googleWorkspaceApi", async (importActual) => {
    const actual =
        await importActual<typeof import("../../../lib/integrations/googleWorkspaceApi")>();
    return {
        ...actual,
        googleJson: vi.fn(
            async (
                _provider: string,
                _token: string,
                path: string,
                _params: Record<string, string>,
                init: RequestInit = {},
            ) => {
                const method = init.method ?? "GET";
                google.calls.push({
                    path,
                    method,
                    body: init.body ? JSON.parse(String(init.body)) : undefined,
                });
                if (method === "GET") return { items: [] };
                if (method === "POST") return { id: `evt-${++google.nextId}` };
                return {};
            },
        ),
    };
});

import {
    createTrigger,
    getMatterDeadlines,
    syncDeadlines,
    unsyncDeadline,
    updateDeadline,
    updateTrigger,
} from "../deadlines.service";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const caller = { userId: "user-1", userEmail: "a@example.com" };

function setup() {
    const harness = tableDb(
        {
            projects: [{ id: PROJECT, name: "Smith v. Jones", org_id: null }],
            matter_deadline_triggers: [],
            matter_deadlines: [],
            matter_deadline_calendar_events: [],
        },
        {
            cascade: {
                matter_deadline_triggers: [["matter_deadlines", "trigger_row_id"]],
            },
        },
    );
    return harness;
}

async function addAnswerTrigger(db: ReturnType<typeof setup>["db"], date = "2027-06-28") {
    const created = await createTrigger(db, PROJECT, caller, {
        ruleSetId: "us-federal-civil",
        triggerId: "complaint_served",
        triggerDate: date,
        facts: { governmentParty: false },
    });
    if (!created.ok) throw new Error("create failed");
    return created.data.triggerId;
}

beforeEach(() => {
    access.role = "owner";
    google.grant = { enabled: true, write_enabled: true };
    google.calls = [];
    google.nextId = 0;
});

describe("triggers", () => {
    it("stores the computed deadlines as proposed", async () => {
        const { db, tables } = setup();
        await addAnswerTrigger(db);
        expect(tables.matter_deadlines).toHaveLength(1);
        expect(tables.matter_deadlines[0]).toMatchObject({
            rule_id: "frcp-12a1Ai-answer",
            computed_date: "2027-07-19",
            status: "proposed",
            project_id: PROJECT,
        });
    });

    it("rejects bad input without writing", async () => {
        const { db, tables } = setup();
        const result = await createTrigger(db, PROJECT, caller, {
            ruleSetId: "us-federal-civil",
            triggerId: "complaint_served",
            triggerDate: "28/06/2027",
        });
        expect(result).toMatchObject({ ok: false, kind: "validation" });
        expect(tables.matter_deadline_triggers).toHaveLength(0);
    });

    it("lets a viewer read but not write, and hides the matter from strangers", async () => {
        const { db } = setup();
        access.role = "viewer";
        expect(
            await createTrigger(db, PROJECT, caller, {
                ruleSetId: "us-federal-civil",
                triggerId: "complaint_served",
                triggerDate: "2027-06-28",
            }),
        ).toMatchObject({ ok: false, kind: "forbidden" });
        const read = await getMatterDeadlines(db, PROJECT, caller);
        expect(read).toMatchObject({ ok: true, data: { canEdit: false } });
        access.role = null;
        expect(await getMatterDeadlines(db, PROJECT, caller)).toMatchObject({
            ok: false,
            kind: "not_found",
        });
    });

    it("reopens a verified deadline whose date moves and takes its event down", async () => {
        const { db, tables } = setup();
        const triggerId = await addAnswerTrigger(db);
        const deadlineId = tables.matter_deadlines[0].id as string;
        await updateDeadline(db, PROJECT, deadlineId, caller, { status: "verified" });
        await syncDeadlines(db, PROJECT, caller, undefined);
        expect(tables.matter_deadline_calendar_events).toHaveLength(1);

        const result = await updateTrigger(db, PROJECT, triggerId, caller, {
            triggerDate: "2027-07-01",
        });
        expect(result).toEqual({ ok: true, data: { triggerId } });
        expect(tables.matter_deadlines[0]).toMatchObject({
            computed_date: "2027-07-22",
            status: "proposed",
            verified_at: null,
        });
        expect(tables.matter_deadline_calendar_events).toHaveLength(0);
        expect(google.calls.some((c) => c.method === "DELETE")).toBe(true);
    });

    it("keeps verification when a recompute does not move the date", async () => {
        const { db, tables } = setup();
        const triggerId = await addAnswerTrigger(db);
        const deadlineId = tables.matter_deadlines[0].id as string;
        await updateDeadline(db, PROJECT, deadlineId, caller, { status: "verified" });
        await updateTrigger(db, PROJECT, triggerId, caller, { label: "Served on CEO" });
        expect(tables.matter_deadlines[0].status).toBe("verified");
    });
});

describe("deadline review", () => {
    it("records who verified, and requires a reason for an override", async () => {
        const { db, tables } = setup();
        await addAnswerTrigger(db);
        const id = tables.matter_deadlines[0].id as string;
        await updateDeadline(db, PROJECT, id, caller, { status: "verified" });
        expect(tables.matter_deadlines[0]).toMatchObject({
            status: "verified",
            verified_by: "user-1",
        });
        expect(
            await updateDeadline(db, PROJECT, id, caller, { overrideDate: "2027-08-02" }),
        ).toMatchObject({ ok: false, kind: "validation" });
        await updateDeadline(db, PROJECT, id, caller, {
            overrideDate: "2027-08-02",
            overrideReason: "Stipulated extension, ECF 14",
        });
        // A new date needs a new verification.
        expect(tables.matter_deadlines[0]).toMatchObject({
            override_date: "2027-08-02",
            status: "proposed",
            verified_by: null,
        });
    });
});

describe("calendar sync", () => {
    it("adds verified deadlines only, then reports them unchanged", async () => {
        const { db, tables } = setup();
        await addAnswerTrigger(db);
        await createTrigger(db, PROJECT, caller, {
            ruleSetId: "us-federal-civil",
            triggerId: "judgment_entered",
            triggerDate: "2027-08-05",
        });
        const answer = tables.matter_deadlines.find(
            (d) => d.rule_id === "frcp-12a1Ai-answer",
        )!;
        await updateDeadline(db, PROJECT, answer.id as string, caller, {
            status: "verified",
        });

        const first = await syncDeadlines(db, PROJECT, caller, undefined);
        expect(first).toMatchObject({
            ok: true,
            data: [{ deadlineId: answer.id, outcome: "created" }],
        });
        const posted = google.calls.find((c) => c.method === "POST")!;
        expect(posted.body).toMatchObject({
            summary: "Smith v. Jones: Answer or Rule 12 motion due",
            start: { date: "2027-07-19" },
            end: { date: "2027-07-20" },
            extendedProperties: { private: { mikeDeadlineId: answer.id } },
        });

        const unverified = tables.matter_deadlines.find((d) => d.status === "proposed")!;
        const second = await syncDeadlines(db, PROJECT, caller, [
            answer.id,
            unverified.id,
        ]);
        expect(second.ok && second.data.map((r) => r.outcome).sort()).toEqual([
            "skipped",
            "unchanged",
        ]);

        const listed = await getMatterDeadlines(db, PROJECT, caller);
        expect(
            listed.ok && listed.data.deadlines.find((d) => d.id === answer.id)?.calendar,
        ).toEqual({ synced: true, syncedDate: "2027-07-19", stale: false });
    });

    it("explains how to connect when Google Calendar is not connected or read-only", async () => {
        const { db } = setup();
        google.grant = null;
        expect(await syncDeadlines(db, PROJECT, caller, undefined)).toMatchObject({
            ok: false,
            code: "calendar_not_connected",
        });
        google.grant = { enabled: true, write_enabled: false };
        expect(await syncDeadlines(db, PROJECT, caller, undefined)).toMatchObject({
            ok: false,
            code: "calendar_read_only",
        });
    });

    it("removes the caller's event on request", async () => {
        const { db, tables } = setup();
        await addAnswerTrigger(db);
        const id = tables.matter_deadlines[0].id as string;
        await updateDeadline(db, PROJECT, id, caller, { status: "verified" });
        await syncDeadlines(db, PROJECT, caller, undefined);
        expect(await unsyncDeadline(db, PROJECT, id, caller)).toEqual({
            ok: true,
            data: null,
        });
        expect(tables.matter_deadline_calendar_events).toHaveLength(0);
        expect(await unsyncDeadline(db, PROJECT, "missing", caller)).toMatchObject({
            ok: false,
            kind: "not_found",
        });
    });
});
