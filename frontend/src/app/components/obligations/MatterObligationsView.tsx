"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarArrowDown, FileClock, Plus } from "lucide-react";
import { TabPillButtonUI, TextButtonUI } from "@mike/ui";
import { ConfirmPopup } from "@/app/components/popups/ConfirmPopup";
import { ProjectSectionToolbar } from "@/app/components/projects/ProjectWorkspace";
import { SkeletonLine } from "@/app/components/shared/TablePrimitive";
import type { Document } from "@/app/components/shared/types";
import { EmptyState } from "@/app/components/ui/empty-state";
import {
    LIQUID_GLASS_HOVER_CLASS,
    TABLE_SURFACE_CLASS,
} from "@/app/components/ui/liquid-surface";
import { BRAND_NAME } from "@/app/lib/brand";
import { formatDeadlineDate, localToday } from "@/app/lib/deadlines";
import { downloadBlob } from "@/app/lib/downloadDocument";
import {
    deleteContractRegister,
    getMatterObligations,
    getObligationsCalendar,
    readContractObligations,
    updateContractObligation,
    updateContractRegister,
    type ContractObligation,
    type ContractRegister,
    type ContractTermsPayload,
    type MatterObligationsResponse,
} from "@/app/lib/mikeApi";
import {
    OBLIGATION_FREQUENCY_LABEL,
    OBLIGATION_STATUS_LABEL,
    isOpenObligation,
    mayHaveRenewed,
    obligationMatchesSearch,
    obligationTiming,
    sortObligations,
    termSummary,
} from "@/app/lib/obligations";
import {
    isAbortError,
    notifyError,
    notifySuccess,
    reportFault,
} from "@/app/lib/userFacingError";
import { cn } from "@/app/lib/utils";
import { AddContractModal } from "./AddContractModal";
import { ContractTermsModal } from "./ContractTermsModal";
import { ObligationDetailsModal } from "./ObligationDetailsModal";

const READING_POLL_MS = 4000;
const CONTRACT_FILE_TYPES = new Set(["pdf", "docx", "doc"]);

interface Props {
    projectId: string;
    documents: Document[];
    search: string;
}

type LoadState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; data: MatterObligationsResponse };

