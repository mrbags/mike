"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, CalendarSync, Plus } from "lucide-react";
import { TabPillButtonUI, TextButtonUI, textButtonUIClassName } from "@mike/ui";
import { EmptyState } from "@/app/components/ui/empty-state";
import {
    LIQUID_GLASS_HOVER_CLASS,
    TABLE_SURFACE_CLASS,
} from "@/app/components/ui/liquid-surface";
import { SkeletonLine } from "@/app/components/shared/TablePrimitive";
import { ConfirmPopup } from "@/app/components/popups/ConfirmPopup";
import { ProjectSectionToolbar } from "@/app/components/projects/ProjectWorkspace";
import {
    createDeadlineTrigger,
    deleteDeadlineTrigger,
    getMatterDeadlines,
    listDeadlineRuleSets,
    removeMatterDeadlineFromCalendar,
    syncMatterDeadlines,
    updateDeadlineTrigger,
    updateMatterDeadline,
    type DeadlineRuleSetSummary,
    type DeadlineStatus,
    type DeadlineTriggerPayload,
    type MatterDeadline,
    type MatterDeadlineTrigger,
    type MatterDeadlinesResponse,
} from "@/app/lib/mikeApi";
import {
    DEADLINE_STATUS_LABEL,
    calendarStateLabel,
    daysUntil,
    deadlineMatchesSearch,
    formatDeadlineDate,
    localToday,
    relativeDueLabel,
    sortDeadlines,
    summarizeSync,
} from "@/app/lib/deadlines";
import {
    isAbortError,
    notifyError,
    notifySuccess,
    reportFault,
} from "@/app/lib/userFacingError";
import { cn } from "@/app/lib/utils";
import { DeadlineEventModal } from "./DeadlineEventModal";
import {
    DeadlineDetailsModal,
    type DeadlineAction,
} from "./DeadlineDetailsModal";

interface Props {
    projectId: string;
    search: string;
}

type LoadState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | {
          status: "ready";
          ruleSets: DeadlineRuleSetSummary[];
          data: MatterDeadlinesResponse;
      };

