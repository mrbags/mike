import { beforeEach, describe, expect, it, vi } from "vitest";
import { tableDb } from "../../../__tests__/helpers/tableDb";

const access = vi.hoisted(() => ({ role: "owner" as "owner" | "viewer" | null }));
vi.mock("../../../lib/access", () => ({
    checkProjectAccess: vi.fn(async (projectId: string) =>
        access.role
            ? { ok: true, projectRole: access.role, project: { id: projectId, org_id: null } }
            : { ok: false },
    ),
}));
vi.mock("../../../lib/audit", () => ({ recordAudit: vi.fn(async () => {}) }));
vi.mock("../../../lib/providerCredentials/index", () => ({
    getEffectiveApiKeys: vi.fn(async () => ({})),
    getUserApiKeys: vi.fn(async () => ({})),
}));
vi.mock("../../../lib/modelSelection", () => ({
    resolveEffectiveChatModel: vi.fn(async () => ({ ok: true, model: "test-model" })),
}));
const redact = vi.hoisted(() => ({ on: false }));
vi.mock("../../user/user.service", () => ({
    loadClientDetailsRedaction: vi.fn(async () => redact.on),
    withClientDetailsRedaction: (keys: object, on: boolean) =>
        on ? { ...keys, redactClientDetails: true } : keys,
}));
const stored = vi.hoisted(() => ({
    value: null as { status: string; text: string | null; textless_page_count: number } | null,
}));
vi.mock("../../documents/documents.service", () => ({
    readStoredDocumentText: vi.fn(async () => stored.value),
}));
const queue = vi.hoisted(() => ({ jobs: [] as { kind: string; payload: Record<string, unknown> }[] }));
vi.mock("../../../lib/dbq/runner", () => ({ dbJobsEnabled: () => true }));
vi.mock("../../../lib/dbq/enqueue", () => ({
    enqueueDbJob: vi.fn(async (_db: unknown, job: (typeof queue.jobs)[number]) => {
        queue.jobs.push(job);
        return { id: "job", deduped: false };
    }),
}));
const completeText = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/llm", () => ({ completeText }));
vi.mock("../../../lib/observability/sentry", () => ({ reportError: vi.fn(), setOperation: vi.fn() }));

import { PrivilegedMatterError } from "../../../lib/llm/matterPrivilege";
import { resolveEffectiveChatModel } from "../../../lib/modelSelection";
import type { DbJob } from "../../../lib/dbq/types";
import {
    deleteRegister,
    exportObligationsCalendar,
    getMatterObligations,
    handleObligationsRead,
    markObligationsReadFailed,
    readContract,
    updateObligation,
    updateRegister,
} from "../obligations.service";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const DOCUMENT = "22222222-2222-4222-8222-222222222222";
const caller = { userId: "user-1", userEmail: "a@example.com" };
const TODAY = "2027-01-15";

const NOTICE = "written notice of non-renewal not less than ninety (90) days before expiry";
const TEXT = `[Page 1]
Supply Agreement between Acme and Beta, effective January 1, 2027.
8.3 This Agreement renews for 12 months unless either party gives ${NOTICE}.
9.1 On termination Beta shall return all data within 10 days.
9.2 Beta shall delete all copies within 30 days after returning the data.
5.1 Beta shall send a usage report by the 7th of each month.`;

const line = (o: unknown) => JSON.stringify(o);
const contractLine = line({
    type: "contract",
    title: "Supply Agreement",
    parties: ["Acme", "Beta"],
    effectiveDate: "2027-01-01",
    expiryDate: "2028-12-31",
    renewalMonths: 12,
});
function obligationLine(key: string, quote: string, trigger: unknown) {
    return line({ type: "obligation", key, obligor: "Beta", obligee: "Acme", category: "other", description: key, clauseRef: "1", quote, trigger });
}
const noticeLine = obligationLine("notice", NOTICE, { kind: "relative", anchor: "expiry", amount: 90, unit: "days", direction: "before" });
const returnLine = obligationLine("return-data", "On termination Beta shall return all data within 10 days", { kind: "relative", anchor: "event:termination", amount: 10, unit: "days", direction: "after" });
const deleteLine = obligationLine("delete-data", "delete all copies within 60 days", { kind: "relative", anchor: "return-data", amount: 30, unit: "days", direction: "after" });
const reportLine = obligationLine("report", "send a usage report by the 7th of each month", { kind: "recurring", frequency: "monthly", dayOfMonth: 7 });
const FULL = [contractLine, noticeLine, returnLine, deleteLine, reportLine, line({ type: "end" })].join("\n");

