"use client";

import { useId, useState } from "react";
import { TextButtonUI } from "@mike/ui";
import { Modal } from "@/app/components/modals/Modal";
import { ModalTextarea } from "@/app/components/modals/ModalTextarea";
import { FieldLabel, FormTextInput } from "@/app/components/ui/form-field";
import type { DeadlineStatus, MatterDeadline } from "@/app/lib/mikeApi";
import {
    DEADLINE_STATUS_LABEL,
    calendarStateLabel,
    formatDeadlineDate,
} from "@/app/lib/deadlines";

export type DeadlineAction =
    | "verify"
    | "unverify"
    | "dismiss"
    | "restore"
    | "override"
    | "clearOverride"
    | "unsync";

interface Props {
    deadline: MatterDeadline | null;
    /** What set it off, such as "Complaint served, Feb 10, 2026". */
    eventLabel: string;
    caveat: string | null;
    canEdit: boolean;
    busy: DeadlineAction | null;
    onClose: () => void;
    onStatus: (status: DeadlineStatus, action: DeadlineAction) => void;
    onOverride: (date: string | null, reason: string) => void;
    onRemoveFromCalendar: () => void;
}

const CONFIDENCE_LABEL = {
    high: "High: the rule states this period directly.",
    medium: "Medium: the period depends on facts or recent amendments.",
    low: "Low: treat this as a lead and read the rule.",
} as const;

export function DeadlineDetailsModal(props: Props) {
    return props.deadline ? (
        <DeadlineDetails key={props.deadline.id} {...props} deadline={props.deadline} />
    ) : null;
}