export function MatterDeadlinesView({ projectId, search }: Props) {
    const [state, setState] = useState<LoadState>({ status: "loading" });
    const [reloadToken, setReloadToken] = useState(0);
    const [eventModal, setEventModal] = useState<
        { mode: "add" } | { mode: "edit"; trigger: MatterDeadlineTrigger } | null
    >(null);
    const [savingEvent, setSavingEvent] = useState(false);
    const [deleteTarget, setDeleteTarget] =
        useState<MatterDeadlineTrigger | null>(null);
    const [deletingEvent, setDeletingEvent] = useState(false);
    const [openDeadlineId, setOpenDeadlineId] = useState<string | null>(null);
    const [deadlineBusy, setDeadlineBusy] = useState<DeadlineAction | null>(
        null,
    );
    const [syncing, setSyncing] = useState(false);
    const today = localToday();

    useEffect(() => {
        const controller = new AbortController();
        Promise.all([
            listDeadlineRuleSets(controller.signal),
            getMatterDeadlines(projectId, controller.signal),
        ])
            .then(([ruleSets, data]) =>
                setState({ status: "ready", ruleSets, data }),
            )
            .catch((error: unknown) => {
                if (isAbortError(error)) return;
                setState({
                    status: "error",
                    message: reportFault(error, {
                        action: "load this matter's deadlines",
                        operation: "deadlines.list",
                    }).message,
                });
            });
        return () => controller.abort();
    }, [projectId, reloadToken]);

    /** Re-read after a change; a failure leaves the current list showing. */
    const refresh = useCallback(async () => {
        try {
            const data = await getMatterDeadlines(projectId);
            setState((current) =>
                current.status === "ready" ? { ...current, data } : current,
            );
        } catch (error) {
            notifyError(error, {
                action: "refresh the deadlines",
                operation: "deadlines.list",
                onRetry: () => setReloadToken((token) => token + 1),
            });
        }
    }, [projectId]);

    const ready = state.status === "ready" ? state : null;
    const ruleSets = useMemo(() => ready?.ruleSets ?? [], [ready]);
    const triggers = useMemo(() => ready?.data.triggers ?? [], [ready]);
    const canEdit = ready?.data.canEdit ?? false;
    const calendar = ready?.data.calendar ?? null;

    const eventLabelFor = useCallback(
        (trigger: MatterDeadlineTrigger | undefined) => {
            if (!trigger) return "";
            const definition = ruleSets
                .find((set) => set.id === trigger.ruleSetId)
                ?.triggers.find((candidate) => candidate.id === trigger.triggerId);
            const name = trigger.label ?? definition?.label ?? "Event";
            return `${name}, ${formatDeadlineDate(trigger.triggerDate)}`;
        },
        [ruleSets],
    );
    const triggerById = useMemo(
        () => new Map(triggers.map((trigger) => [trigger.id, trigger])),
        [triggers],
    );

    const deadlines = useMemo(() => {
        const all = sortDeadlines(ready?.data.deadlines ?? []);
        return all.filter((deadline) =>
            deadlineMatchesSearch(
                deadline,
                search,
                eventLabelFor(triggerById.get(deadline.triggerRowId)),
            ),
        );
    }, [ready, search, eventLabelFor, triggerById]);

    const openDeadline =
        ready?.data.deadlines.find((deadline) => deadline.id === openDeadlineId) ??
        null;
    const openTrigger = openDeadline
        ? triggerById.get(openDeadline.triggerRowId)
        : undefined;
    const verifiedCount = (ready?.data.deadlines ?? []).filter(
        (deadline) => deadline.status === "verified",
    ).length;
    const canSync =
        !!calendar?.available && calendar.connected && calendar.writeEnabled;
    const lastRuleSetId = triggers.at(-1)?.ruleSetId ?? null;

    async function saveEvent(payload: DeadlineTriggerPayload) {
        if (!eventModal) return;
        setSavingEvent(true);
        try {
            if (eventModal.mode === "edit") {
                await updateDeadlineTrigger(projectId, eventModal.trigger.id, {
                    triggerDate: payload.triggerDate,
                    serviceMethod: payload.serviceMethod ?? null,
                    facts: payload.facts,
                    label: payload.label ?? null,
                });
            } else {
                await createDeadlineTrigger(projectId, payload);
            }
            setEventModal(null);
            await refresh();
        } catch (error) {
            notifyError(error, {
                action:
                    eventModal.mode === "edit"
                        ? "update the event"
                        : "add the event",
                operation:
                    eventModal.mode === "edit"
                        ? "deadlines.trigger_update"
                        : "deadlines.trigger_create",
            });
        } finally {
            setSavingEvent(false);
        }
    }

    async function confirmDeleteEvent() {
        if (!deleteTarget) return;
        setDeletingEvent(true);
        try {
            await deleteDeadlineTrigger(projectId, deleteTarget.id);
            setDeleteTarget(null);
            await refresh();
        } catch (error) {
            notifyError(error, {
                action: "delete the event",
                operation: "deadlines.trigger_delete",
            });
        } finally {
            setDeletingEvent(false);
        }
    }

    async function runDeadlineAction(
        action: DeadlineAction,
        deadline: MatterDeadline,
        request: () => Promise<void>,
    ) {
        setDeadlineBusy(action);
        try {
            await request();
            await refresh();
        } catch (error) {
            notifyError(error, {
                action:
                    action === "unsync"
                        ? "remove the deadline from your calendar"
                        : "update the deadline",
                operation:
                    action === "unsync"
                        ? "deadlines.calendar_unsync"
                        : "deadlines.deadline_update",
                onRetry: () =>
                    void runDeadlineAction(action, deadline, request),
            });
        } finally {
            setDeadlineBusy(null);
        }
    }

    function setStatus(
        deadline: MatterDeadline,
        status: DeadlineStatus,
        action: DeadlineAction,
    ) {
        void runDeadlineAction(action, deadline, () =>
            updateMatterDeadline(projectId, deadline.id, { status }),
        );
    }

    async function syncAll() {
        setSyncing(true);
        try {
            const results = await syncMatterDeadlines(projectId);
            const summary = summarizeSync(results);
            notifySuccess(summary.title, summary.message);
            await refresh();
        } catch (error) {
            notifyError(error, {
                action: "sync deadlines to Google Calendar",
                operation: "deadlines.calendar_sync",
                onRetry: () => void syncAll(),
            });
        } finally {
            setSyncing(false);
        }
    }

    const toolbarActions = ready ? (
        <>
            {calendar?.available && canSync ? (
                <TabPillButtonUI
                    onClick={() => void syncAll()}
                    disabled={syncing || verifiedCount === 0}
                    title={
                        verifiedCount === 0
                            ? "Verify a deadline first. Only verified deadlines go on your calendar."
                            : "Add verified deadlines to your Google Calendar"
                    }
                >
                    <CalendarSync className="h-3.5 w-3.5" aria-hidden="true" />
                    {syncing ? "Syncing..." : "Sync to Google Calendar"}
                </TabPillButtonUI>
            ) : null}
            {canEdit ? (
                <TabPillButtonUI onClick={() => setEventModal({ mode: "add" })}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add event
                </TabPillButtonUI>
            ) : null}
        </>
    ) : null;

    return (
        <>
            <ProjectSectionToolbar actions={toolbarActions} />
            <div className="mx-3 mb-3 flex min-h-0 flex-1 flex-col gap-4 overflow-auto">
                {state.status === "loading" ? (
                    <DeadlinesSkeleton />
                ) : state.status === "error" ? (
                    <div className="py-24">
                        <EmptyState
                            tone="error"
                            title="Deadlines didn't load"
                            description={state.message}
                            action={
                                <TextButtonUI
                                    onClick={() => {
                                        setState({ status: "loading" });
                                        setReloadToken((token) => token + 1);
                                    }}
                                >
                                    Try again
                                </TextButtonUI>
                            }
                        />
                    </div>
                ) : (
                    <>
                        <CalendarNotice calendar={calendar} />

                        {triggers.length === 0 ? (
                            <div className="mx-auto w-full max-w-sm py-24">
                                <EmptyState
                                    icon={<CalendarClock className="text-gray-400" />}
                                    title="No deadlines yet"
                                    description="Add the event that starts the clock, such as service of the complaint, and Mike works out the deadlines it sets under the court's rules."
                                    action={
                                        canEdit ? (
                                            <TextButtonUI
                                                onClick={() =>
                                                    setEventModal({ mode: "add" })
                                                }
                                            >
                                                <Plus
                                                    className="h-3.5 w-3.5"
                                                    aria-hidden="true"
                                                />
                                                Add event
                                            </TextButtonUI>
                                        ) : undefined
                                    }
                                />
                            </div>
                        ) : (
                            <>
                                <section aria-labelledby="deadlines-heading">
                                    <h2
                                        id="deadlines-heading"
                                        className="mb-2 text-xs font-medium text-gray-700"
                                    >
                                        Deadlines
                                    </h2>
                                    {deadlines.length === 0 ? (
                                        <p className="py-6 text-xs text-gray-500">
                                            No deadlines match your search.
                                        </p>
                                    ) : (
                                        <ul
                                            className={cn(
                                                "flex flex-col rounded-2xl",
                                                TABLE_SURFACE_CLASS,
                                            )}
                                        >
                                            {deadlines.map((deadline) => (
                                                <DeadlineRow
                                                    key={deadline.id}
                                                    deadline={deadline}
                                                    today={today}
                                                    eventLabel={eventLabelFor(
                                                        triggerById.get(
                                                            deadline.triggerRowId,
                                                        ),
                                                    )}
                                                    onOpen={() =>
                                                        setOpenDeadlineId(
                                                            deadline.id,
                                                        )
                                                    }
                                                />
                                            ))}
                                        </ul>
                                    )}
                                </section>

                                <section aria-labelledby="deadline-events-heading">
                                    <h2
                                        id="deadline-events-heading"
                                        className="mb-2 text-xs font-medium text-gray-700"
                                    >
                                        Events
                                    </h2>
                                    <ul className="flex flex-col gap-1">
                                        {triggers.map((trigger) => (
                                            <li
                                                key={trigger.id}
                                                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2 text-xs"
                                            >
                                                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                                    <span className="text-gray-800">
                                                        {eventLabelFor(trigger)}
                                                    </span>
                                                    <span className="block text-gray-500">
                                                        {ruleSets.find(
                                                            (set) =>
                                                                set.id ===
                                                                trigger.ruleSetId,
                                                        )?.name ??
                                                            trigger.ruleSetId}
                                                    </span>
                                                </span>
                                                {canEdit ? (
                                                    <span className="flex items-center gap-3">
                                                        <TextButtonUI
                                                            onClick={() =>
                                                                setEventModal({
                                                                    mode: "edit",
                                                                    trigger,
                                                                })
                                                            }
                                                            aria-label={`Edit ${eventLabelFor(trigger)}`}
                                                        >
                                                            Edit
                                                        </TextButtonUI>
                                                        <TextButtonUI
                                                            onClick={() =>
                                                                setDeleteTarget(
                                                                    trigger,
                                                                )
                                                            }
                                                            aria-label={`Delete ${eventLabelFor(trigger)}`}
                                                        >
                                                            Delete
                                                        </TextButtonUI>
                                                    </span>
                                                ) : null}
                                            </li>
                                        ))}
                                    </ul>
                                </section>

                                <p className="text-xs text-gray-500">
                                    Computed dates are leads, not legal advice.
                                    Check each one against the rule, any local
                                    rules and the judge&apos;s orders, then mark
                                    it verified. Only verified deadlines go on
                                    your calendar.
                                </p>
                            </>
                        )}
                    </>
                )}
            </div>

            <DeadlineEventModal
                open={eventModal !== null}
                projectId={projectId}
                ruleSets={ruleSets}
                editing={eventModal?.mode === "edit" ? eventModal.trigger : null}
                defaultRuleSetId={lastRuleSetId}
                saving={savingEvent}
                onClose={() => {
                    if (!savingEvent) setEventModal(null);
                }}
                onSave={(payload) => void saveEvent(payload)}
            />

            <DeadlineDetailsModal
                deadline={openDeadline}
                eventLabel={eventLabelFor(openTrigger)}
                caveat={
                    ruleSets.find((set) => set.id === openTrigger?.ruleSetId)
                        ?.caveat ?? null
                }
                canEdit={canEdit}
                busy={deadlineBusy}
                onClose={() => setOpenDeadlineId(null)}
                onStatus={(status, action) => {
                    if (openDeadline) setStatus(openDeadline, status, action);
                }}
                onOverride={(date, reason) => {
                    if (!openDeadline) return;
                    void runDeadlineAction(
                        date ? "override" : "clearOverride",
                        openDeadline,
                        () =>
                            updateMatterDeadline(
                                projectId,
                                openDeadline.id,
                                date
                                    ? { overrideDate: date, overrideReason: reason }
                                    : { overrideDate: null },
                            ),
                    );
                }}
                onRemoveFromCalendar={() => {
                    if (!openDeadline) return;
                    void runDeadlineAction("unsync", openDeadline, () =>
                        removeMatterDeadlineFromCalendar(
                            projectId,
                            openDeadline.id,
                        ),
                    );
                }}
            />

            <ConfirmPopup
                open={deleteTarget !== null}
                title="Delete this event?"
                message="Its deadlines are deleted too, and removed from Google Calendar where they were synced."
                confirmLabel="Delete"
                confirmVariant="danger"
                confirmStatus={deletingEvent ? "loading" : "idle"}
                cancelLabel="Cancel"
                onCancel={() => {
                    if (!deletingEvent) setDeleteTarget(null);
                }}
                onConfirm={() => void confirmDeleteEvent()}
            />
        </>
    );
}