function setup() {
    return tableDb(
        {
            projects: [{ id: PROJECT, name: "Beta supply", org_id: null }],
            documents: [{ id: DOCUMENT, project_id: PROJECT, current_version_id: "v1", archived_at: null }],
            document_versions: [{ id: "v1", filename: "supply-agreement.docx" }],
            user_profiles: [],
            contract_registers: [],
            contract_obligations: [],
        },
        { cascade: { contract_registers: [["contract_obligations", "register_id"]] } },
    );
}
type Harness = ReturnType<typeof setup>;

/** tableDb applies no column defaults; the ones a new register relies on. */
function applyDefaults(h: Harness) {
    for (const row of h.tables.contract_registers) {
        row.events ??= {};
        row.parties ??= [];
        row.warnings ??= [];
        row.business_day_calendar ??= "federal";
        for (const key of ["effective_date", "expiry_date", "renewal_months", "term_quote", "governing_law", "business_day_quote", "notice_quote"])
            row[key] ??= null;
    }
    for (const row of h.tables.contract_obligations) {
        row.status ??= "proposed";
        for (const key of ["override_date", "override_reason", "verified_by", "verified_at"])
            row[key] ??= null;
    }
}
const job = () => ({ payload: queue.jobs.at(-1)!.payload }) as unknown as DbJob;

async function read(h: Harness) {
    const started = await readContract(h.db, PROJECT, caller, { documentId: DOCUMENT });
    if (!started.ok) throw new Error("not started");
    applyDefaults(h);
    await handleObligationsRead(h.db, job());
    applyDefaults(h);
    return started.data.registerId;
}
async function list(h: Harness) {
    const result = await getMatterObligations(h.db, PROJECT, caller, TODAY);
    if (!result.ok) throw new Error("list failed");
    return result.data.registers[0];
}
const row = (h: Harness, key: string) => h.tables.contract_obligations.find((o) => o.key === key)!;

beforeEach(() => {
    access.role = "owner";
    redact.on = false;
    queue.jobs = [];
    stored.value = { status: "ready", text: TEXT, textless_page_count: 0 };
    completeText.mockReset();
    completeText.mockResolvedValue(FULL);
});

