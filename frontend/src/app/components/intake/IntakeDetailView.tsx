"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, RefreshCw, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { PillButtonUI, TextButtonUI } from "@mike/ui";
import { EmptyState } from "@/app/components/ui/empty-state";
import { FieldLabel, FORM_CONTROL_GLASS_CLASS } from "@/app/components/ui/form-field";
import { LIQUID_SUBTLE_PANEL_SURFACE_CLASS } from "@/app/components/ui/liquid-surface";
import { PageHeader } from "@/app/components/shared/PageHeader";
import { OpenPage } from "@/app/components/shared/PageSheet";
import { SkeletonLine } from "@/app/components/shared/TablePrimitive";
import { ConfirmPopup } from "@/app/components/popups/ConfirmPopup";
import { useDebouncedValue } from "@/app/hooks/useDebouncedValue";
import { BRAND_NAME } from "@/app/lib/brand";
import {
    acceptIntake,
    clearIntakeConflict,
    declineIntake,
    getIntake,
    rerunIntakeConflictCheck,
    screenIntakeText,
    submitIntakeStory,
    summarizeIntake,
    updateIntakeParties,
    type ClientIntake,
    type IntakePartyInput,
    type IntakeScreenResult,
} from "@/app/lib/mikeApi";
import {
    CONFLICT_STATUS_LABEL,
    INTAKE_STATUS_LABEL,
    MATCH_KIND_LABEL,
    PARTY_ROLE_LABEL,
    REASON_LABEL,
    URGENCY_LABEL,
    URGENCY_TEXT_CLASS,
    describeHitSource,
    listSensitiveData,
    resourcesForReasons,
    storyUnlocked,
} from "@/app/lib/intake";
import {
    isAbortError,
    notifyError,
    notifySuccess,
    reportFault,
} from "@/app/lib/userFacingError";
import { cn } from "@/app/lib/utils";
import { IntakeEmergencyNotice } from "./IntakeEmergencyNotice";
import { IntakePartiesEditor } from "./IntakePartiesEditor";

const SECTION_CLASS = cn(LIQUID_SUBTLE_PANEL_SURFACE_CLASS, "flex flex-col gap-3 p-4");
const TEXTAREA_CLASS = cn(FORM_CONTROL_GLASS_CLASS, "min-h-48 py-2 leading-relaxed");

type LoadState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; intake: ClientIntake };

export function IntakeDetailView({ intakeId }: { intakeId: string }) {
    const router = useRouter();
    const [state, setState] = useState<LoadState>({ status: "loading" });
    const [reload, setReload] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        getIntake(intakeId, controller.signal)
            .then((intake) => setState({ status: "ready", intake }))
            .catch((error: unknown) => {
                if (isAbortError(error)) return;
                setState({
                    status: "error",
                    message: reportFault(error, {
                        action: "load this intake",
                        operation: "intake.get",
                    }).message,
                });
            });
        return () => controller.abort();
    }, [intakeId, reload]);

    const intake = state.status === "ready" ? state.intake : null;
    const setIntake = (next: ClientIntake) => setState({ status: "ready", intake: next });

    return (
        <OpenPage>
            <PageHeader
                breadcrumbs={[
                    { label: "Client intake", onClick: () => router.push("/intake") },
                    intake
                        ? { label: intake.prospectName }
                        : { loading: true, skeletonClassName: "w-40" },
                ]}
            />
            <div className="mx-3 mb-3 flex min-h-0 flex-1 flex-col overflow-auto">
                {state.status === "loading" ? (
                    <IntakeDetailSkeleton />
                ) : state.status === "error" ? (
                    <div className="py-24">
                        <EmptyState
                            tone="error"
                            title="This intake didn't load"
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
                ) : (
                    <IntakeDetail intake={state.intake} onChange={setIntake} />
                )}
            </div>
        </OpenPage>
    );
}

