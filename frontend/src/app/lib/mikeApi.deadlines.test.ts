import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    createDeadlineTrigger,
    deleteDeadlineTrigger,
    getMatterDeadlines,
    listDeadlineRuleSets,
    previewMatterDeadlines,
    removeMatterDeadlineFromCalendar,
    syncMatterDeadlines,
    updateDeadlineTrigger,
    updateMatterDeadline,
    type DeadlineTriggerPayload,
} from "./mikeApi";

const fetchMock = vi.fn();
const projectId = "p/1?x";
const base = "/api/projects/p%2F1%3Fx/deadlines";
const payload: DeadlineTriggerPayload = {
    ruleSetId: "us-nc-civil",
    triggerId: "complaint_served",
    triggerDate: "2026-03-02",
    serviceMethod: "mail",
    facts: {},
    label: null,
};

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("Deadline API requests", () => {
    it.each([
        {
            name: "rule sets",
            call: () => listDeadlineRuleSets(),
            response: { ruleSets: [{ id: "us-federal-civil" }] },
            result: [{ id: "us-federal-civil" }],
            url: "/api/deadline-rules",
            method: "GET",
            body: undefined,
        },
        {
            name: "matter deadlines",
            call: () => getMatterDeadlines(projectId),
            response: { triggers: [], deadlines: [] },
            result: { triggers: [], deadlines: [] },
            url: base,
            method: "GET",
            body: undefined,
        },
        {
            name: "preview",
            call: () => previewMatterDeadlines(projectId, payload),
            response: { deadlines: [{ ruleId: "answer" }] },
            result: [{ ruleId: "answer" }],
            url: `${base}/preview`,
            method: "POST",
            body: payload,
        },
        {
            name: "trigger creation",
            call: () => createDeadlineTrigger(projectId, payload),
            response: { triggerId: "t1" },
            result: { triggerId: "t1" },
            url: `${base}/triggers`,
            method: "POST",
            body: payload,
        },
        {
            name: "trigger update",
            call: () =>
                updateDeadlineTrigger(projectId, "t/1", {
                    triggerDate: "2026-03-03",
                }),
            response: { triggerId: "t/1" },
            result: { triggerId: "t/1" },
            url: `${base}/triggers/t%2F1`,
            method: "PATCH",
            body: { triggerDate: "2026-03-03" },
        },
        {
            name: "deadline update",
            call: () =>
                updateMatterDeadline(projectId, "d/1", { status: "verified" }),
            response: { ok: true },
            result: { ok: true },
            url: `${base}/d%2F1`,
            method: "PATCH",
            body: { status: "verified" },
        },
        {
            name: "sync of every verified deadline",
            call: () => syncMatterDeadlines(projectId),
            response: { results: [{ deadlineId: "d1", outcome: "created" }] },
            result: [{ deadlineId: "d1", outcome: "created" }],
            url: `${base}/sync`,
            method: "POST",
            body: {},
        },
        {
            name: "sync of chosen deadlines",
            call: () => syncMatterDeadlines(projectId, ["d1"]),
            response: { results: [] },
            result: [],
            url: `${base}/sync`,
            method: "POST",
            body: { deadlineIds: ["d1"] },
        },
    ])(
        "sends the $name request",
        async ({ call, response, result, url, method, body }) => {
            fetchMock.mockResolvedValue(json(response));
            await expect(call()).resolves.toEqual(result);
            const [actualUrl, init] = fetchMock.mock.calls[0] as [
                string,
                RequestInit,
            ];
            expect(actualUrl).toBe(url);
            expect(init.method ?? "GET").toBe(method);
            expect(init.body).toBe(
                body === undefined ? undefined : JSON.stringify(body),
            );
        },
    );

    it.each([
        {
            name: "trigger deletion",
            call: () => deleteDeadlineTrigger(projectId, "t/1"),
            url: `${base}/triggers/t%2F1`,
        },
        {
            name: "calendar removal",
            call: () => removeMatterDeadlineFromCalendar(projectId, "d/1"),
            url: `${base}/d%2F1/calendar`,
        },
    ])("sends the $name request as a DELETE", async ({ call, url }) => {
        fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
        await expect(call()).resolves.toBeUndefined();
        const [actualUrl, init] = fetchMock.mock.calls[0] as [
            string,
            RequestInit,
        ];
        expect(actualUrl).toBe(url);
        expect(init.method).toBe("DELETE");
    });
});