export function MatterObligationsView({ projectId, documents, search }: Props) {
    const [state, setState] = useState<LoadState>({ status: "loading" });
    const [reloadToken, setReloadToken] = useState(0);
    const [adding, setAdding] = useState(false);
    const [termsId, setTermsId] = useState<string | null>(null);
    const [openId, setOpenId] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ContractRegister | null>(null);
    const [busy, setBusy] = useState(false);
    const today = localToday();

    useEffect(() => {
        const controller = new AbortController();
        getMatterObligations(projectId, localToday(), controller.signal)
            .then((data) => setState({ status: "ready", data }))
            .catch((error: unknown) => {
                if (isAbortError(error)) return;
                setState({
                    status: "error",
                    message: reportFault(error, {
                        action: "load this matter's obligations",
                        operation: "obligations.list",
                    }).message,
                });
            });
        return () => controller.abort();
    }, [projectId, reloadToken]);

    /** Re-read after a change; a failure leaves the current list showing. */
    const refresh = useCallback(async () => {
        try {
            const data = await getMatterObligations(projectId, localToday());
            setState({ status: "ready", data });
        } catch (error) {
            notifyError(error, {
                action: "refresh the obligations",
                operation: "obligations.list",
                onRetry: () => setReloadToken((token) => token + 1),
            });
        }
    }, [projectId]);

    const data = state.status === "ready" ? state.data : null;
    const registers = useMemo(() => data?.registers ?? [], [data]);
    const canEdit = data?.canEdit ?? false;
    const reading = registers.some((register) => register.state === "reading");

    // A contract being read turns up without a reload. A failed check is not
    // announced: the next one is seconds away.
    useEffect(() => {
        if (!reading) return;
        const controller = new AbortController();
        const timer = setInterval(() => {
            getMatterObligations(projectId, localToday(), controller.signal)
                .then((next) => setState({ status: "ready", data: next }))
                .catch(() => {});
        }, READING_POLL_MS);
        return () => {
            clearInterval(timer);
            controller.abort();
        };
    }, [projectId, reading]);

    const available = useMemo(() => {
        const used = new Set(registers.map((register) => register.documentId));
        return documents.filter(
            (document) =>
                !used.has(document.id) &&
                CONTRACT_FILE_TYPES.has((document.file_type ?? "").toLowerCase()),
        );
    }, [documents, registers]);

    const open = useMemo(() => {
        for (const register of registers) {
            const obligation = register.obligations.find((o) => o.id === openId);
            if (obligation) return { register, obligation };
        }
        return null;
    }, [registers, openId]);
    const termsRegister = registers.find((register) => register.id === termsId) ?? null;
    const hasVerified = registers.some((register) =>
        register.obligations.some((o) => o.status === "verified" && o.dueDate),
    );

    /** Run one change, then show its result. Resolves false if it failed. */
    async function run(
        action: string,
        operation: string,
        request: () => Promise<unknown>,
    ): Promise<boolean> {
        setBusy(true);
        try {
            await request();
            await refresh();
            return true;
        } catch (error) {
            notifyError(error, { action, operation });
            return false;
        } finally {
            setBusy(false);
        }
    }

    async function addContract(documentId: string) {
        const added = await run("read the contract", "obligations.read_start", () =>
            readContractObligations(projectId, documentId),
        );
        if (added) setAdding(false);
    }

    async function saveTerms(register: ContractRegister, payload: ContractTermsPayload) {
        const saved = await run("save the terms", "obligations.register_update", async () => {
            const { reopened } = await updateContractRegister(projectId, register.id, payload);
            if (reopened > 0)
                notifySuccess(
                    "Dates recomputed",
                    `${reopened} ${reopened === 1 ? "obligation needs" : "obligations need"} review again because the date moved.`,
                );
        });
        if (saved) setTermsId(null);
    }

    async function deleteContract() {
        if (!deleteTarget) return;
        const deleted = await run("delete the contract", "obligations.register_delete", () =>
            deleteContractRegister(projectId, deleteTarget.id),
        );
        if (deleted) setDeleteTarget(null);
    }

    async function downloadCalendar() {
        setBusy(true);
        try {
            downloadBlob(
                await getObligationsCalendar(projectId, localToday()),
                "contract-obligations.ics",
            );
        } catch (error) {
            notifyError(error, {
                action: "download the calendar file",
                operation: "obligations.calendar_export",
                onRetry: () => void downloadCalendar(),
            });
        } finally {
            setBusy(false);
        }
    }

    const toolbarActions = data ? (
        <>
            {registers.length > 0 ? (
                <TabPillButtonUI
                    onClick={() => void downloadCalendar()}
                    disabled={busy || !hasVerified}
                    title={
                        hasVerified
                            ? "Download verified obligations for Outlook, Google Calendar or Apple Calendar"
                            : "Verify an obligation first. Only verified obligations go in the calendar file."
                    }
                >
                    <CalendarArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    Download calendar
                </TabPillButtonUI>
            ) : null}
            {canEdit ? (
                <TabPillButtonUI onClick={() => setAdding(true)}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add contract
                </TabPillButtonUI>
            ) : null}
        </>
    ) : null;

    return (
        <>
            <ProjectSectionToolbar actions={toolbarActions} />
            <div className="mx-3 mb-3 flex min-h-0 flex-1 flex-col gap-6 overflow-auto">
                {state.status === "loading" ? (
                    <ObligationsSkeleton label="Loading obligations" />
                ) : state.status === "error" ? (
                    <div className="py-24">
                        <EmptyState
                            tone="error"
                            title="Obligations didn't load"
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
                ) : registers.length === 0 ? (
                    <div className="mx-auto w-full max-w-sm py-24">
                        <EmptyState
                            icon={<FileClock className="text-gray-400" />}
                            title="No contracts yet"
                            description={`Add a signed contract and ${BRAND_NAME} lists what each party has to do, by when, and the last day to stop a renewal.`}
                            action={
                                canEdit ? (
                                    <TextButtonUI onClick={() => setAdding(true)}>
                                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                        Add contract
                                    </TextButtonUI>
                                ) : undefined
                            }
                        />
                    </div>
                ) : (
                    <>
                        {registers.map((register) => (
                            <ContractSection
                                key={register.id}
                                register={register}
                                search={search}
                                today={today}
                                canEdit={canEdit}
                                busy={busy}
                                onOpen={setOpenId}
                                onEditTerms={() => setTermsId(register.id)}
                                onDelete={() => setDeleteTarget(register)}
                                onRetry={() => {
                                    if (register.documentId)
                                        void addContract(register.documentId);
                                }}
                                onNextTerm={() =>
                                    void saveTerms(register, {
                                        expiryDate: register.nextExpiryDate,
                                    })
                                }
                            />
                        ))}
                        <p className="text-xs text-gray-500">
                            AI finds the clauses and can miss one or misread it. The dates
                            are worked out from the clause, not by AI. Check each obligation
                            against the contract, then mark it verified.
                        </p>
                    </>
                )}
            </div>

            {adding ? (
                <AddContractModal
                    documents={available}
                    saving={busy}
                    onClose={() => {
                        if (!busy) setAdding(false);
                    }}
                    onAdd={(documentId) => void addContract(documentId)}
                />
            ) : null}

            {termsRegister ? (
                <ContractTermsModal
                    key={termsRegister.id}
                    register={termsRegister}
                    saving={busy}
                    onClose={() => {
                        if (!busy) setTermsId(null);
                    }}
                    onSave={(payload) => void saveTerms(termsRegister, payload)}
                />
            ) : null}

            {open ? (
                <ObligationDetailsModal
                    // A saved date closes the form by starting over.
                    key={`${open.obligation.id}:${open.obligation.overrideDate ?? ""}`}
                    obligation={open.obligation}
                    contractTitle={open.register.title}
                    canEdit={canEdit}
                    busy={busy}
                    onClose={() => setOpenId(null)}
                    onStatus={(status) =>
                        void run("update the obligation", "obligations.update", () =>
                            updateContractObligation(projectId, open.obligation.id, { status }),
                        )
                    }
                    onOverride={(date, reason) =>
                        void run("change the date", "obligations.update", () =>
                            updateContractObligation(
                                projectId,
                                open.obligation.id,
                                date
                                    ? { overrideDate: date, overrideReason: reason }
                                    : { overrideDate: null },
                            ),
                        )
                    }
                />
            ) : null}

            <ConfirmPopup
                open={deleteTarget !== null}
                title="Delete this contract's obligations?"
                message="Its list, reviews and changed dates are deleted. The document itself stays in the project."
                confirmLabel="Delete"
                confirmVariant="danger"
                confirmStatus={busy ? "loading" : "idle"}
                cancelLabel="Cancel"
                onCancel={() => {
                    if (!busy) setDeleteTarget(null);
                }}
                onConfirm={() => void deleteContract()}
            />
        </>
    );
}

