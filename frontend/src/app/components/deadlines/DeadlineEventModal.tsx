"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Modal } from "@/app/components/modals/Modal";
import { ModalSelect } from "@/app/components/modals/ModalSelect";
import { FieldLabel, FormTextInput } from "@/app/components/ui/form-field";
import {
    SkeletonLine,
    TABLE_CHECKBOX_CLASS,
} from "@/app/components/shared/TablePrimitive";
import {
    previewMatterDeadlines,
    type ComputedDeadlinePreview,
    type DeadlineRuleSetSummary,
    type DeadlineServiceMethod,
    type DeadlineTriggerFacts,
    type DeadlineTriggerPayload,
    type MatterDeadlineTrigger,
} from "@/app/lib/mikeApi";
import {
    SERVICE_METHOD_LABEL,
    TRIGGER_FACT_LABEL,
    formatDeadlineDate,
    localToday,
} from "@/app/lib/deadlines";
import { isAbortError, reportFault } from "@/app/lib/userFacingError";
import { useDebouncedValue } from "@/app/hooks/useDebouncedValue";

/** The "Not sure" choice: the server then flags each service-based date. */
const UNKNOWN_SERVICE = "unknown";

interface Props {
    open: boolean;
    projectId: string;
    ruleSets: DeadlineRuleSetSummary[];
    /** The event being edited; omit to add a new one. */
    editing?: MatterDeadlineTrigger | null;
    /** Rule set to start a new event on, such as the matter's last one. */
    defaultRuleSetId?: string | null;
    saving: boolean;
    onClose: () => void;
    onSave: (payload: DeadlineTriggerPayload) => void;
}

export function DeadlineEventModal(props: Props) {
    // Mount the form only while open so each opening starts from the event
    // (or a blank one) without syncing state in an effect.
    return props.open ? <DeadlineEventForm {...props} /> : null;
}

