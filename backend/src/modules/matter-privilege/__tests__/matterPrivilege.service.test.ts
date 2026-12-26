import { beforeEach, describe, expect, it, vi } from "vitest";
import { tableDb } from "../../../__tests__/helpers/tableDb";
import { recordAudit } from "../../../lib/audit";
import {
    getMatterPrivilege,
    getZeroRetentionProviders,
    setMatterPrivilege,
    setZeroRetentionProviders,
} from "../matterPrivilege.service";

vi.mock("../../../lib/audit", () => ({ recordAudit: vi.fn(async () => {}) }));

const ORG = "22222222-2222-4222-8222-222222222222";
const PROJECT = "11111111-1111-4111-8111-111111111111";
const owner = { userId: "owner-1", userEmail: "owner@firm.example" };
const member = { userId: "member-1", userEmail: "member@firm.example" };
const outsider = { userId: "outsider-1", userEmail: "o@else.example" };

function setup(orgId: string | null = ORG) {
    const tables = {
        projects: [
            {
                id: PROJECT,
                name: "Smith v. Jones",
                user_id: owner.userId,
                org_id: orgId,
                visibility: orgId ? "organization" : "private",
                privileged: false,
            },
        ],
        organizations: [
            { id: ORG, name: "Firm", is_personal: false, zero_retention_providers: ["bedrock"] },
        ],
        org_members: [
            { org_id: ORG, user_id: owner.userId, role: "owner" },
            { org_id: ORG, user_id: member.userId, role: "member" },
        ],
        user_profiles: [
            { user_id: owner.userId, zero_retention_providers: ["claude"] },
            { user_id: member.userId, zero_retention_providers: [] },
        ],
    } as Record<string, Record<string, unknown>[]>;
    return { ...tableDb(tables), tables };
}

beforeEach(() => vi.mocked(recordAudit).mockClear());

describe("marking a project privileged", () => {
    it("lets its owner, says which models remain, and audits it once", async () => {
        const { db, tables } = setup();
        const result = await setMatterPrivilege(db, PROJECT, owner, {
            privileged: true,
        });
        expect(result).toMatchObject({
            ok: true,
            data: { privileged: true, can_edit: true },
        });
        // The organization's approvals, not the owner's own.
        expect(result.ok && result.data.allowed_models?.approved).toEqual(["bedrock"]);
        expect(tables.projects[0].privileged).toBe(true);

        await setMatterPrivilege(db, PROJECT, owner, { privileged: true });
        expect(recordAudit).toHaveBeenCalledTimes(1);
        expect(recordAudit).toHaveBeenCalledWith(
            db,
            expect.objectContaining({
                action: "project.privileged.on",
                projectId: PROJECT,
                orgId: ORG,
            }),
        );
    });

    it("audits turning it off as its own action", async () => {
        const { db, tables } = setup();
        tables.projects[0].privileged = true;
        const result = await setMatterPrivilege(db, PROJECT, owner, {
            privileged: false,
        });
        expect(result).toMatchObject({
            ok: true,
            data: { privileged: false, allowed_models: null },
        });
        expect(recordAudit).toHaveBeenCalledWith(
            db,
            expect.objectContaining({ action: "project.privileged.off" }),
        );
    });

    it("uses the caller's own approvals in a personal project", async () => {
        const { db } = setup(null);
        const result = await setMatterPrivilege(db, PROJECT, owner, {
            privileged: true,
        });
        expect(result.ok && result.data.allowed_models?.approved).toEqual(["claude"]);
    });

    it("refuses a member, who can still see the answer", async () => {
        const { db, tables } = setup();
        expect(
            await setMatterPrivilege(db, PROJECT, member, { privileged: true }),
        ).toMatchObject({ ok: false, kind: "forbidden" });
        expect(tables.projects[0].privileged).toBe(false);
        expect(await getMatterPrivilege(db, PROJECT, member)).toMatchObject({
            ok: true,
            data: { privileged: false, can_edit: false },
        });
    });

    it("tells an outsider nothing", async () => {
        const { db } = setup();
        expect(await getMatterPrivilege(db, PROJECT, outsider)).toMatchObject({
            ok: false,
            kind: "not_found",
        });
        expect(
            await setMatterPrivilege(db, PROJECT, outsider, { privileged: true }),
        ).toMatchObject({ ok: false, kind: "not_found" });
    });

    it("refuses anything but true or false", async () => {
        const { db } = setup();
        expect(
            await setMatterPrivilege(db, PROJECT, owner, { privileged: "no" }),
        ).toMatchObject({ ok: false, kind: "validation" });
    });
});

describe("approving zero-retention providers", () => {
    it("is an organization admin's to do for the organization", async () => {
        const { db, tables } = setup();
        const result = await setZeroRetentionProviders(db, owner, ORG, {
            approved: ["openai", "claude", "openai"],
        });
        expect(result.ok).toBe(true);
        expect(tables.organizations[0].zero_retention_providers).toEqual([
            "claude",
            "openai",
        ]);
        expect(tables.user_profiles[0].zero_retention_providers).toEqual(["claude"]);
        expect(recordAudit).toHaveBeenCalledWith(
            db,
            expect.objectContaining({
                action: "zero_retention_providers.updated",
                orgId: ORG,
                detail: { approved: ["claude", "openai"] },
            }),
        );
    });

    it("refuses a member, and hides the organization from an outsider", async () => {
        const { db, tables } = setup();
        expect(
            await setZeroRetentionProviders(db, member, ORG, { approved: ["claude"] }),
        ).toMatchObject({ ok: false, kind: "forbidden" });
        expect(
            await setZeroRetentionProviders(db, outsider, ORG, { approved: ["claude"] }),
        ).toMatchObject({ ok: false, kind: "not_found" });
        expect(tables.organizations[0].zero_retention_providers).toEqual(["bedrock"]);
    });

    it("keeps a person's own list to themselves", async () => {
        const { db, tables } = setup();
        await setZeroRetentionProviders(db, member, "personal", {
            approved: ["mistral"],
        });
        expect(tables.user_profiles[1].zero_retention_providers).toEqual(["mistral"]);
        expect(tables.user_profiles[0].zero_retention_providers).toEqual(["claude"]);
        const own = await getZeroRetentionProviders(db, owner, "personal");
        expect(
            own.ok && own.data.providers.filter((p) => p.approved).map((p) => p.id),
        ).toEqual(["claude"]);
    });

    it("refuses a provider it does not know", async () => {
        const { db } = setup();
        for (const approved of [["nobody"], "claude", [1]])
            expect(
                await setZeroRetentionProviders(db, owner, "personal", { approved }),
            ).toMatchObject({ ok: false, kind: "validation" });
    });
});