describe("reading a contract", () => {
    it("records the register at once and fills it from the job", async () => {
        const h = setup();
        const started = await readContract(h.db, PROJECT, caller, { documentId: DOCUMENT });
        expect(started.ok).toBe(true);
        expect(h.tables.contract_registers[0]).toMatchObject({ state: "reading", title: "supply-agreement" });
        applyDefaults(h);
        await handleObligationsRead(h.db, job());
        applyDefaults(h);

        const register = await list(h);
        expect(register).toMatchObject({
            state: "ready",
            title: "Supply Agreement",
            expiryDate: "2028-12-31",
            nextExpiryDate: "2029-12-31",
            events: [{ name: "termination", label: "Termination", date: null }],
        });
        const by = Object.fromEntries(register.obligations.map((o) => [o.description, o]));
        expect(by.notice).toMatchObject({ dueDate: "2028-10-02", quoteFound: true, status: "proposed" });
        expect(by["return-data"]).toMatchObject({ dueDate: null, waitingFor: "Termination" });
        // The contract says 30 days, not 60: the quote is flagged.
        expect(by["delete-data"].quoteFound).toBe(false);
        expect(by.report).toMatchObject({ dueDate: "2027-02-07", frequency: "monthly" });
        expect(by.report.upcoming).toHaveLength(12);
    });

    it("continues a reply that was cut off", async () => {
        completeText
            .mockResolvedValueOnce(`${contractLine}\n${noticeLine}\n{"type":"oblig`)
            .mockResolvedValueOnce(`${reportLine}\n${line({ type: "end" })}`);
        const h = setup();
        await read(h);
        expect(completeText.mock.calls[1][0].user).toContain("- notice (clause 1)");
        const register = await list(h);
        expect(register.obligations).toHaveLength(2);
        expect(register.warnings).toEqual([]);
    });

    it("says when the list may be incomplete or pages could not be read", async () => {
        completeText.mockReset();
        completeText.mockResolvedValue(`${contractLine}\n${noticeLine}`);
        stored.value = { status: "ready", text: TEXT, textless_page_count: 2 };
        const h = setup();
        await read(h);
        const { warnings } = await list(h);
        expect(warnings.join(" ")).toContain("2 pages have no readable text");
        expect(warnings.join(" ")).toContain("may be missing");
    });

    it("fails with a reason and can be started again", async () => {
        const h = setup();
        completeText.mockRejectedValueOnce(new Error("provider secret detail"));
        await read(h);
        const failed = await list(h);
        expect(failed.state).toBe("failed");
        expect(failed.error).not.toContain("secret");
        await read(h);
        expect(h.tables.contract_registers).toHaveLength(1);
        expect((await list(h)).state).toBe("ready");
    });

    it("ignores a job whose reading was restarted or already finished", async () => {
        const h = setup();
        await read(h);
        const calls = completeText.mock.calls.length;
        await handleObligationsRead(h.db, job());
        await markObligationsReadFailed(h.db, job());
        expect(completeText.mock.calls.length).toBe(calls);
        expect((await list(h)).state).toBe("ready");
    });

    it("shows a reading nobody is working on as interrupted", async () => {
        const h = setup();
        await readContract(h.db, PROJECT, caller, { documentId: DOCUMENT });
        applyDefaults(h);
        h.tables.contract_registers[0].read_started_at = "2020-01-01T00:00:00Z";
        expect((await list(h)).state).toBe("failed");
    });

    it("honours Redact client details", async () => {
        redact.on = true;
        await read(setup());
        expect(completeText.mock.calls[0][0].apiKeys).toMatchObject({ redactClientDetails: true });
    });

    it("refuses another project's document, a second reading and a viewer", async () => {
        const h = setup();
        h.tables.documents.push({ id: "other", project_id: "elsewhere", current_version_id: "v1", archived_at: null });
        expect(await readContract(h.db, PROJECT, caller, { documentId: "other" })).toMatchObject({ kind: "not_found" });
        await read(h);
        expect(await readContract(h.db, PROJECT, caller, { documentId: DOCUMENT })).toMatchObject({ kind: "conflict" });
        access.role = "viewer";
        expect(await readContract(h.db, PROJECT, caller, { documentId: DOCUMENT })).toMatchObject({ kind: "forbidden" });
        access.role = null;
        expect(await getMatterObligations(h.db, PROJECT, caller)).toMatchObject({ kind: "not_found" });
    });
});

describe("changing the terms", () => {
    it("moves dependent dates and sends only those back for review", async () => {
        const h = setup();
        const id = await read(h);
        for (const key of ["notice", "report"])
            await updateObligation(h.db, PROJECT, row(h, key).id as string, caller, { status: "verified" });
        const result = await updateRegister(h.db, PROJECT, id, caller, { expiryDate: "2029-12-31" });
        expect(result).toMatchObject({ ok: true, data: { reopened: 1 } });
        expect(row(h, "notice")).toMatchObject({ status: "proposed", verified_at: null });
        expect(row(h, "report").status).toBe("verified");
    });

    it("dates everything that waits for an event", async () => {
        const h = setup();
        const id = await read(h);
        await updateRegister(h.db, PROJECT, id, caller, { events: { termination: "2027-03-01" } });
        const by = Object.fromEntries((await list(h)).obligations.map((o) => [o.description, o]));
        expect(by["return-data"].dueDate).toBe("2027-03-11");
        expect(by["delete-data"].dueDate).toBe("2027-04-10");
    });

    it("refuses bad dates and an expiry before the start", async () => {
        const h = setup();
        const id = await read(h);
        expect(await updateRegister(h.db, PROJECT, id, caller, { expiryDate: "2026-01-01" })).toMatchObject({ kind: "validation" });
        expect(await updateRegister(h.db, PROJECT, id, caller, { events: { "Bad name": "2027-01-01" } })).toMatchObject({ kind: "validation" });
        expect(await updateRegister(h.db, "other-project", id, caller, { title: "x" })).toMatchObject({ kind: "not_found" });
    });
});