function DeadlineEventForm({
    open,
    projectId,
    ruleSets,
    editing,
    defaultRuleSetId,
    saving,
    onClose,
    onSave,
}: Props) {
    const formId = useId();
    const initialRuleSet =
        ruleSets.find((set) => set.id === (editing?.ruleSetId ?? defaultRuleSetId)) ??
        ruleSets[0];
    const [ruleSetId, setRuleSetId] = useState(initialRuleSet?.id ?? "");
    const [triggerId, setTriggerId] = useState(editing?.triggerId ?? "");
    const [triggerDate, setTriggerDate] = useState(
        editing?.triggerDate ?? localToday(),
    );
    const [serviceMethod, setServiceMethod] = useState<string>(
        editing ? (editing.serviceMethod ?? UNKNOWN_SERVICE) : "electronic",
    );
    const [facts, setFacts] = useState<DeadlineTriggerFacts>(
        editing?.facts ?? {},
    );
    const [label, setLabel] = useState(editing?.label ?? "");

    const ruleSet = ruleSets.find((set) => set.id === ruleSetId) ?? null;
    const trigger =
        ruleSet?.triggers.find((candidate) => candidate.id === triggerId) ??
        null;

    const payload = useMemo<DeadlineTriggerPayload | null>(() => {
        if (!ruleSet || !trigger || !/^\d{4}-\d{2}-\d{2}$/.test(triggerDate))
            return null;
        const relevantFacts: DeadlineTriggerFacts = {};
        for (const key of trigger.facts) relevantFacts[key] = !!facts[key];
        return {
            ruleSetId: ruleSet.id,
            triggerId: trigger.id,
            triggerDate,
            serviceMethod:
                trigger.asksServiceMethod && serviceMethod !== UNKNOWN_SERVICE
                    ? (serviceMethod as DeadlineServiceMethod)
                    : null,
            facts: relevantFacts,
            label: label.trim() || null,
        };
    }, [ruleSet, trigger, triggerDate, serviceMethod, facts, label]);

    const previewKey = payload
        ? JSON.stringify({ ...payload, label: null })
        : null;
    const debouncedKey = useDebouncedValue(previewKey, 300);
    const [preview, setPreview] = useState<{
        key: string;
        deadlines: ComputedDeadlinePreview[] | null;
        error: string | null;
    } | null>(null);

    useEffect(() => {
        if (!debouncedKey) return;
        const controller = new AbortController();
        previewMatterDeadlines(
            projectId,
            JSON.parse(debouncedKey) as DeadlineTriggerPayload,
            controller.signal,
        )
            .then((deadlines) =>
                setPreview({ key: debouncedKey, deadlines, error: null }),
            )
            .catch((error: unknown) => {
                if (isAbortError(error)) return;
                setPreview({
                    key: debouncedKey,
                    deadlines: null,
                    error: reportFault(error, {
                        action: "work out the deadlines",
                        operation: "deadlines.preview",
                    }).message,
                });
            });
        return () => controller.abort();
    }, [debouncedKey, projectId]);

    const currentPreview =
        preview && preview.key === previewKey ? preview : null;

    const ruleSetOptions = ruleSets.map((set) => ({
        value: set.id,
        label: set.name,
    }));
    const triggerOptions = (ruleSet?.triggers ?? []).map((candidate) => ({
        value: candidate.id,
        label: candidate.label,
    }));
    const serviceOptions = [
        ...(ruleSet?.serviceMethods ?? []).map((method) => ({
            value: method,
            label: SERVICE_METHOD_LABEL[method],
        })),
        { value: UNKNOWN_SERVICE, label: "Not sure yet" },
    ];

    const title = editing ? "Edit event" : "Add event";

    return (
        <Modal
            open={open}
            onClose={onClose}
            size="lg"
            breadcrumbs={["Deadlines", title]}
            cancelAction={{ label: "Cancel", onClick: onClose, disabled: saving }}
            primaryAction={{
                label: saving
                    ? "Saving..."
                    : editing
                      ? "Save and recompute"
                      : "Add deadlines",
                type: "submit",
                form: formId,
                disabled: !payload || saving,
            }}
        >
            <form
                id={formId}
                className="flex flex-col gap-4 pb-2"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (payload && !saving) onSave(payload);
                }}
            >
                <div>
                    <FieldLabel htmlFor={`${formId}-rules`}>Court rules</FieldLabel>
                    <ModalSelect
                        id={`${formId}-rules`}
                        value={ruleSetId}
                        options={ruleSetOptions}
                        disabled={!!editing}
                        wrapLabels
                        onChange={(next) => {
                            setRuleSetId(next);
                            setTriggerId("");
                        }}
                    />
                    {editing ? (
                        <p className="mt-1.5 text-xs text-gray-500">
                            To use other rules or another event, delete this
                            event and add a new one.
                        </p>
                    ) : null}
                </div>

                <div>
                    <FieldLabel htmlFor={`${formId}-trigger`}>
                        What happened
                    </FieldLabel>
                    <ModalSelect
                        id={`${formId}-trigger`}
                        value={triggerId}
                        options={triggerOptions}
                        placeholder="Choose the triggering event..."
                        disabled={!!editing || !ruleSet}
                        wrapLabels
                        onChange={setTriggerId}
                    />
                    {trigger ? (
                        <p className="mt-1.5 text-xs text-gray-500">
                            {trigger.help}
                        </p>
                    ) : null}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="min-w-0">
                        <FieldLabel htmlFor={`${formId}-date`}>Date</FieldLabel>
                        <FormTextInput
                            id={`${formId}-date`}
                            type="date"
                            required
                            value={triggerDate}
                            onChange={(event) =>
                                setTriggerDate(event.target.value)
                            }
                        />
                    </div>
                    {trigger?.asksServiceMethod ? (
                        <div className="min-w-0">
                            <FieldLabel htmlFor={`${formId}-service`}>
                                How it was served
                            </FieldLabel>
                            <ModalSelect
                                id={`${formId}-service`}
                                value={serviceMethod}
                                options={serviceOptions}
                                wrapLabels
                                onChange={setServiceMethod}
                            />
                        </div>
                    ) : null}
                </div>

                {trigger && trigger.facts.length > 0 ? (
                    <fieldset className="flex flex-col gap-2">
                        <legend className="mb-2 block text-xs font-medium text-gray-700">
                            About this case
                        </legend>
                        {trigger.facts.map((fact) => (
                            <label
                                key={fact}
                                className="flex items-start gap-2 text-xs text-gray-700"
                            >
                                <input
                                    type="checkbox"
                                    className={`${TABLE_CHECKBOX_CLASS} mt-0.5`}
                                    checked={!!facts[fact]}
                                    onChange={(event) =>
                                        setFacts((current) => ({
                                            ...current,
                                            [fact]: event.target.checked,
                                        }))
                                    }
                                />
                                <span className="min-w-0">
                                    {TRIGGER_FACT_LABEL[fact]}
                                </span>
                            </label>
                        ))}
                    </fieldset>
                ) : null}

                <div>
                    <FieldLabel htmlFor={`${formId}-label`}>
                        Label (optional)
                    </FieldLabel>
                    <FormTextInput
                        id={`${formId}-label`}
                        type="text"
                        maxLength={200}
                        placeholder="For example, Complaint served on Acme Corp."
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                    />
                </div>

                <section aria-live="polite" aria-label="Deadlines this event sets">
                    <p className="mb-2 block text-xs font-medium text-gray-700">
                        Deadlines this event sets
                    </p>
                    {!payload ? (
                        <p className="text-xs text-gray-500">
                            Choose the event and its date to see the deadlines.
                        </p>
                    ) : currentPreview?.error ? (
                        <p className="text-xs text-red-600">
                            {currentPreview.error}
                        </p>
                    ) : !currentPreview?.deadlines ? (
                        <ul className="flex flex-col gap-2" aria-busy="true">
                            {[0, 1].map((row) => (
                                <li key={row} className="flex gap-3">
                                    <SkeletonLine className="w-28" />
                                    <SkeletonLine className="w-48" />
                                </li>
                            ))}
                        </ul>
                    ) : currentPreview.deadlines.length === 0 ? (
                        <p className="text-xs text-gray-500">
                            No deadlines apply to this event with these facts.
                        </p>
                    ) : (
                        <ul className="flex flex-col gap-2">
                            {currentPreview.deadlines.map((deadline) => (
                                <li
                                    key={deadline.ruleId}
                                    className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs"
                                >
                                    <span className="w-32 shrink-0 font-medium text-gray-900">
                                        {formatDeadlineDate(deadline.dueDate)}
                                    </span>
                                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                        <span className="text-gray-800">
                                            {deadline.title}
                                        </span>
                                        <span className="block text-gray-500">
                                            {deadline.citation}
                                            {deadline.needsVerification
                                                ? ". Check this one against the rule."
                                                : ""}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {ruleSet ? (
                    <p className="text-xs text-gray-500">
                        {ruleSet.caveat} Rules checked as of{" "}
                        {formatDeadlineDate(ruleSet.verifiedAsOf)}.
                    </p>
                ) : null}
            </form>
        </Modal>
    );
}