function ContractSection({
    register,
    search,
    today,
    canEdit,
    busy,
    onOpen,
    onEditTerms,
    onDelete,
    onRetry,
    onNextTerm,
}: {
    register: ContractRegister;
    search: string;
    today: string;
    canEdit: boolean;
    busy: boolean;
    onOpen: (obligationId: string) => void;
    onEditTerms: () => void;
    onDelete: () => void;
    onRetry: () => void;
    onNextTerm: () => void;
}) {
    const headingId = `contract-${register.id}`;
    const obligations = sortObligations(register.obligations).filter((obligation) =>
        obligationMatchesSearch(obligation, register.title, search),
    );
    return (
        <section aria-labelledby={headingId} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
                <div className="min-w-[12rem] flex-1 text-xs text-gray-500 [overflow-wrap:anywhere]">
                    <h2 id={headingId} className="text-sm font-medium text-gray-900">
                        {register.title}
                    </h2>
                    {register.state === "ready" ? (
                        <>
                            {register.parties.length > 0 ? (
                                <p>{register.parties.join(" and ")}</p>
                            ) : null}
                            <p>{termSummary(register)}</p>
                        </>
                    ) : null}
                </div>
                {canEdit ? (
                    <span className="flex items-center gap-3 text-xs">
                        {register.state === "ready" ? (
                            <TextButtonUI
                                onClick={onEditTerms}
                                aria-label={`Terms and events for ${register.title}`}
                            >
                                Terms and events
                            </TextButtonUI>
                        ) : null}
                        <TextButtonUI
                            onClick={onDelete}
                            aria-label={`Delete ${register.title}`}
                        >
                            Delete
                        </TextButtonUI>
                    </span>
                ) : null}
            </div>

            {register.state === "reading" ? (
                <>
                    <p role="status" className="text-xs text-gray-600">
                        {BRAND_NAME} is reading this contract. This can take a few minutes.
                    </p>
                    <ObligationsSkeleton label={`Reading ${register.title}`} />
                </>
            ) : register.state === "failed" ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <p role="alert" className="text-red-600">
                        {register.error ?? "This contract could not be read."}
                    </p>
                    {canEdit && register.documentId ? (
                        <TextButtonUI disabled={busy} onClick={onRetry}>
                            Try again
                        </TextButtonUI>
                    ) : null}
                </div>
            ) : (
                <>
                    {mayHaveRenewed(register, today) ? (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                            <p className="text-amber-700">
                                The term ended on {formatDeadlineDate(register.expiryDate!)}.
                                If nobody gave notice, it has renewed until{" "}
                                {formatDeadlineDate(register.nextExpiryDate!)}.
                            </p>
                            {canEdit ? (
                                <TextButtonUI disabled={busy} onClick={onNextTerm}>
                                    Move to the renewed term
                                </TextButtonUI>
                            ) : null}
                        </div>
                    ) : null}
                    {register.warnings.length > 0 ? (
                        <ul className="flex flex-col gap-0.5 text-xs text-amber-700">
                            {register.warnings.map((warning) => (
                                <li key={warning}>{warning}</li>
                            ))}
                        </ul>
                    ) : null}
                    {obligations.length === 0 ? (
                        <p className="py-4 text-xs text-gray-500">
                            {register.obligations.length === 0
                                ? "No obligations were found in this document. Check that it is the signed contract."
                                : "No obligations match your search."}
                        </p>
                    ) : (
                        <ul className={cn("flex flex-col rounded-2xl", TABLE_SURFACE_CLASS)}>
                            {obligations.map((obligation) => (
                                <ObligationRow
                                    key={obligation.id}
                                    obligation={obligation}
                                    today={today}
                                    onOpen={() => onOpen(obligation.id)}
                                />
                            ))}
                        </ul>
                    )}
                </>
            )}
        </section>
    );
}