function IntakeDetail({
    intake,
    onChange,
}: {
    intake: ClientIntake;
    onChange: (intake: ClientIntake) => void;
}) {
    const open = intake.status === "open";
    return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-2">
            <header className="flex flex-col gap-1 px-1">
                <h1 className="font-serif text-2xl text-gray-900 [overflow-wrap:anywhere]">
                    {intake.prospectName}
                </h1>
                <p className="text-sm text-gray-600 [overflow-wrap:anywhere]">
                    {[intake.matterType, intake.prospectEmail, intake.prospectPhone]
                        .filter(Boolean)
                        .join(" · ") || "No contact details"}
                </p>
                <p className="flex flex-wrap gap-x-4 text-sm">
                    <span className={URGENCY_TEXT_CLASS[intake.urgency]}>
                        Urgency: {URGENCY_LABEL[intake.urgency]}
                    </span>
                    <span className="text-gray-700">
                        Status: {INTAKE_STATUS_LABEL[intake.status]}
                    </span>
                    {intake.projectId ? (
                        <Link
                            href={`/projects/${intake.projectId}`}
                            className="text-blue-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                        >
                            Open the matter
                        </Link>
                    ) : null}
                </p>
            </header>

            <IntakeEmergencyNotice
                urgency={intake.urgency}
                reasons={intake.urgencyReasons.map((reason) => REASON_LABEL[reason])}
                resources={resourcesForReasons(intake.urgencyReasons)}
            />

            <ConflictSection intake={intake} onChange={onChange} />
            <StorySection intake={intake} onChange={onChange} />
            {intake.story ? <SummarySection intake={intake} onChange={onChange} /> : null}
            {open ? (
                <DecisionSection intake={intake} onChange={onChange} />
            ) : intake.status === "declined" && intake.declineReason ? (
                <p className="px-1 text-sm text-gray-600">
                    Declined: {intake.declineReason}
                </p>
            ) : null}
        </div>
    );
}

