import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "./mikeApi";

const fetchMock = vi.fn();
const id = "p/1?x";
const ID = "p%2F1%3Fx";

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const answered = { answered: true };
const binder = { title: "Trial Exhibits", exhibits: [] } as never;

type Case = [
    name: string,
    call: () => Promise<unknown>,
    method: string,
    url: string,
    body?: unknown,
    /** Set where the wrapper unwraps the answer, or returns nothing. */
    answer?: { response?: unknown; result: unknown },
];

/** Method, path (with the caller's ids escaped) and body of each request. */
const cases: Case[] = [
    // Privileged projects
    ["privilege read", () => api.getMatterPrivilege(id), "GET", `/projects/${ID}/privilege`],
    ["privilege change", () => api.setMatterPrivilege(id, true), "PUT", `/projects/${ID}/privilege`, { privileged: true }],
    ["approvals read", () => api.getZeroRetentionProviders("o/1"), "GET", "/zero-retention-providers?workspace=o%2F1"],
    ["approvals change", () => api.setZeroRetentionProviders("personal", ["claude"]), "PUT", "/zero-retention-providers?workspace=personal", { approved: ["claude"] }],
    // Exhibit binders
    ["binder check", () => api.checkExhibitBinder(id, binder), "POST", `/projects/${ID}/binders/check`, binder],
    ["binder creation", () => api.createExhibitBinder(id, binder), "POST", `/projects/${ID}/binders`, binder],
    // Client intake
    ["intake list", () => api.listIntakes("o/1"), "GET", "/intakes?workspace=o%2F1", undefined, { response: { intakes: [answered] }, result: [answered] }],
    ["personal intake list", () => api.listIntakes(undefined), "GET", "/intakes?workspace=personal", undefined, { response: { intakes: [] }, result: [] }],
    ["intake", () => api.getIntake(id), "GET", `/intakes/${ID}`],
    ["intake creation", () => api.createIntake({ workspace: "org", prospectName: "Ada", parties: [] }), "POST", "/intakes", { workspace: "org", prospectName: "Ada", parties: [] }],
    ["personal intake creation", () => api.createIntake({ workspace: undefined, prospectName: "Ada", parties: [] }), "POST", "/intakes", { workspace: "personal", prospectName: "Ada", parties: [] }],
    ["intake parties", () => api.updateIntakeParties(id, []), "PUT", `/intakes/${ID}/parties`, { parties: [] }],
    ["conflict check", () => api.rerunIntakeConflictCheck(id), "POST", `/intakes/${ID}/conflict-check`, {}],
    ["conflict clearance", () => api.clearIntakeConflict(id, "Same name only"), "POST", `/intakes/${ID}/conflict-clearance`, { note: "Same name only" }],
    ["text screen", () => api.screenIntakeText("hello"), "POST", "/intakes/screen", { text: "hello" }],
    ["story", () => api.submitIntakeStory(id, "It began"), "PUT", `/intakes/${ID}/story`, { story: "It began" }],
    ["summary", () => api.summarizeIntake(id), "POST", `/intakes/${ID}/summary`, {}],
    ["acceptance", () => api.acceptIntake(id), "POST", `/intakes/${ID}/accept`, {}],
    ["named acceptance", () => api.acceptIntake(id, { projectName: "Ada" }), "POST", `/intakes/${ID}/accept`, { projectName: "Ada" }],
    ["refusal", () => api.declineIntake(id, "Conflict"), "POST", `/intakes/${ID}/decline`, { reason: "Conflict" }],
    // Matter parties
    ["party list", () => api.listMatterParties(id), "GET", `/projects/${ID}/parties`],
    ["party addition", () => api.addMatterParty(id, { name: "Beta", role: "client" }), "POST", `/projects/${ID}/parties`, { name: "Beta", role: "client" }],
    ["party removal", () => api.removeMatterParty(id, "a/b"), "DELETE", `/projects/${ID}/parties/a%2Fb`],
    // Contract obligations
    ["obligations", () => api.getMatterObligations(id, "2027-01-15"), "GET", `/projects/${ID}/obligations?today=2027-01-15`],
    ["contract reading", () => api.readContractObligations(id, "d1"), "POST", `/projects/${ID}/obligations/registers`, { documentId: "d1" }],
    ["contract terms", () => api.updateContractRegister(id, "r/1", { title: "Supply" }), "PATCH", `/projects/${ID}/obligations/registers/r%2F1`, { title: "Supply" }],
    ["contract removal", () => api.deleteContractRegister(id, "r/1"), "DELETE", `/projects/${ID}/obligations/registers/r%2F1`, undefined, { result: undefined }],
    ["obligation change", () => api.updateContractObligation(id, "o/1", { status: "done" }), "PATCH", `/projects/${ID}/obligations/o%2F1`, { status: "done" }, { result: undefined }],
];

describe("matter API requests", () => {
    it.each(cases)("sends the %s", async (_name, call, method, url, body, answer) => {
        fetchMock.mockResolvedValueOnce(
            new Response(JSON.stringify(answer?.response ?? answered), {
                status: 200,
                headers: { "Content-Type": "application/json" },
            }),
        );
        await expect(call()).resolves.toEqual(answer ? answer.result : answered);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [sentUrl, init] = fetchMock.mock.calls[0];
        expect(sentUrl).toBe(`/api${url}`);
        expect(init?.method ?? "GET").toBe(method);
        expect(init?.body ? JSON.parse(init.body) : undefined).toEqual(body);
    });

    it("downloads the obligations calendar as a file", async () => {
        fetchMock.mockResolvedValueOnce(new Response("BEGIN:VCALENDAR", { status: 200 }));
        const blob = await api.getObligationsCalendar(id, "2027-01-15");
        expect(await blob.text()).toBe("BEGIN:VCALENDAR");
        expect(fetchMock.mock.calls[0][0]).toBe(
            `/api/projects/${ID}/obligations/calendar.ics?today=2027-01-15`,
        );
    });
});