function DeadlineRow({
    deadline,
    today,
    eventLabel,
    onOpen,
}: {
    deadline: MatterDeadline;
    today: string;
    eventLabel: string;
    onOpen: () => void;
}) {
    const days = daysUntil(deadline.dueDate, today);
    const open = deadline.status !== "dismissed";
    const overdue = open && days !== null && days < 0;
    const soon = open && days !== null && days >= 0 && days <= 7;
    const calendarLabel = calendarStateLabel(deadline);

    return (
        <li>
            <button
                type="button"
                onClick={onOpen}
                className={cn(
                    "flex w-full flex-wrap items-start gap-x-4 gap-y-1 rounded-2xl px-3 py-2.5 text-left text-xs transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-offset-2",
                    LIQUID_GLASS_HOVER_CLASS,
                    !open && "text-gray-400",
                )}
            >
                <span className="w-36 shrink-0">
                    <span
                        className={cn(
                            "block text-sm",
                            open ? "text-gray-900" : "text-gray-400 line-through",
                        )}
                    >
                        {formatDeadlineDate(deadline.dueDate)}
                    </span>
                    <span
                        className={cn(
                            "block",
                            overdue
                                ? "text-red-600"
                                : soon
                                  ? "text-amber-700"
                                  : "text-gray-500",
                        )}
                    >
                        {relativeDueLabel(deadline.dueDate, today)}
                    </span>
                </span>
                <span className="min-w-[12rem] flex-1 [overflow-wrap:anywhere]">
                    <span
                        className={cn(
                            "block text-sm",
                            open ? "text-gray-900" : "text-gray-400",
                        )}
                    >
                        {deadline.title}
                    </span>
                    <span className="block text-gray-500">{deadline.citation}</span>
                    <span className="block text-gray-400">From {eventLabel}</span>
                </span>
                <span className="w-full shrink-0 sm:w-44">
                    <span
                        className={cn(
                            "block",
                            deadline.status === "verified"
                                ? "text-green-700"
                                : "text-gray-700",
                        )}
                    >
                        {DEADLINE_STATUS_LABEL[deadline.status]}
                    </span>
                    {open &&
                    deadline.status !== "verified" &&
                    deadline.needsVerification ? (
                        <span className="block text-amber-700">
                            Check against the rule
                        </span>
                    ) : null}
                    {deadline.overrideDate ? (
                        <span className="block text-gray-500">Date changed by hand</span>
                    ) : null}
                    {calendarLabel ? (
                        <span
                            className={cn(
                                "block",
                                deadline.calendar.stale
                                    ? "text-amber-700"
                                    : "text-gray-500",
                            )}
                        >
                            {calendarLabel}
                        </span>
                    ) : null}
                </span>
            </button>
        </li>
    );
}

