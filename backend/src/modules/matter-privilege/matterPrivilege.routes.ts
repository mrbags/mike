// HTTP layer for privileged matters. Mounted twice:
// `/projects/:projectId/privilege` reads and changes whether a project is
// privileged, and `/zero-retention-providers` which AI providers a workspace
// has approved for such projects.

import { Router, type Request, type Response } from "express";
import { setOperation } from "../../lib/observability/sentry";
import { sendServiceFailure, type ServiceResult } from "../../lib/serviceResult";
import { createServerSupabase } from "../../lib/supabase";
import { requireAuth } from "../../middleware/auth";
import { asyncRoute, routerErrorHandler } from "../../middleware/asyncRoute";
import {
    getMatterPrivilege,
    getZeroRetentionProviders,
    setMatterPrivilege,
    setZeroRetentionProviders,
    type Caller,
} from "./matterPrivilege.service";

export const projectPrivilegeRouter = Router({ mergeParams: true });
export const zeroRetentionProvidersRouter = Router();

for (const router of [projectPrivilegeRouter, zeroRetentionProvidersRouter]) {
    router.use(requireAuth);
    router.use((_req, res, next) => {
        res.setHeader("Cache-Control", "private, no-store");
        next();
    });
}

function caller(res: Response): Caller {
    return {
        userId: res.locals.userId as string,
        userEmail: res.locals.userEmail as string | undefined,
    };
}

function body(req: Pick<Request, "body">): Record<string, unknown> {
    return req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
}

function send<T>(res: Response, result: ServiceResult<T>) {
    if (!result.ok) return void sendServiceFailure(res, result);
    res.json(result.data);
}

function projectIdOf(req: Pick<Request, "params">): string {
    return (req.params as { projectId: string }).projectId;
}

projectPrivilegeRouter.get(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("project_privilege.read");
        send(
            res,
            await getMatterPrivilege(
                createServerSupabase(),
                projectIdOf(req),
                caller(res),
            ),
        );
    }),
);

projectPrivilegeRouter.put(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("project_privilege.update");
        send(
            res,
            await setMatterPrivilege(
                createServerSupabase(),
                projectIdOf(req),
                caller(res),
                body(req),
            ),
        );
    }),
);

zeroRetentionProvidersRouter.get(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("zero_retention_providers.read");
        send(
            res,
            await getZeroRetentionProviders(
                createServerSupabase(),
                caller(res),
                req.query.workspace,
            ),
        );
    }),
);

zeroRetentionProvidersRouter.put(
    "/",
    asyncRoute(async (req, res) => {
        setOperation("zero_retention_providers.update");
        send(
            res,
            await setZeroRetentionProviders(
                createServerSupabase(),
                caller(res),
                req.query.workspace,
                body(req),
            ),
        );
    }),
);

projectPrivilegeRouter.use(routerErrorHandler("[project-privilege]"));
zeroRetentionProvidersRouter.use(
    routerErrorHandler("[zero-retention-providers]"),
);
