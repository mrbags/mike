import { beforeEach, describe, expect, it, vi } from "vitest";
import { tableDb } from "../../../__tests__/helpers/tableDb";

const ORG = "22222222-2222-4222-8222-222222222222";
const OTHER_ORG = "33333333-3333-4333-8333-333333333333";
const MATTER = "44444444-4444-4444-8444-444444444444";
const HIDDEN_MATTER = "55555555-5555-4555-8555-555555555555";
const OTHER_ORG_MATTER = "66666666-6666-4666-8666-666666666666";

const state = vi.hoisted(() => ({
    orgs: new Set<string>(),
    visibleProjects: new Set<string>(),
    reply: "",
    redact: false,
    calls: [] as Record<string, unknown>[],
    created: [] as Record<string, unknown>[],
}));

vi.mock("../../../lib/access", () => ({
    getOrgRole: vi.fn(async (_userId: string, orgId: string) =>
        state.orgs.has(orgId) ? "member" : null,
    ),
    checkProjectAccess: vi.fn(async (projectId: string) =>
        state.visibleProjects.has(projectId)
            ? { ok: true, projectRole: "owner", project: { id: projectId, org_id: ORG } }
            : { ok: false },
    ),
}));
vi.mock("../../../lib/personalOrgs", () => ({ isPersonalOrg: vi.fn(async () => false) }));
vi.mock("../../../lib/audit", () => ({ recordAudit: vi.fn(async () => {}) }));
vi.mock("../../projects/projects.service", () => ({
    createProject: vi.fn(async (_db: unknown, args: Record<string, unknown>) => {
        state.created.push(args);
        return { ok: true, project: { id: "77777777-7777-4777-8777-777777777777" } };
    }),
}));
vi.mock("../../../lib/providerCredentials/index", () => ({
    getUserApiKeys: vi.fn(async () => ({})),
    getEffectiveApiKeys: vi.fn(async () => ({})),
}));
vi.mock("../../../lib/modelSelection", () => ({
    resolveEffectiveChatModel: vi.fn(async () => ({
        ok: true,
        model: "test-model",
        source: "last_selected",
    })),
}));
vi.mock("../../../lib/llm", () => ({
    completeText: vi.fn(async (params: Record<string, unknown>) => {
        state.calls.push(params);
        return state.reply;
    }),
}));
vi.mock("../../user/user.service", () => ({
    loadClientDetailsRedaction: vi.fn(async () => state.redact),
    withClientDetailsRedaction: <T extends object>(keys: T, redact: boolean) =>
        redact ? { ...keys, redactClientDetails: true } : keys,
}));
vi.mock("../../../lib/brand", () => ({ brandName: () => "Cochrane" }));

import {
    acceptIntake,
    clearConflict,
    createIntake,
    getIntake,
    listIntakes,
    submitStory,
    summarizeIntake,
    updateIntakeParties,
} from "../intake.service";
import { parseSummaryReply } from "../intake.summary";

const caller = { userId: "user-1", userEmail: "staff@example.com" };

function setup() {
    return tableDb({
        projects: [
            { id: MATTER, name: "Acme v. Doe", org_id: ORG, user_id: "user-2" },
            { id: HIDDEN_MATTER, name: "Confidential matter", org_id: ORG, user_id: "user-3" },
            { id: OTHER_ORG_MATTER, name: "Other firm", org_id: OTHER_ORG, user_id: "user-4" },
        ],
        matter_parties: [
            { id: "p1", project_id: MATTER, name: "Acme Holdings, LLC", normalized_name: "acme", role: "client" },
            { id: "p2", project_id: HIDDEN_MATTER, name: "Jonathan Smith", normalized_name: "jonathan smith", role: "adverse" },
            { id: "p3", project_id: OTHER_ORG_MATTER, name: "Pat Lee", normalized_name: "lee pat", role: "client" },
        ],
        client_intakes: [],
        client_intake_parties: [],
        user_profiles: [{ user_id: "user-1", last_selected_chat_model: "test-model" }],
    });
}

beforeEach(() => {
    state.orgs = new Set([ORG]);
    state.visibleProjects = new Set([MATTER]);
    state.created = [];
    state.reply = "";
    state.redact = false;
    state.calls = [];
});

