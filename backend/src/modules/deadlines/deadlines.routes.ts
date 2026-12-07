// HTTP layer for court-rule deadline calendaring. Mounted twice:
// `/deadline-rules` lists the rule sets, and
// `/projects/:projectId/deadlines` reads and changes a matter's triggering
// events and deadlines and syncs verified ones to Google Calendar.

import { Router, type Request, type Response } from "express";
import type { ParamsFlatDictionary } from "express-serve-static-core";
import { setOperation } from "../../lib/observability/sentry";
import { sendServiceFailure, type ServiceResult } from "../../lib/serviceResult";
import { createServerSupabase } from "../../lib/supabase";
import { requireAuth } from "../../middleware/auth";
import { asyncRoute, routerErrorHandler } from "../../middleware/asyncRoute";
import {
    createTrigger,
    deleteTrigger,
    getMatterDeadlines,
    listRuleSets,
    previewDeadlines,
    syncDeadlines,
    unsyncDeadline,
    updateDeadline,
    updateTrigger,
} from "./deadlines.service";

export const deadlineRulesRouter = Router();
export const projectDeadlinesRouter = Router({ mergeParams: true });

deadlineRulesRouter.use(requireAuth);
projectDeadlinesRouter.use(requireAuth);
projectDeadlinesRouter.use((_req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    next();
});

function caller(res: Response) {
    return {
        userId: res.locals.userId as string,
        userEmail: res.locals.userEmail as string | undefined,
    };
}

function body(req: Request<ParamsFlatDictionary>): Record<string, unknown> {
    return req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
}

function send<T>(res: Response, result: ServiceResult<T>, status = 200) {
    if (!result.ok) return sendServiceFailure(res, result);
    if (result.data === null) return res.status(204).end();
    return res.status(status).json(result.data);
}

deadlineRulesRouter.get(
    "/",
    asyncRoute(async (_req, res) => {
        setOperation("deadlines.rules");
        res.json({ ruleSets: listRuleSets() });
    }),
);

projectDeadlinesRouter.get(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("deadlines.list");
        send(
            res,
            await getMatterDeadlines(createServerSupabase(), req.params.projectId, caller(res)),
        );
    }),
);

projectDeadlinesRouter.post(
    "/preview",
    asyncRoute(async (req, res) => {
        setOperation("deadlines.preview");
        const result = await previewDeadlines(
            createServerSupabase(),
            req.params.projectId,
            caller(res),
            body(req),
        );
        send(res, result.ok ? { ok: true, data: { deadlines: result.data } } : result);
    }),
);

projectDeadlinesRouter.post(
    "/triggers",
    asyncRoute(async (req, res) => {
        setOperation("deadlines.trigger_create");
        send(
            res,
            await createTrigger(
                createServerSupabase(),
                req.params.projectId,
                caller(res),
                body(req),
            ),
            201,
        );
    }),
);

projectDeadlinesRouter.patch(
    "/triggers/:triggerId",
    asyncRoute(async (req, res) => {
        setOperation("deadlines.trigger_update");
        send(
            res,
            await updateTrigger(
                createServerSupabase(),
                req.params.projectId,
                req.params.triggerId,
                caller(res),
                body(req),
            ),
        );
    }),
);

projectDeadlinesRouter.delete(
    "/triggers/:triggerId",
    asyncRoute(async (req, res) => {
        setOperation("deadlines.trigger_delete");
        send(
            res,
            await deleteTrigger(
                createServerSupabase(),
                req.params.projectId,
                req.params.triggerId,
                caller(res),
            ),
        );
    }),
);

projectDeadlinesRouter.post(
    "/sync",
    asyncRoute(async (req, res) => {
        setOperation("deadlines.calendar_sync");
        const result = await syncDeadlines(
            createServerSupabase(),
            req.params.projectId,
            caller(res),
            body(req).deadlineIds,
        );
        send(res, result.ok ? { ok: true, data: { results: result.data } } : result);
    }),
);

projectDeadlinesRouter.patch(
    "/:deadlineId",
    asyncRoute(async (req, res) => {
        setOperation("deadlines.deadline_update");
        send(
            res,
            await updateDeadline(
                createServerSupabase(),
                req.params.projectId,
                req.params.deadlineId,
                caller(res),
                body(req),
            ),
        );
    }),
);

projectDeadlinesRouter.delete(
    "/:deadlineId/calendar",
    asyncRoute(async (req, res) => {
        setOperation("deadlines.calendar_unsync");
        send(
            res,
            await unsyncDeadline(
                createServerSupabase(),
                req.params.projectId,
                req.params.deadlineId,
                caller(res),
            ),
        );
    }),
);

deadlineRulesRouter.use(routerErrorHandler("[deadlines]"));
projectDeadlinesRouter.use(routerErrorHandler("[deadlines]"));
