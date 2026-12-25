// HTTP layer for the contract obligations register, mounted at
// `/projects/:projectId/obligations`.

import { Router, type Request, type Response } from "express";
import type { ParamsFlatDictionary } from "express-serve-static-core";
import { setOperation } from "../../lib/observability/sentry";
import { sendServiceFailure, type ServiceResult } from "../../lib/serviceResult";
import { createServerSupabase } from "../../lib/supabase";
import { requireAuth } from "../../middleware/auth";
import { asyncRoute, routerErrorHandler } from "../../middleware/asyncRoute";
import {
    deleteRegister,
    exportObligationsCalendar,
    getMatterObligations,
    readContract,
    updateObligation,
    updateRegister,
} from "./obligations.service";

export const projectObligationsRouter = Router({ mergeParams: true });

projectObligationsRouter.use(requireAuth);
projectObligationsRouter.use((_req, res, next) => {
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

projectObligationsRouter.get(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("obligations.list");
        send(
            res,
            await getMatterObligations(
                createServerSupabase(),
                req.params.projectId,
                caller(res),
                req.query.today,
            ),
        );
    }),
);

projectObligationsRouter.get(
    "/calendar.ics",
    asyncRoute(async (req, res) => {
        setOperation("obligations.calendar_export");
        const result = await exportObligationsCalendar(
            createServerSupabase(),
            req.params.projectId,
            caller(res),
            req.query.today,
        );
        if (!result.ok) return void sendServiceFailure(res, result);
        res.setHeader("Content-Type", "text/calendar; charset=utf-8");
        res.setHeader("Content-Disposition", 'attachment; filename="contract-obligations.ics"');
        res.send(result.data);
    }),
);

projectObligationsRouter.post(
    "/registers",
    asyncRoute(async (req, res) => {
        setOperation("obligations.read_start");
        send(
            res,
            await readContract(
                createServerSupabase(),
                req.params.projectId,
                caller(res),
                body(req),
            ),
            202,
        );
    }),
);

projectObligationsRouter.patch(
    "/registers/:registerId",
    asyncRoute(async (req, res) => {
        setOperation("obligations.register_update");
        send(
            res,
            await updateRegister(
                createServerSupabase(),
                req.params.projectId,
                req.params.registerId,
                caller(res),
                body(req),
            ),
        );
    }),
);

projectObligationsRouter.delete(
    "/registers/:registerId",
    asyncRoute(async (req, res) => {
        setOperation("obligations.register_delete");
        send(
            res,
            await deleteRegister(
                createServerSupabase(),
                req.params.projectId,
                req.params.registerId,
                caller(res),
            ),
        );
    }),
);

projectObligationsRouter.patch(
    "/:obligationId",
    asyncRoute(async (req, res) => {
        setOperation("obligations.update");
        send(
            res,
            await updateObligation(
                createServerSupabase(),
                req.params.projectId,
                req.params.obligationId,
                caller(res),
                body(req),
            ),
        );
    }),
);

projectObligationsRouter.use(routerErrorHandler("[obligations]"));