async function openIntake(db: ReturnType<typeof setup>["db"], parties: unknown[]) {
    const result = await createIntake(db, caller, {
        workspace: ORG,
        prospectName: "Pat Lee",
        matterType: "Landlord-tenant",
        parties,
    });
    if (!result.ok) throw new Error("create failed");
    return result.data;
}

describe("intake conflict checks", () => {
    it("checks the people involved against the firm's matters as soon as the intake opens", async () => {
        const { db } = setup();
        const intake = await openIntake(db, [
            { name: "ACME Inc.", role: "adverse" },
            { name: "Jonathon Smyth", role: "related" },
        ]);
        expect(intake.parties.map((p) => p.role)).toEqual(["prospect", "adverse", "related"]);
        expect(intake.conflictStatus).toBe("possible");
        const hits = intake.conflictHits.map((hit) => ({
            party: hit.partyName,
            matched: hit.matchedName,
            source: hit.source,
        }));
        expect(hits).toContainEqual({
            party: "ACME Inc.",
            matched: "Acme Holdings, LLC",
            source: { kind: "matter", role: "client", projectId: MATTER, projectName: "Acme v. Doe" },
        });
        // A matter the caller cannot open is reported without its name.
        expect(hits).toContainEqual({
            party: "Jonathon Smyth",
            matched: "Jonathan Smith",
            source: { kind: "matter", role: "adverse", projectId: HIDDEN_MATTER, projectName: null },
        });
        // Another firm's matters are never searched.
        expect(hits.some((hit) => hit.matched === "Pat Lee")).toBe(false);
    });

    it("finds earlier prospective clients in the same workspace", async () => {
        const { db } = setup();
        await openIntake(db, []);
        const second = await createIntake(db, caller, {
            workspace: ORG,
            prospectName: "Landlord Co",
            parties: [{ name: "Patrick Lee", role: "adverse" }, { name: "Pat Lee", role: "adverse" }],
        });
        expect(second.ok && second.data.conflictStatus).toBe("possible");
        expect(
            second.ok && second.data.conflictHits.some((hit) => hit.source.kind === "intake"),
        ).toBe(true);
    });

    it("is clear when nobody matches", async () => {
        const { db } = setup();
        const intake = await openIntake(db, [{ name: "Riverside Apartments", role: "adverse" }]);
        expect(intake.conflictStatus).toBe("clear");
        expect(intake.conflictHits).toEqual([]);
    });

    it("hides intakes from people outside the workspace", async () => {
        const { db } = setup();
        const intake = await openIntake(db, []);
        state.orgs = new Set();
        expect((await getIntake(db, intake.id, caller)).ok).toBe(false);
        expect((await listIntakes(db, caller, ORG)).ok).toBe(false);
    });
});

describe("intake order", () => {
    it("refuses the client's story until a possible conflict is cleared", async () => {
        const { db } = setup();
        const intake = await openIntake(db, [{ name: "Acme", role: "adverse" }]);
        const blocked = await submitStory(db, intake.id, caller, { story: "They kept my deposit." });
        expect(blocked).toMatchObject({ ok: false, kind: "conflict" });
        expect((await acceptIntake(db, intake.id, caller, {})).ok).toBe(false);

        expect(await clearConflict(db, intake.id, caller, { note: "" })).toMatchObject({
            ok: false,
            kind: "validation",
        });
        const cleared = await clearConflict(db, intake.id, caller, {
            note: "Acme Holdings is a different company from this landlord.",
        });
        expect(cleared.ok && cleared.data.conflictStatus).toBe("cleared");
        expect((await submitStory(db, intake.id, caller, { story: "They kept my deposit." })).ok).toBe(true);
    });

    it("re-checks when the parties change", async () => {
        const { db } = setup();
        const intake = await openIntake(db, [{ name: "Riverside Apartments", role: "adverse" }]);
        const changed = await updateIntakeParties(db, intake.id, caller, {
            parties: [{ name: "Acme LLC", role: "adverse" }],
        });
        expect(changed.ok && changed.data.conflictStatus).toBe("possible");
    });
});