function ConflictSection({
    intake,
    onChange,
}: {
    intake: ClientIntake;
    onChange: (intake: ClientIntake) => void;
}) {
    const formId = useId();
    const open = intake.status === "open";
    const [editing, setEditing] = useState(false);
    const [parties, setParties] = useState<IntakePartyInput[]>([]);
    const [busy, setBusy] = useState<"save" | "rerun" | "clear" | null>(null);
    const [note, setNote] = useState("");
    const others = intake.parties.filter((party) => party.role !== "prospect");

    async function run(
        action: "save" | "rerun" | "clear",
        request: () => Promise<ClientIntake>,
        label: string,
        operation: string,
    ) {
        setBusy(action);
        try {
            onChange(await request());
            setEditing(false);
            setNote("");
        } catch (error) {
            notifyError(error, { action: label, operation });
        } finally {
            setBusy(null);
        }
    }

    const Icon =
        intake.conflictStatus === "possible" ? ShieldAlert : ShieldCheck;
    return (
        <section className={SECTION_CLASS} aria-labelledby={`${formId}-title`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id={`${formId}-title`} className="text-base font-medium text-gray-900">
                    1. Conflict check
                </h2>
                {open && !editing ? (
                    <div className="flex flex-wrap gap-2">
                        <TextButtonUI
                            onClick={() => {
                                setParties(others.map(({ name, role }) => ({ name, role })));
                                setEditing(true);
                            }}
                        >
                            Edit people involved
                        </TextButtonUI>
                        <TextButtonUI
                            disabled={busy !== null}
                            onClick={() =>
                                void run(
                                    "rerun",
                                    () => rerunIntakeConflictCheck(intake.id),
                                    "run the conflict check",
                                    "intake.conflict_check",
                                )
                            }
                        >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            {busy === "rerun" ? "Checking..." : "Check again"}
                        </TextButtonUI>
                    </div>
                ) : null}
            </div>
            <p
                className={cn(
                    "flex items-center gap-2 text-sm font-medium",
                    intake.conflictStatus === "possible" ? "text-red-700" : "text-gray-800",
                )}
            >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {CONFLICT_STATUS_LABEL[intake.conflictStatus]}
                {intake.conflictCheckedAt
                    ? ` · checked ${new Date(intake.conflictCheckedAt).toLocaleString()}`
                    : ""}
            </p>

            {editing ? (
                <div className="flex flex-col gap-3">
                    <IntakePartiesEditor
                        idPrefix={formId}
                        parties={parties}
                        disabled={busy !== null}
                        onChange={setParties}
                    />
                    <div className="flex flex-wrap gap-2">
                        <PillButtonUI
                            tone="black"
                            loading={busy === "save"}
                            onClick={() =>
                                void run(
                                    "save",
                                    () =>
                                        updateIntakeParties(
                                            intake.id,
                                            parties.filter((p) => p.name.trim()),
                                        ),
                                    "update the people involved",
                                    "intake.parties_update",
                                )
                            }
                        >
                            Save and check again
                        </PillButtonUI>
                        <TextButtonUI onClick={() => setEditing(false)}>Cancel</TextButtonUI>
                    </div>
                </div>
            ) : (
                <ul className="flex flex-col gap-1 text-sm text-gray-700">
                    {intake.parties.map((party) => (
                        <li key={party.id} className="[overflow-wrap:anywhere]">
                            <span className="text-gray-900">{party.name}</span>
                            <span className="text-gray-500"> · {PARTY_ROLE_LABEL[party.role]}</span>
                        </li>
                    ))}
                </ul>
            )}

            {intake.conflictHits.length > 0 ? (
                <div className="flex flex-col gap-2">
                    <h3 className="text-sm font-medium text-gray-800">Matches to review</h3>
                    <ul className="flex flex-col gap-2 text-sm">
                        {intake.conflictHits.map((hit, index) => (
                            <li key={index} className="[overflow-wrap:anywhere]">
                                <span className="font-medium text-gray-900">{hit.partyName}</span>
                                <span className="text-gray-700"> matches {hit.matchedName}, </span>
                                <span className="text-gray-700">{describeHitSource(hit)}</span>
                                <span className="block text-xs text-gray-500">
                                    {MATCH_KIND_LABEL[hit.matchKind]}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}

            {intake.conflictStatus === "cleared" && intake.conflictClearanceNote ? (
                <p className="text-sm text-gray-700 [overflow-wrap:anywhere]">
                    Cleared {intake.conflictClearedAt ? new Date(intake.conflictClearedAt).toLocaleString() : ""}:{" "}
                    {intake.conflictClearanceNote}
                </p>
            ) : null}

            {open && intake.conflictStatus === "possible" && !editing ? (
                <form
                    className="flex flex-col gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!note.trim()) return;
                        void run(
                            "clear",
                            () => clearIntakeConflict(intake.id, note),
                            "clear the conflict",
                            "intake.conflict_clear",
                        );
                    }}
                >
                    <p className="text-sm text-gray-700">
                        Stop here. Don&apos;t take the client&apos;s story until an
                        attorney has reviewed these matches.
                    </p>
                    <FieldLabel htmlFor={`${formId}-note`}>
                        Attorney&apos;s reason the intake can go on
                    </FieldLabel>
                    <textarea
                        id={`${formId}-note`}
                        className={cn(FORM_CONTROL_GLASS_CLASS, "min-h-20 py-2")}
                        maxLength={2000}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="For example: a different Acme; no relationship to our client."
                    />
                    <div>
                        <PillButtonUI
                            tone="black"
                            type="submit"
                            disabled={!note.trim()}
                            loading={busy === "clear"}
                        >
                            Clear and continue
                        </PillButtonUI>
                    </div>
                </form>
            ) : null}
        </section>
    );
}

function StorySection({
    intake,
    onChange,
}: {
    intake: ClientIntake;
    onChange: (intake: ClientIntake) => void;
}) {
    const formId = useId();
    const unlocked = storyUnlocked(intake.conflictStatus);
    const editable = unlocked && intake.status === "open";
    const [story, setStory] = useState(intake.story ?? "");
    const [saving, setSaving] = useState(false);
    const [screen, setScreen] = useState<IntakeScreenResult | null>(null);
    const debounced = useDebouncedValue(story, 400);

    // Screen as the story is typed, so an emergency shows before saving.
    useEffect(() => {
        if (!editable || !debounced.trim()) {
            setScreen(null);
            return;
        }
        const controller = new AbortController();
        screenIntakeText(debounced, controller.signal)
            .then(setScreen)
            .catch((error: unknown) => {
                if (isAbortError(error)) return;
                // The server screens again on save; a failed preview is quiet.
                setScreen(null);
            });
        return () => controller.abort();
    }, [debounced, editable]);

    async function save() {
        setSaving(true);
        try {
            const result = await submitIntakeStory(intake.id, story);
            onChange(result.intake);
            setStory(result.intake.story ?? "");
            if (result.screen.sensitiveData.length > 0)
                notifySuccess(
                    "Story saved",
                    `We removed ${listSensitiveData(result.screen.sensitiveData)} from the story.`,
                );
        } catch (error) {
            notifyError(error, { action: "save the story", operation: "intake.story_submit" });
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className={SECTION_CLASS} aria-labelledby={`${formId}-title`}>
            <h2 id={`${formId}-title`} className="text-base font-medium text-gray-900">
                2. What happened
            </h2>
            {!unlocked ? (
                <p className="flex items-center gap-2 text-sm text-gray-600">
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {intake.conflictStatus === "possible"
                        ? "Locked until an attorney clears the possible conflict."
                        : "Locked until the conflict check runs."}
                </p>
            ) : editable ? (
                <>
                    <FieldLabel htmlFor={`${formId}-story`}>
                        In the client&apos;s own words
                    </FieldLabel>
                    <textarea
                        id={`${formId}-story`}
                        className={TEXTAREA_CLASS}
                        maxLength={20000}
                        value={story}
                        onChange={(event) => setStory(event.target.value)}
                        placeholder="What happened, when, and what the client hopes to get. Don't include Social Security, card or bank account numbers."
                    />
                    {screen ? (
                        <>
                            <IntakeEmergencyNotice
                                urgency={screen.urgency}
                                reasons={screen.reasons.map((reason) => REASON_LABEL[reason])}
                                resources={screen.resources}
                            />
                            {screen.sensitiveData.length > 0 ? (
                                <p role="status" className="text-sm text-amber-800">
                                    This looks like it includes {listSensitiveData(screen.sensitiveData)}.
                                    It will be removed when you save.
                                </p>
                            ) : null}
                        </>
                    ) : null}
                    <div>
                        <PillButtonUI
                            tone="black"
                            disabled={!story.trim() || story === (intake.story ?? "")}
                            loading={saving}
                            onClick={() => void save()}
                        >
                            {intake.story ? "Save changes" : "Save story"}
                        </PillButtonUI>
                    </div>
                </>
            ) : (
                <p className="whitespace-pre-wrap text-sm text-gray-800 [overflow-wrap:anywhere]">
                    {intake.story ?? "No story was taken."}
                </p>
            )}
            {intake.sensitiveDataRemoved.length > 0 ? (
                <p className="text-xs text-gray-500">
                    Removed from the story: {listSensitiveData(intake.sensitiveDataRemoved)}.
                </p>
            ) : null}
        </section>
    );
}

function SummarySection({
    intake,
    onChange,
}: {
    intake: ClientIntake;
    onChange: (intake: ClientIntake) => void;
}) {
    const formId = useId();
    const [busy, setBusy] = useState<"summary" | "parties" | null>(null);
    const summary = intake.summary;

    async function summarize() {
        setBusy("summary");
        try {
            onChange(await summarizeIntake(intake.id));
        } catch (error) {
            notifyError(error, {
                action: "summarize the intake",
                operation: "intake.summarize",
                onRetry: () => void summarize(),
            });
        } finally {
            setBusy(null);
        }
    }

    async function checkUnchecked(names: string[]) {
        setBusy("parties");
        try {
            const current = intake.parties
                .filter((party) => party.role !== "prospect")
                .map(({ name, role }) => ({ name, role }));
            onChange(
                await updateIntakeParties(intake.id, [
                    ...current,
                    ...names.map((name) => ({ name, role: "related" as const })),
                ]),
            );
        } catch (error) {
            notifyError(error, {
                action: "add the names to the conflict check",
                operation: "intake.parties_update",
            });
        } finally {
            setBusy(null);
        }
    }

    return (
        <section className={SECTION_CLASS} aria-labelledby={`${formId}-title`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id={`${formId}-title`} className="text-base font-medium text-gray-900">
                    3. Summary for the attorney
                </h2>
                {intake.status === "open" ? (
                    <PillButtonUI
                        tone="white"
                        loading={busy === "summary"}
                        disabled={busy !== null}
                        onClick={() => void summarize()}
                    >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {summary ? "Summarize again" : "Summarize with AI"}
                    </PillButtonUI>
                ) : null}
            </div>
            {!summary ? (
                <p className="text-sm text-gray-600">
                    {BRAND_NAME} can organize the story into facts, dates, the
                    people mentioned and what&apos;s missing. Check it against
                    the story before relying on it.
                </p>
            ) : (
                <div className="flex flex-col gap-3 text-sm text-gray-800">
                    {summary.uncheckedParties.length > 0 ? (
                        <div className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
                            <p>
                                The story names people or companies that were not
                                conflict-checked: {summary.uncheckedParties.join(", ")}.
                            </p>
                            {intake.status === "open" ? (
                                <TextButtonUI
                                    className="mt-1"
                                    disabled={busy !== null}
                                    onClick={() => void checkUnchecked(summary.uncheckedParties)}
                                >
                                    {busy === "parties"
                                        ? "Checking..."
                                        : "Add them and check again"}
                                </TextButtonUI>
                            ) : null}
                        </div>
                    ) : null}
                    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{summary.summary}</p>
                    {summary.keyDates.length > 0 ? (
                        <div>
                            <h3 className="font-medium text-gray-900">Key dates</h3>
                            <ul className="mt-1 list-disc pl-5">
                                {summary.keyDates.map((d, i) => (
                                    <li key={i} className="[overflow-wrap:anywhere]">
                                        {d.date}: {d.event}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                    {summary.desiredOutcome ? (
                        <p className="[overflow-wrap:anywhere]">
                            <span className="font-medium text-gray-900">What the client wants: </span>
                            {summary.desiredOutcome}
                        </p>
                    ) : null}
                    {summary.missingInformation.length > 0 ? (
                        <div>
                            <h3 className="font-medium text-gray-900">Still to find out</h3>
                            <ul className="mt-1 list-disc pl-5">
                                {summary.missingInformation.map((item, i) => (
                                    <li key={i} className="[overflow-wrap:anywhere]">{item}</li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                    {intake.clientMessage ? (
                        <div>
                            <h3 className="font-medium text-gray-900">Message for the client</h3>
                            <p className="mt-1 text-xs text-gray-500">
                                Checked so it gives no legal advice or prediction.
                            </p>
                            <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                                {intake.clientMessage}
                            </p>
                        </div>
                    ) : null}
                    <p className="text-xs text-gray-500">
                        Drafted by {summary.model}
                        {intake.summarizedAt
                            ? ` on ${new Date(intake.summarizedAt).toLocaleString()}`
                            : ""}
                        . A draft for attorney review.
                    </p>
                </div>
            )}
        </section>
    );
}

function DecisionSection({
    intake,
    onChange,
}: {
    intake: ClientIntake;
    onChange: (intake: ClientIntake) => void;
}) {
    const formId = useId();
    const router = useRouter();
    const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
    const [declineOpen, setDeclineOpen] = useState(false);
    const canAccept = storyUnlocked(intake.conflictStatus);

    async function accept() {
        setBusy("accept");
        try {
            const next = await acceptIntake(intake.id);
            onChange(next);
            notifySuccess("Matter opened", "The intake's people are now the matter's parties.");
            if (next.projectId) router.push(`/projects/${next.projectId}`);
        } catch (error) {
            notifyError(error, { action: "open the matter", operation: "intake.accept" });
        } finally {
            setBusy(null);
        }
    }

    async function decline() {
        setBusy("decline");
        try {
            onChange(await declineIntake(intake.id));
            setDeclineOpen(false);
        } catch (error) {
            notifyError(error, { action: "decline the intake", operation: "intake.decline" });
        } finally {
            setBusy(null);
        }
    }

    return (
        <section className={SECTION_CLASS} aria-labelledby={`${formId}-title`}>
            <h2 id={`${formId}-title`} className="text-base font-medium text-gray-900">
                4. Decide
            </h2>
            {!canAccept ? (
                <p className="text-sm text-gray-600">
                    A matter can be opened once the conflict check is clear or
                    cleared.
                </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
                <PillButtonUI
                    tone="black"
                    disabled={!canAccept || busy !== null}
                    loading={busy === "accept"}
                    onClick={() => void accept()}
                >
                    Accept and open matter
                </PillButtonUI>
                <PillButtonUI
                    tone="white"
                    disabled={busy !== null}
                    onClick={() => setDeclineOpen(true)}
                >
                    Decline
                </PillButtonUI>
            </div>
            <ConfirmPopup
                open={declineOpen}
                title="Decline this intake?"
                message="The intake stays on the list as declined, and its names stay in future conflict checks. Send the prospective client a non-engagement letter separately."
                confirmLabel={busy === "decline" ? "Declining..." : "Decline"}
                onConfirm={() => void decline()}
                onCancel={() => setDeclineOpen(false)}
            />
        </section>
    );
}

function IntakeDetailSkeleton() {
    return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-2" aria-busy="true">
            <div className="flex flex-col gap-2 px-1">
                <SkeletonLine className="h-6 w-56" />
                <SkeletonLine className="w-72" />
                <SkeletonLine className="w-48" />
            </div>
            {[0, 1, 2].map((section) => (
                <div key={section} className={SECTION_CLASS}>
                    <SkeletonLine className="h-4 w-40" />
                    <SkeletonLine className="w-full" />
                    <SkeletonLine className="w-2/3" />
                </div>
            ))}
        </div>
    );
}