function CalendarNotice({
    calendar,
}: {
    calendar: MatterDeadlinesResponse["calendar"] | null;
}) {
    if (!calendar?.available) return null;
    if (calendar.connected && calendar.writeEnabled) return null;
    return (
        <p className="text-xs text-gray-600">
            {calendar.connected
                ? "Google Calendar is connected read-only, so deadlines can't be added to it yet. "
                : "Connect Google Calendar to put verified deadlines on your calendar. "}
            <Link
                href="/settings/connectors"
                className={textButtonUIClassName({ className: "inline" })}
            >
                {calendar.connected ? "Allow calendar edits" : "Connect Google Calendar"}
            </Link>
        </p>
    );
}

function DeadlinesSkeleton() {
    return (
        <ul className="flex flex-col gap-1" aria-busy="true" aria-label="Loading deadlines">
            {[0, 1, 2, 3].map((row) => (
                <li
                    key={row}
                    className="flex flex-wrap items-start gap-x-4 gap-y-1 px-3 py-2.5"
                >
                    <span className="flex w-36 shrink-0 flex-col gap-1.5">
                        <SkeletonLine className="w-28" />
                        <SkeletonLine className="w-16" />
                    </span>
                    <span className="flex min-w-[12rem] flex-1 flex-col gap-1.5">
                        <SkeletonLine className="w-56" />
                        <SkeletonLine className="w-40" />
                        <SkeletonLine className="w-32" />
                    </span>
                    <span className="flex w-full shrink-0 flex-col gap-1.5 sm:w-44">
                        <SkeletonLine className="w-20" />
                    </span>
                </li>
            ))}
        </ul>
    );
}
