"use client";

import { useId, useState, type ReactNode } from "react";
import { TextButtonUI } from "@mike/ui";
import { Modal } from "@/app/components/modals/Modal";
import { ModalTextarea } from "@/app/components/modals/ModalTextarea";
import { FieldLabel, FormTextInput } from "@/app/components/ui/form-field";
import type { ContractObligation, ObligationStatus } from "@/app/lib/mikeApi";
import { formatDeadlineDate } from "@/app/lib/deadlines";
import {
    OBLIGATION_CATEGORY_LABEL,
    OBLIGATION_FREQUENCY_LABEL,
    OBLIGATION_STATUS_LABEL,
    hasEnded,
} from "@/app/lib/obligations";

interface Props {
    obligation: ContractObligation;
    contractTitle: string;
    canEdit: boolean;
    busy: boolean;
    onClose: () => void;
    onStatus: (status: ObligationStatus) => void;
    onOverride: (date: string | null, reason: string) => void;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <>
            <dt className="text-xs font-medium text-gray-500">{label}</dt>
            <dd className="[overflow-wrap:anywhere]">{children}</dd>
        </>
    );
}

export function ObligationDetailsModal({
    obligation,
    contractTitle,
    canEdit,
    busy,
    onClose,
    onStatus,
    onOverride,
}: Props) {
    const formId = useId();
    const [changingDate, setChangingDate] = useState(false);
    const [overrideDate, setOverrideDate] = useState(obligation.dueDate ?? "");
    const [overrideReason, setOverrideReason] = useState(obligation.overrideReason ?? "");
    const { status } = obligation;
    const open = status === "proposed" || status === "verified";
    const repeats = obligation.frequency !== null;
    const canMove = canEdit && open && !repeats && obligation.kind !== "ongoing";

    const primaryAction = !canEdit
        ? undefined
        : status === "proposed"
          ? { label: "Mark verified", disabled: busy, onClick: () => onStatus("verified") }
          : status === "verified"
            ? repeats || obligation.kind === "ongoing"
                ? undefined
                : { label: "Mark done", disabled: busy, onClick: () => onStatus("done") }
            : { label: "Reopen", disabled: busy, onClick: () => onStatus("proposed") };
    const secondaryAction =
        canEdit && open
            ? {
                  label: "Dismiss",
                  variant: "secondary" as const,
                  disabled: busy,
                  onClick: () => onStatus("dismissed"),
              }
            : undefined;

    return (
        <Modal
            open
            onClose={onClose}
            size="lg"
            breadcrumbs={["Obligations", contractTitle, obligation.description]}
            cancelAction={{ label: "Close", onClick: onClose }}
            primaryAction={primaryAction}
            secondaryAction={secondaryAction}
        >
            <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-5 text-sm text-gray-700">
                <section>
                    <h3 className="mb-1 text-xs font-medium text-gray-700">
                        {obligation.clauseRef
                            ? `What clause ${obligation.clauseRef} says`
                            : "What the contract says"}
                    </h3>
                    <blockquote className="text-gray-900 [overflow-wrap:anywhere]">
                        &ldquo;{obligation.quote}&rdquo;
                    </blockquote>
                    {!obligation.quoteFound ? (
                        <p className="mt-1.5 text-xs text-amber-700">
                            These exact words were not found in the document. Check the
                            clause before relying on this.
                        </p>
                    ) : null}
                </section>

                <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <Field label="Obligation">{obligation.description}</Field>
                    <Field label="Who">
                        {obligation.obligor}
                        {obligation.obligee ? `, to ${obligation.obligee}` : ""}
                    </Field>
                    <Field label={repeats && !hasEnded(obligation) ? "Next due" : "Due"}>
                        {obligation.dueDate
                            ? formatDeadlineDate(obligation.dueDate)
                            : obligation.kind === "ongoing"
                              ? "Ongoing"
                              : `No date yet. Waiting for: ${obligation.waitingFor ?? "a date"}`}
                        {obligation.actBy ? (
                            <span className="block text-xs text-amber-700">
                                Act by {formatDeadlineDate(obligation.actBy)}. The due date
                                is not a business day.
                            </span>
                        ) : null}
                        {obligation.overrideDate ? (
                            <span className="block text-xs text-gray-500">
                                Changed by hand
                                {obligation.computedDate
                                    ? ` from ${formatDeadlineDate(obligation.computedDate)}`
                                    : ""}
                                : {obligation.overrideReason}
                            </span>
                        ) : null}
                    </Field>
                    {obligation.frequency ? (
                        <Field label="Repeats">
                            {OBLIGATION_FREQUENCY_LABEL[obligation.frequency]}
                            {obligation.upcoming.length > 1 ? (
                                <span className="block text-xs text-gray-500">
                                    Then{" "}
                                    {obligation.upcoming
                                        .slice(1, 4)
                                        .map(formatDeadlineDate)
                                        .join("; ")}
                                </span>
                            ) : null}
                        </Field>
                    ) : null}
                    {obligation.condition ? (
                        <Field label="Condition">{obligation.condition}</Field>
                    ) : null}
                    {obligation.consequence ? (
                        <Field label="If missed">{obligation.consequence}</Field>
                    ) : null}
                    {obligation.note ? <Field label="Note">{obligation.note}</Field> : null}
                    <Field label="Type">{OBLIGATION_CATEGORY_LABEL[obligation.category]}</Field>
                    <Field label="Status">{OBLIGATION_STATUS_LABEL[status]}</Field>
                </dl>

                {obligation.explanation.length > 0 ? (
                    <section>
                        <h3 className="mb-2 text-xs font-medium text-gray-700">
                            How this date was worked out
                        </h3>
                        <ol className="flex list-decimal flex-col gap-1 pl-5 text-xs text-gray-600">
                            {obligation.explanation.map((step, index) => (
                                <li key={index} className="[overflow-wrap:anywhere]">
                                    {step}
                                </li>
                            ))}
                        </ol>
                    </section>
                ) : null}

                {!canMove ? null : changingDate ? (
                    <form
                        className="flex flex-col gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (overrideDate && overrideReason.trim())
                                onOverride(overrideDate, overrideReason.trim());
                        }}
                    >
                        <div>
                            <FieldLabel htmlFor={`${formId}-date`}>New due date</FieldLabel>
                            <FormTextInput
                                id={`${formId}-date`}
                                type="date"
                                required
                                value={overrideDate}
                                onChange={(event) => setOverrideDate(event.target.value)}
                            />
                        </div>
                        <div>
                            <FieldLabel htmlFor={`${formId}-reason`}>Why it changed</FieldLabel>
                            <ModalTextarea
                                id={`${formId}-reason`}
                                required
                                maxLength={1000}
                                placeholder="For example, the parties agreed a two-week extension by email on Mar 1."
                                value={overrideReason}
                                onChange={(event) => setOverrideReason(event.target.value)}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <TextButtonUI
                                type="submit"
                                disabled={busy || !overrideDate || !overrideReason.trim()}
                            >
                                Save date
                            </TextButtonUI>
                            <TextButtonUI disabled={busy} onClick={() => setChangingDate(false)}>
                                Cancel
                            </TextButtonUI>
                        </div>
                    </form>
                ) : (
                    <div className="flex flex-wrap items-center gap-3">
                        <TextButtonUI disabled={busy} onClick={() => setChangingDate(true)}>
                            {obligation.dueDate ? "Change date" : "Set a date"}
                        </TextButtonUI>
                        {obligation.overrideDate ? (
                            <TextButtonUI disabled={busy} onClick={() => onOverride(null, "")}>
                                Use the computed date
                            </TextButtonUI>
                        ) : null}
                    </div>
                )}
            </div>
        </Modal>
    );
}
