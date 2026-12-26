"use client";

import { useId, useState } from "react";
import { Modal } from "@/app/components/modals/Modal";
import { ModalSelect } from "@/app/components/modals/ModalSelect";
import { FieldLabel, FormTextInput } from "@/app/components/ui/form-field";
import type {
    BusinessDayCalendar,
    ContractRegister,
    ContractTermsPayload,
} from "@/app/lib/mikeApi";

interface Props {
    register: ContractRegister;
    saving: boolean;
    onClose: () => void;
    onSave: (payload: ContractTermsPayload) => void;
}

const CALENDAR_OPTIONS: { value: BusinessDayCalendar; label: string }[] = [
    { value: "federal", label: "Monday to Friday, except US federal holidays" },
    { value: "weekdays", label: "Monday to Friday" },
];

function Quote({ children }: { children: string }) {
    return (
        <blockquote className="mt-1.5 text-xs text-gray-500 [overflow-wrap:anywhere]">
            &ldquo;{children}&rdquo;
        </blockquote>
    );
}

export function ContractTermsModal({ register, saving, onClose, onSave }: Props) {
    const formId = useId();
    const [title, setTitle] = useState(register.title);
    const [effectiveDate, setEffectiveDate] = useState(register.effectiveDate ?? "");
    const [expiryDate, setExpiryDate] = useState(register.expiryDate ?? "");
    const [events, setEvents] = useState<Record<string, string>>(() =>
        Object.fromEntries(register.events.map((event) => [event.name, event.date ?? ""])),
    );
    const [calendar, setCalendar] = useState(register.businessDayCalendar);
    const backwards = !!effectiveDate && !!expiryDate && expiryDate < effectiveDate;

    return (
        <Modal
            open
            onClose={onClose}
            size="lg"
            breadcrumbs={["Obligations", register.title, "Terms and events"]}
            cancelAction={{ label: "Cancel", onClick: onClose, disabled: saving }}
            primaryAction={{
                label: saving ? "Saving..." : "Save and recompute",
                type: "submit",
                form: formId,
                disabled: saving || !title.trim() || backwards,
            }}
        >
            <form
                id={formId}
                className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (saving || !title.trim() || backwards) return;
                    onSave({
                        title: title.trim(),
                        effectiveDate: effectiveDate || null,
                        expiryDate: expiryDate || null,
                        events: Object.fromEntries(
                            Object.entries(events).map(([name, date]) => [name, date || null]),
                        ),
                        businessDayCalendar: calendar,
                    });
                }}
            >
                <div>
                    <FieldLabel htmlFor={`${formId}-title`}>Contract</FieldLabel>
                    <FormTextInput
                        id={`${formId}-title`}
                        type="text"
                        required
                        maxLength={300}
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                    />
                </div>
                <div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="min-w-0">
                            <FieldLabel htmlFor={`${formId}-effective`}>
                                Effective date
                            </FieldLabel>
                            <FormTextInput
                                id={`${formId}-effective`}
                                type="date"
                                value={effectiveDate}
                                onChange={(event) => setEffectiveDate(event.target.value)}
                            />
                        </div>
                        <div className="min-w-0">
                            <FieldLabel htmlFor={`${formId}-expiry`}>
                                Last day of the term
                            </FieldLabel>
                            <FormTextInput
                                id={`${formId}-expiry`}
                                type="date"
                                value={expiryDate}
                                onChange={(event) => setExpiryDate(event.target.value)}
                            />
                        </div>
                    </div>
                    {backwards ? (
                        <p role="alert" className="mt-1.5 text-xs text-red-600">
                            The term ends before it starts.
                        </p>
                    ) : null}
                    {register.termQuote ? <Quote>{register.termQuote}</Quote> : null}
                </div>

                {register.events.length > 0 ? (
                    <fieldset className="flex flex-col gap-3">
                        <legend className="mb-1 text-xs font-medium text-gray-700">
                            Events that start a clock
                        </legend>
                        <p className="text-xs text-gray-500">
                            Leave an event blank until it happens.
                        </p>
                        {register.events.map((event, index) => (
                            <div key={event.name}>
                                <FieldLabel htmlFor={`${formId}-event-${index}`}>
                                    {event.label}
                                </FieldLabel>
                                <FormTextInput
                                    id={`${formId}-event-${index}`}
                                    type="date"
                                    value={events[event.name] ?? ""}
                                    onChange={(change) =>
                                        setEvents((current) => ({
                                            ...current,
                                            [event.name]: change.target.value,
                                        }))
                                    }
                                />
                            </div>
                        ))}
                    </fieldset>
                ) : null}

                {register.usesBusinessDays ? (
                    <div>
                        <FieldLabel htmlFor={`${formId}-calendar`}>Business days</FieldLabel>
                        <ModalSelect
                            id={`${formId}-calendar`}
                            value={calendar}
                            options={CALENDAR_OPTIONS}
                            wrapLabels
                            onChange={(value) => setCalendar(value as BusinessDayCalendar)}
                        />
                        {register.businessDayQuote ? (
                            <Quote>{register.businessDayQuote}</Quote>
                        ) : (
                            <p className="mt-1.5 text-xs text-gray-500">
                                The contract does not define business days.
                            </p>
                        )}
                    </div>
                ) : null}

                {register.noticeQuote ? (
                    <div>
                        <p className="text-xs font-medium text-gray-700">
                            How notice is given
                        </p>
                        <Quote>{register.noticeQuote}</Quote>
                    </div>
                ) : null}

                <p className="text-xs text-gray-500">
                    An obligation whose date moves goes back to Needs review.
                </p>
            </form>
        </Modal>
    );
}