describe("changing an obligation", () => {
    it("needs a reason for a new date, and reopens what runs from it", async () => {
        const h = setup();
        const id = await read(h);
        await updateRegister(h.db, PROJECT, id, caller, { events: { termination: "2027-03-01" } });
        await updateObligation(h.db, PROJECT, row(h, "delete-data").id as string, caller, { status: "verified" });
        const target = row(h, "return-data").id as string;
        expect(await updateObligation(h.db, PROJECT, target, caller, { overrideDate: "2027-03-20" })).toMatchObject({ kind: "validation" });
        await updateObligation(h.db, PROJECT, target, caller, { overrideDate: "2027-03-20", overrideReason: "Agreed by email" });
        expect(row(h, "return-data")).toMatchObject({ override_date: "2027-03-20", status: "proposed" });
        expect(row(h, "delete-data").status).toBe("proposed");
        expect((await list(h)).obligations.find((o) => o.description === "delete-data")!.dueDate).toBe("2027-04-19");
    });

    it("does not let a repeating obligation be done or moved", async () => {
        const h = setup();
        await read(h);
        const id = row(h, "report").id as string;
        expect(await updateObligation(h.db, PROJECT, id, caller, { status: "done" })).toMatchObject({ kind: "validation" });
        expect(await updateObligation(h.db, PROJECT, id, caller, { overrideDate: "2027-03-20", overrideReason: "x" })).toMatchObject({ kind: "validation" });
    });
});

describe("the calendar file", () => {
    it("holds verified obligations only, with reminders and folded lines", async () => {
        const h = setup();
        await read(h);
        expect(await exportObligationsCalendar(h.db, PROJECT, caller, TODAY)).toMatchObject({ kind: "conflict" });
        await updateObligation(h.db, PROJECT, row(h, "notice").id as string, caller, { status: "verified" });
        const result = await exportObligationsCalendar(h.db, PROJECT, caller, TODAY);
        if (!result.ok) throw new Error("no calendar");
        expect(result.data.match(/BEGIN:VEVENT/g)).toHaveLength(1);
        expect(result.data).toContain("DTSTART;VALUE=DATE:20281002\r\nDTEND;VALUE=DATE:20281003");
        expect(result.data).toContain("TRIGGER:-P14D");
        for (const l of result.data.split("\r\n")) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75);
        await updateObligation(h.db, PROJECT, row(h, "report").id as string, caller, { status: "verified" });
        const all = await exportObligationsCalendar(h.db, PROJECT, caller, TODAY);
        // 7 February 2027 to 7 December 2028.
        expect(all.ok && all.data.match(/BEGIN:VEVENT/g)).toHaveLength(24);
    });
});

it("deletes a register with its obligations", async () => {
    const h = setup();
    const id = await read(h);
    expect(await deleteRegister(h.db, PROJECT, id, caller)).toEqual({ ok: true, data: null });
    expect(h.tables.contract_obligations).toEqual([]);
});

describe("in a privileged project", () => {
    it("picks the model by the project's rule and names the matter in the call", async () => {
        const h = setup();
        h.tables.projects[0].privileged = true;
        h.tables.user_profiles.push({
            user_id: caller.userId,
            zero_retention_providers: ["claude"],
        });
        completeText.mockResolvedValue(FULL);
        await read(h);
        expect(vi.mocked(resolveEffectiveChatModel).mock.lastCall?.[0].matterPolicy).toEqual({
            approved: new Set(["claude"]),
        });
        expect(completeText.mock.calls[0][0].usage.matter).toEqual({
            projectIds: [PROJECT],
            documentIds: [DOCUMENT],
        });
    });

    it("says why a reading was refused when it was marked after the request", async () => {
        const h = setup();
        completeText.mockRejectedValue(new PrivilegedMatterError("refused"));
        await read(h);
        expect(h.tables.contract_registers[0]).toMatchObject({
            state: "failed",
            error: expect.stringContaining("marked privileged"),
        });
    });
});
