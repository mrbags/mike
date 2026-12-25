import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from "react";
import { getModelProvider } from "@mike/client";
import { useConfiguredModels } from "@/app/hooks/useConfiguredModels";
import {
    getMatterPrivilege,
    setMatterPrivilege,
    type AllowedMatterModels,
    type MatterPrivilege,
} from "@/app/lib/mikeApi";

/**
 * Whether each open project is privileged. Shared by every reader on the
 * page, so turning the switch narrows the model pickers at once; each mount
 * reads it again, so a change made elsewhere is not missed for long.
 */
const cache = new Map<string, MatterPrivilege>();
const inflight = new Map<string, Promise<void>>();
/** Counts saves, so a read that started before one cannot replace its answer. */
const saves = new Map<string, number>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function publish(projectId: string, value: MatterPrivilege) {
    cache.set(projectId, value);
    listeners.forEach((listener) => listener());
}

function load(projectId: string): Promise<void> {
    const running = inflight.get(projectId);
    if (running) return running;
    const startedAt = saves.get(projectId) ?? 0;
    const request = (async () => {
        const value = await getMatterPrivilege(projectId);
        if ((saves.get(projectId) ?? 0) === startedAt) publish(projectId, value);
    })().finally(() => inflight.delete(projectId));
    inflight.set(projectId, request);
    return request;
}

export function useMatterPrivilege(projectId: string | null | undefined): {
    /** `null` until it is known. */
    privilege: MatterPrivilege | null;
    loadError: boolean;
    /** Rejects with the server's error, for the caller to show. */
    save: (privileged: boolean) => Promise<void>;
} {
    const read = () => (projectId ? (cache.get(projectId) ?? null) : null);
    const privilege = useSyncExternalStore(subscribe, read, read);
    const [failedId, setFailedId] = useState<string | null>(null);

    useEffect(() => {
        if (!projectId) return;
        let active = true;
        load(projectId).then(
            () => active && setFailedId(null),
            () => active && setFailedId(projectId),
        );
        return () => {
            active = false;
        };
    }, [projectId]);

    const save = useCallback(
        async (privileged: boolean) => {
            if (!projectId) return;
            const value = await setMatterPrivilege(projectId, privileged);
            saves.set(projectId, (saves.get(projectId) ?? 0) + 1);
            publish(projectId, value);
        },
        [projectId],
    );

    return {
        privilege,
        loadError: !privilege && !!projectId && failedId === projectId,
        save,
    };
}

const OLLAMA_CLOUD_TAG = /(?:^|[:-])cloud$/i;

/** The picker's copy of the server's rule, which has the last word. */
export function matterAllowsModel(
    allowed: AllowedMatterModels | null | undefined,
    modelId: string,
    configuredModelIds: readonly string[] = [],
): boolean {
    if (!allowed) return true;
    if (configuredModelIds.includes(modelId))
        return allowed.approved.includes(modelId);
    const provider = getModelProvider(modelId);
    if (!provider) return false;
    if (
        provider === "ollama" &&
        allowed.ollama_local &&
        !OLLAMA_CLOUD_TAG.test(modelId)
    )
        return true;
    return allowed.approved.includes(provider);
}

/**
 * Which models a project may use. Everything passes outside a project, in
 * one that is not privileged, and while that is unknown: the server refuses
 * a model a privileged project may not use.
 */
export function useMatterModelFilter(
    projectId: string | null | undefined,
): (modelId: string) => boolean {
    const { privilege } = useMatterPrivilege(projectId);
    const configuredModels = useConfiguredModels();
    const allowed = privilege?.allowed_models ?? null;
    return useMemo(() => {
        const configuredIds = configuredModels.map((model) => model.id);
        return (modelId: string) =>
            matterAllowsModel(allowed, modelId, configuredIds);
    }, [allowed, configuredModels]);
}
