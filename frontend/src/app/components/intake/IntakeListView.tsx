"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ClipboardList, Siren } from "lucide-react";
import { TextButtonUI } from "@mike/ui";
import { EmptyState } from "@/app/components/ui/empty-state";
import { LIQUID_GLASS_HOVER_CLASS } from "@/app/components/ui/liquid-surface";
import { PageHeader } from "@/app/components/shared/PageHeader";
import { OpenPage } from "@/app/components/shared/PageSheet";
import { PAGE_HEADER_TITLE_CLASS } from "@/app/components/shared/pageHeaderStyles";
import { SkeletonLine } from "@/app/components/shared/TablePrimitive";
import { useWorkspaceParam } from "@/app/contexts/WorkspaceContext";
import {
    createIntake,
    listIntakes,
    type ClientIntakeListItem,
} from "@/app/lib/mikeApi";
import {
    CONFLICT_STATUS_LABEL,
    INTAKE_STATUS_LABEL,
    URGENCY_LABEL,
    URGENCY_TEXT_CLASS,
} from "@/app/lib/intake";
import { isAbortError, notifyError, reportFault } from "@/app/lib/userFacingError";
import { cn } from "@/app/lib/utils";
import { NewIntakeModal, type NewIntakeValues } from "./NewIntakeModal";

type LoadState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; intakes: ClientIntakeListItem[] };

const URGENCY_ORDER = { emergency: 0, urgent: 1, routine: 2 } as const;

