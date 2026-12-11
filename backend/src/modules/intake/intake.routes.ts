// HTTP layer for client intake. Mounted twice: `/intakes` for the intake
// queue and each intake, and `/projects/:projectId/parties` for a matter's
// parties, which conflict checks read.

import { Router, type Request, type Response } from "express";
import type { ParamsFlatDictionary } from "express-serve-static-core";
import { setOperation } from "../../lib/observability/sentry";
import { sendServiceFailure, type ServiceResult } from "../../lib/serviceResult";
import { createServerSupabase } from "../../lib/supabase";
import { requireAuth } from "../../middleware/auth";
import { asyncRoute, routerErrorHandler } from "../../middleware/asyncRoute";
import {
    acceptIntake,
    addMatterParty,
    clearConflict,
    createIntake,
    declineIntake,
    getIntake,
    listIntakes,
    listMatterParties,
    removeMatterParty,
    rerunConflictCheck,
    screenIntakeText,
    submitStory,
    summarizeIntake,
    updateIntakeParties,
} from "./intake.service";

export const intakeRouter = Router();
export const projectPartiesRouter = Router({ mergeParams: true });

for (const router of [intakeRouter, projectPartiesRouter]) {
    router.use(requireAuth);
    router.use((_req, res, next) => {
        res.setHeader("Cache-Control", "private, no-store");
        next();
    });
}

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

intakeRouter.get(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("intake.list");
        send(res, await listIntakes(createServerSupabase(), caller(res), req.query.workspace));
    }),
);

intakeRouter.post(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("intake.create");
        send(res, await createIntake(createServerSupabase(), caller(res), body(req)), 201);
    }),
);

intakeRouter.post(
    "/screen",
    asyncRoute(async (req, res) => {
        setOperation("intake.screen");
        send(res, screenIntakeText(body(req)));
    }),
);

intakeRouter.get(
    "/:intakeId",
    asyncRoute(async (req, res) => {
        setOperation("intake.get");
        send(res, await getIntake(createServerSupabase(), req.params.intakeId, caller(res)));
    }),
);

intakeRouter.put(
    "/:intakeId/parties",
    asyncRoute(async (req, res) => {
        setOperation("intake.parties_update");
        send(
            res,
            await updateIntakeParties(
                createServerSupabase(),
                req.params.intakeId,
                caller(res),
                body(req),
            ),
        );
    }),
);

intakeRouter.post(
    "/:intakeId/conflict-check",
    asyncRoute(async (req, res) => {
        setOperation("intake.conflict_check");
        send(
            res,
            await rerunConflictCheck(createServerSupabase(), req.params.intakeId, caller(res)),
        );
    }),
);

intakeRouter.post(
    "/:intakeId/conflict-clearance",
    asyncRoute(async (req, res) => {
        setOperation("intake.conflict_clear");
        send(
            res,
            await clearConflict(createServerSupabase(), req.params.intakeId, caller(res), body(req)),
        );
    }),
);

intakeRouter.put(
    "/:intakeId/story",
    asyncRoute(async (req, res) => {
        setOperation("intake.story_submit");
        send(
            res,
            await submitStory(createServerSupabase(), req.params.intakeId, caller(res), body(req)),
        );
    }),
);

intakeRouter.post(
    "/:intakeId/summary",
    asyncRoute(async (req, res) => {
        setOperation("intake.summarize");
        send(
            res,
            await summarizeIntake(
                createServerSupabase(),
                req.params.intakeId,
                caller(res),
                body(req),
            ),
        );
    }),
);

intakeRouter.post(
    "/:intakeId/accept",
    asyncRoute(async (req, res) => {
        setOperation("intake.accept");
        send(
            res,
            await acceptIntake(createServerSupabase(), req.params.intakeId, caller(res), body(req)),
        );
    }),
);

intakeRouter.post(
    "/:intakeId/decline",
    asyncRoute(async (req, res) => {
        setOperation("intake.decline");
        send(
            res,
            await declineIntake(createServerSupabase(), req.params.intakeId, caller(res), body(req)),
        );
    }),
);

projectPartiesRouter.get(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("matter_parties.list");
        send(
            res,
            await listMatterParties(createServerSupabase(), req.params.projectId, caller(res)),
        );
    }),
);

projectPartiesRouter.post(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("matter_parties.add");
        send(
            res,
            await addMatterParty(
                createServerSupabase(),
                req.params.projectId,
                caller(res),
                body(req),
            ),
            201,
        );
    }),
);

projectPartiesRouter.delete(
    "/:partyId",
    asyncRoute(async (req, res) => {
        setOperation("matter_parties.remove");
        send(
            res,
            await removeMatterParty(
                createServerSupabase(),
                req.params.projectId,
                req.params.partyId,
                caller(res),
            ),
        );
    }),
);

intakeRouter.use(routerErrorHandler("[intake]"));
projectPartiesRouter.use(routerErrorHandler("[intake]"));