function DeadlineDetails({
    deadline,
    eventLabel,
    caveat,
    canEdit,
    busy,
    onClose,
    onStatus,
    onOverride,
    onRemoveFromCalendar,
}: Props & { deadline: MatterDeadline }) {
    const formId = useId();
    const [changingDate, setChangingDate] = useState(false);
    const [overrideDate, setOverrideDate] = useState(deadline.dueDate);
    const [overrideReason, setOverrideReason] = useState(
        deadline.overrideReason ?? "",
    );
    const calendarLabel = calendarStateLabel(deadline);
    const working = busy !== null;

    const primaryAction = !canEdit
        ? undefined
        : deadline.status === "proposed"
          ? {
                label: busy === "verify" ? "Verifying..." : "Mark verified",
                disabled: working,
                onClick: () => onStatus("verified", "verify"),
            }
          : deadline.status === "dismissed"
            ? {
                  label: busy === "restore" ? "Restoring..." : "Restore",
                  disabled: working,
                  onClick: () => onStatus("proposed", "restore"),
              }
            : undefined;

    const secondaryAction = !canEdit
        ? undefined
        : deadline.status === "verified"
          ? {
                label: busy === "unverify" ? "Saving..." : "Mark unverified",
                disabled: working,
                onClick: () => onStatus("proposed", "unverify"),
            }
          : deadline.status === "proposed"
            ? {
                  label: busy === "dismiss" ? "Dismissing..." : "Dismiss",
                  variant: "secondary" as const,
                  disabled: working,
                  onClick: () => onStatus("dismissed", "dismiss"),
              }
            : undefined;

    return (
        <Modal
            open
            onClose={onClose}
            size="lg"
            breadcrumbs={["Deadlines", deadline.title]}
            cancelAction={{ label: "Close", onClick: onClose }}
            primaryAction={primaryAction}
            secondaryAction={secondaryAction}
        >
            <div className="flex flex-col gap-4 pb-2 text-sm text-gray-700">
                <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <dt className="text-xs font-medium text-gray-500">Due</dt>
                    <dd className="text-gray-900">
                        {formatDeadlineDate(deadline.dueDate)}
                        {deadline.overrideDate ? (
                            <span className="block text-xs text-gray-500">
                                Changed by hand from{" "}
                                {formatDeadlineDate(deadline.computedDate)}:{" "}
                                {deadline.overrideReason}
                            </span>
                        ) : null}
                    </dd>
                    <dt className="text-xs font-medium text-gray-500">Rule</dt>
                    <dd className="[overflow-wrap:anywhere]">{deadline.citation}</dd>
                    <dt className="text-xs font-medium text-gray-500">From</dt>
                    <dd className="[overflow-wrap:anywhere]">{eventLabel}</dd>
                    <dt className="text-xs font-medium text-gray-500">Status</dt>
                    <dd>
                        {DEADLINE_STATUS_LABEL[deadline.status]}
                        {deadline.needsVerification &&
                        deadline.status !== "verified" ? (
                            <span className="block text-xs text-amber-700">
                                Check this date against the rule before relying
                                on it.
                            </span>
                        ) : null}
                    </dd>
                    <dt className="text-xs font-medium text-gray-500">
                        Confidence
                    </dt>
                    <dd>{CONFIDENCE_LABEL[deadline.confidence]}</dd>
                    {calendarLabel ? (
                        <>
                            <dt className="text-xs font-medium text-gray-500">
                                Calendar
                            </dt>
                            <dd className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>{calendarLabel}</span>
                                <TextButtonUI
                                    loading={busy === "unsync"}
                                    disabled={working}
                                    onClick={onRemoveFromCalendar}
                                >
                                    Remove from calendar
                                </TextButtonUI>
                            </dd>
                        </>
                    ) : null}
                </dl>

                {deadline.note ? (
                    <p className="text-xs text-gray-600">{deadline.note}</p>
                ) : null}

                <section>
                    <h3 className="mb-2 text-xs font-medium text-gray-700">
                        How this date was worked out
                    </h3>
                    <ol className="flex list-decimal flex-col gap-1 pl-5 text-xs text-gray-600">
                        {deadline.explanation.map((step, index) => (
                            <li key={index} className="[overflow-wrap:anywhere]">
                                {step}
                            </li>
                        ))}
                    </ol>
                </section>

                {canEdit && deadline.status !== "dismissed" ? (
                    changingDate ? (
                        <form
                            id={formId}
                            className="flex flex-col gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                if (overrideReason.trim() && overrideDate)
                                    onOverride(overrideDate, overrideReason.trim());
                            }}
                        >
                            <div>
                                <FieldLabel htmlFor={`${formId}-date`}>
                                    New due date
                                </FieldLabel>
                                <FormTextInput
                                    id={`${formId}-date`}
                                    type="date"
                                    required
                                    value={overrideDate}
                                    onChange={(event) =>
                                        setOverrideDate(event.target.value)
                                    }
                                />
                            </div>
                            <div>
                                <FieldLabel htmlFor={`${formId}-reason`}>
                                    Why it changed
                                </FieldLabel>
                                <ModalTextarea
                                    id={`${formId}-reason`}
                                    required
                                    maxLength={1000}
                                    placeholder="For example, the court granted a 14-day extension on Mar 1."
                                    value={overrideReason}
                                    onChange={(event) =>
                                        setOverrideReason(event.target.value)
                                    }
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <TextButtonUI
                                    type="submit"
                                    loading={busy === "override"}
                                    disabled={
                                        working ||
                                        !overrideReason.trim() ||
                                        !overrideDate
                                    }
                                >
                                    Save date
                                </TextButtonUI>
                                <TextButtonUI
                                    disabled={working}
                                    onClick={() => setChangingDate(false)}
                                >
                                    Cancel
                                </TextButtonUI>
                            </div>
                            <p className="text-xs text-gray-500">
                                A verified deadline goes back to review when its
                                date changes.
                            </p>
                        </form>
                    ) : (
                        <div className="flex flex-wrap items-center gap-3">
                            <TextButtonUI
                                disabled={working}
                                onClick={() => setChangingDate(true)}
                            >
                                Change date
                            </TextButtonUI>
                            {deadline.overrideDate ? (
                                <TextButtonUI
                                    loading={busy === "clearOverride"}
                                    disabled={working}
                                    onClick={() => onOverride(null, "")}
                                >
                                    Use the computed date
                                </TextButtonUI>
                            ) : null}
                        </div>
                    )
                ) : null}

                {caveat ? (
                    <p className="text-xs text-gray-500">{caveat}</p>
                ) : null}
            </div>
        </Modal>
    );
}
