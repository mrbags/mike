// HTTP layer for exhibit binders, mounted at `/projects/:projectId/binders`:
// `/check` reports what is wrong with the chosen files, and a POST builds the
// binder and saves it to the project.
import { Router, type Request, type Response } from "express";
import type { ParamsFlatDictionary } from "express-serve-static-core";
import { setOperation } from "../../lib/observability/sentry";
import { sendServiceFailure } from "../../lib/serviceResult";
import { createServerSupabase } from "../../lib/supabase";
import { requireAuth } from "../../middleware/auth";
import { asyncRoute, routerErrorHandler } from "../../middleware/asyncRoute";
import { checkBinder, createBinder } from "./binders.service";

export const projectBindersRouter = Router({ mergeParams: true });

projectBindersRouter.use(requireAuth);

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

projectBindersRouter.post(
    "/check",
    asyncRoute(async (req, res) => {
        setOperation("binders.check");
        const result = await checkBinder(
            createServerSupabase(), req.params.projectId, caller(res), body(req),
        );
        if (!result.ok) return void sendServiceFailure(res, result);
        res.json(result.data);
    }),
);

projectBindersRouter.post(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("binders.create");
        const result = await createBinder(
            createServerSupabase(), req.params.projectId, caller(res), body(req),
        );
        if (!result.ok) return void sendServiceFailure(res, result);
        res.status(201).json(result.data);
    }),
);

projectBindersRouter.use(routerErrorHandler("[binders]"));