function ObligationRow({
    obligation,
    today,
    onOpen,
}: {
    obligation: ContractObligation;
    today: string;
    onOpen: () => void;
}) {
    const open = isOpenObligation(obligation);
    const timing = obligationTiming(obligation, today);
    return (
        <li>
            <button
                type="button"
                onClick={onOpen}
                className={cn(
                    "flex w-full flex-wrap items-start gap-x-4 gap-y-1 rounded-2xl px-3 py-2.5 text-left text-xs transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-offset-2",
                    LIQUID_GLASS_HOVER_CLASS,
                )}
            >
                <span className="w-36 shrink-0">
                    <span
                        className={cn(
                            "block text-sm",
                            open ? "text-gray-900" : "text-gray-400",
                            obligation.status === "dismissed" && "line-through",
                        )}
                    >
                        {timing.primary}
                    </span>
                    {timing.secondary ? (
                        <span
                            className={cn(
                                "block",
                                timing.tone === "overdue"
                                    ? "text-red-600"
                                    : timing.tone === "soon"
                                      ? "text-amber-700"
                                      : "text-gray-500",
                            )}
                        >
                            {timing.secondary}
                        </span>
                    ) : null}
                    {open && obligation.actBy ? (
                        <span className="block text-amber-700">
                            Act by {formatDeadlineDate(obligation.actBy)}
                        </span>
                    ) : null}
                </span>
                <span className="min-w-[12rem] flex-1 [overflow-wrap:anywhere]">
                    <span
                        className={cn(
                            "block text-sm",
                            open ? "text-gray-900" : "text-gray-400",
                        )}
                    >
                        {obligation.description}
                    </span>
                    <span className="block text-gray-500">
                        {obligation.obligor}
                        {obligation.obligee ? `, to ${obligation.obligee}` : ""}
                    </span>
                    {obligation.clauseRef || obligation.frequency ? (
                        <span className="block text-gray-400">
                            {[
                                obligation.clauseRef ? `Clause ${obligation.clauseRef}` : null,
                                obligation.frequency
                                    ? OBLIGATION_FREQUENCY_LABEL[obligation.frequency]
                                    : null,
                            ]
                                .filter(Boolean)
                                .join(". ")}
                        </span>
                    ) : null}
                </span>
                <span className="w-full shrink-0 sm:w-44">
                    <span
                        className={cn(
                            "block",
                            obligation.status === "verified"
                                ? "text-green-700"
                                : open
                                  ? "text-gray-700"
                                  : "text-gray-400",
                        )}
                    >
                        {OBLIGATION_STATUS_LABEL[obligation.status]}
                    </span>
                    {open && obligation.status !== "verified" && !obligation.quoteFound ? (
                        <span className="block text-amber-700">Check the quote</span>
                    ) : null}
                    {obligation.overrideDate ? (
                        <span className="block text-gray-500">Date changed by hand</span>
                    ) : null}
                </span>
            </button>
        </li>
    );
}

function ObligationsSkeleton({ label }: { label: string }) {
    return (
        <ul className="flex flex-col gap-1" aria-busy="true" aria-label={label}>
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
                        <SkeletonLine className="w-24" />
                    </span>
                    <span className="flex w-full shrink-0 flex-col gap-1.5 sm:w-44">
                        <SkeletonLine className="w-20" />
                    </span>
                </li>
            ))}
        </ul>
    );
}