export function IntakeListView() {
    const workspace = useWorkspaceParam();
    const router = useRouter();
    const [state, setState] = useState<LoadState>({ status: "loading" });
    const [reload, setReload] = useState(0);
    const [search, setSearch] = useState("");
    const [newOpen, setNewOpen] = useState(false);
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        listIntakes(workspace, controller.signal)
            .then((intakes) => setState({ status: "ready", intakes }))
            .catch((error: unknown) => {
                if (isAbortError(error)) return;
                setState({
                    status: "error",
                    message: reportFault(error, {
                        action: "load client intakes",
                        operation: "intake.list",
                    }).message,
                });
            });
        return () => controller.abort();
    }, [workspace, reload]);

    // Open intakes first, the most urgent at the top.
    const intakes = useMemo(() => {
        if (state.status !== "ready") return [];
        const needle = search.trim().toLowerCase();
        return state.intakes
            .filter(
                (intake) =>
                    !needle ||
                    intake.prospectName.toLowerCase().includes(needle) ||
                    (intake.matterType ?? "").toLowerCase().includes(needle),
            )
            .sort((a, b) => {
                const open = Number(b.status === "open") - Number(a.status === "open");
                if (open !== 0) return open;
                const urgency = URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency];
                if (urgency !== 0) return urgency;
                return b.createdAt.localeCompare(a.createdAt);
            });
    }, [state, search]);

    async function create(values: NewIntakeValues) {
        setCreating(true);
        try {
            const intake = await createIntake({
                workspace,
                prospectName: values.prospectName,
                prospectEmail: values.prospectEmail || undefined,
                prospectPhone: values.prospectPhone || undefined,
                matterType: values.matterType || undefined,
                parties: values.parties,
            });
            setNewOpen(false);
            router.push(`/intake/${intake.id}`);
        } catch (error) {
            notifyError(error, { action: "start the intake", operation: "intake.create" });
        } finally {
            setCreating(false);
        }
    }

    return (
        <OpenPage>
            <PageHeader
                loading={state.status === "loading"}
                actions={[
                    {
                        type: "search",
                        value: search,
                        onChange: setSearch,
                        placeholder: "Search intakes…",
                    },
                    {
                        type: "new",
                        onClick: () => setNewOpen(true),
                        loading: creating,
                        title: "New intake",
                    },
                ]}
            >
                <h1 className={`${PAGE_HEADER_TITLE_CLASS} text-gray-900`}>Client intake</h1>
            </PageHeader>
            <div className="mx-3 mb-3 flex min-h-0 flex-1 flex-col overflow-auto">
                {state.status === "loading" ? (
                    <IntakeListSkeleton />
                ) : state.status === "error" ? (
                    <div className="py-24">
                        <EmptyState
                            tone="error"
                            title="Intakes didn't load"
                            description={state.message}
                            action={
                                <TextButtonUI
                                    onClick={() => {
                                        setState({ status: "loading" });
                                        setReload((n) => n + 1);
                                    }}
                                >
                                    Try again
                                </TextButtonUI>
                            }
                        />
                    </div>
                ) : intakes.length === 0 ? (
                    <div className="mx-auto w-full max-w-sm py-24">
                        <EmptyState
                            icon={<ClipboardList className="text-gray-400" />}
                            title={search ? "No matching intakes" : "No intakes yet"}
                            description={
                                search
                                    ? "Try another name or matter type."
                                    : "Start an intake when a prospective client gets in touch. The conflict check runs first."
                            }
                            action={
                                search ? null : (
                                    <TextButtonUI onClick={() => setNewOpen(true)}>
                                        New intake
                                    </TextButtonUI>
                                )
                            }
                        />
                    </div>
                ) : (
                    <ul className="flex flex-col gap-1" aria-label="Client intakes">
                        {intakes.map((intake) => (
                            <li key={intake.id}>
                                <button
                                    type="button"
                                    onClick={() => router.push(`/intake/${intake.id}`)}
                                    className={cn(
                                        "flex w-full flex-wrap items-start justify-between gap-x-4 gap-y-1 rounded-xl px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40",
                                        LIQUID_GLASS_HOVER_CLASS,
                                    )}
                                >
                                    <span className="min-w-0 flex-1 basis-56">
                                        <span className="block text-sm font-medium text-gray-900 [overflow-wrap:anywhere]">
                                            {intake.prospectName}
                                        </span>
                                        <span className="block text-xs text-gray-500">
                                            {intake.matterType ?? "Matter type not given"} ·{" "}
                                            {new Date(intake.createdAt).toLocaleDateString()}
                                        </span>
                                    </span>
                                    <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                                        <span
                                            className={cn(
                                                "inline-flex items-center gap-1",
                                                URGENCY_TEXT_CLASS[intake.urgency],
                                            )}
                                        >
                                            {intake.urgency === "emergency" ? (
                                                <Siren className="h-3.5 w-3.5" aria-hidden="true" />
                                            ) : intake.urgency === "urgent" ? (
                                                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                                            ) : null}
                                            {URGENCY_LABEL[intake.urgency]}
                                        </span>
                                        <span
                                            className={
                                                intake.conflictStatus === "possible"
                                                    ? "text-red-700"
                                                    : "text-gray-600"
                                            }
                                        >
                                            {CONFLICT_STATUS_LABEL[intake.conflictStatus]}
                                        </span>
                                        <span className="text-gray-600">
                                            {INTAKE_STATUS_LABEL[intake.status]}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {newOpen ? (
                <NewIntakeModal
                    open
                    saving={creating}
                    onClose={() => setNewOpen(false)}
                    onCreate={(values) => void create(values)}
                />
            ) : null}
        </OpenPage>
    );
}

function IntakeListSkeleton() {
    return (
        <ul className="flex flex-col gap-1" aria-busy="true" aria-label="Loading intakes">
            {[0, 1, 2, 3].map((row) => (
                <li key={row} className="flex flex-wrap justify-between gap-4 px-3 py-2.5">
                    <div className="flex flex-col gap-1.5">
                        <SkeletonLine className="w-40" />
                        <SkeletonLine className="w-28" />
                    </div>
                    <div className="flex gap-4">
                        <SkeletonLine className="w-16" />
                        <SkeletonLine className="w-24" />
                        <SkeletonLine className="w-16" />
                    </div>
                </li>
            ))}
        </ul>
    );
}