describe("story screening", () => {
    it("removes identifiers, flags emergencies and never lowers urgency", async () => {
        const { db } = setup();
        const intake = await openIntake(db, []);
        const first = await submitStory(db, intake.id, caller, {
            story: "The landlord changed the locks. My hearing is tomorrow. My SSN is 123-45-6789.",
        });
        expect(first.ok).toBe(true);
        if (!first.ok) return;
        expect(first.data.intake.story).not.toContain("123-45-6789");
        expect(first.data.intake.sensitiveDataRemoved).toEqual(["ssn"]);
        expect(first.data.intake.urgency).toBe("urgent");
        expect(first.data.screen.reasons).toEqual(expect.arrayContaining(["lockout", "court_soon"]));
        expect(first.data.screen.resources.map((r) => r.id)).toContain("call_firm");

        const calmer = await submitStory(db, intake.id, caller, {
            story: "Actually it is all fine now, nothing is urgent.",
        });
        expect(calmer.ok && calmer.data.intake.urgency).toBe("urgent");
        expect(calmer.ok && calmer.data.intake.urgencyReasons).toEqual(
            expect.arrayContaining(["lockout", "court_soon"]),
        );
    });
});

describe("AI summary", () => {
    it("replaces legal advice in the client message and lists unchecked names", async () => {
        const { db } = setup();
        const intake = await openIntake(db, [{ name: "Riverside Apartments", role: "adverse" }]);
        await submitStory(db, intake.id, caller, { story: "My hearing is tomorrow." });
        state.reply = JSON.stringify({
            matterType: "Landlord-tenant",
            summary: "Tenant says the landlord kept a deposit.",
            keyDates: [{ date: "tomorrow", event: "Hearing" }],
            otherPartiesMentioned: ["Riverside Apartments LLC", "Dana Property Management"],
            desiredOutcome: "Deposit back",
            missingInformation: ["Lease dates"],
            urgency: "routine",
            clientAcknowledgment: "You have a strong case and will likely win.",
        });
        const result = await summarizeIntake(db, intake.id, caller, {});
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.data.clientMessage).not.toMatch(/strong case|likely win/);
        expect(result.data.clientMessage).toContain("Cochrane");
        expect(result.data.summary?.uncheckedParties).toEqual(["Dana Property Management"]);
        // The model said routine; the hearing tomorrow keeps it urgent.
        expect(result.data.urgency).toBe("urgent");
    });

    it("honours the user's Redact client details setting", async () => {
        const { db } = setup();
        const intake = await openIntake(db, []);
        await submitStory(db, intake.id, caller, { story: "They kept my deposit." });
        state.reply = JSON.stringify({ summary: "Deposit dispute.", clientAcknowledgment: "Thank you." });
        state.redact = true;
        expect((await summarizeIntake(db, intake.id, caller, {})).ok).toBe(true);
        expect(state.calls[0]?.apiKeys).toMatchObject({ redactClientDetails: true });
    });

    it("refuses to summarize before there is a story", async () => {
        const { db } = setup();
        const intake = await openIntake(db, []);
        expect(await summarizeIntake(db, intake.id, caller, {})).toMatchObject({
            ok: false,
            kind: "conflict",
        });
    });

    it("reads JSON wrapped in prose and rejects replies without a summary", () => {
        expect(
            parseSummaryReply('Here you go:\n{"summary":"Facts.","urgency":"bogus"}')?.urgency,
        ).toBeNull();
        expect(parseSummaryReply("no json here")).toBeNull();
        expect(parseSummaryReply('{"matterType":"x"}')).toBeNull();
    });
});

describe("accepting an intake", () => {
    it("opens a matter in the same workspace and records its parties", async () => {
        const { db, tables } = setup();
        const intake = await openIntake(db, [{ name: "Riverside Apartments", role: "adverse" }]);
        const accepted = await acceptIntake(db, intake.id, caller, {});
        expect(accepted.ok && accepted.data.status).toBe("accepted");
        expect(state.created[0]).toMatchObject({
            name: "Pat Lee (Landlord-tenant)",
            org_id: ORG,
            practice: "Landlord-tenant",
        });
        const recorded = tables.matter_parties
            .filter((p) => p.project_id === "77777777-7777-4777-8777-777777777777")
            .map((p) => [p.name, p.role]);
        expect(recorded).toEqual([
            ["Pat Lee", "client"],
            ["Riverside Apartments", "adverse"],
        ]);
        expect((await acceptIntake(db, intake.id, caller, {})).ok).toBe(false);
    });
});
