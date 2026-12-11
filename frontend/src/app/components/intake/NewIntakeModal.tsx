"use client";

import { useId, useState } from "react";
import { Modal } from "@/app/components/modals/Modal";
import { FieldLabel, FormTextInput } from "@/app/components/ui/form-field";
import type { IntakePartyInput } from "@/app/lib/mikeApi";
import { IntakePartiesEditor } from "./IntakePartiesEditor";

export interface NewIntakeValues {
    prospectName: string;
    prospectEmail: string;
    prospectPhone: string;
    matterType: string;
    parties: IntakePartyInput[];
}

interface Props {
    open: boolean;
    saving: boolean;
    onClose: () => void;
    onCreate: (values: NewIntakeValues) => void;
}

/**
 * Step one of an intake: who is involved. Nothing about what happened is
 * asked here, because the conflict check has to come back first.
 */
export function NewIntakeModal({ open, saving, onClose, onCreate }: Props) {
    const formId = useId();
    const [values, setValues] = useState<NewIntakeValues>({
        prospectName: "",
        prospectEmail: "",
        prospectPhone: "",
        matterType: "",
        parties: [{ name: "", role: "adverse" }],
    });
    const canSubmit = values.prospectName.trim().length > 0 && !saving;
    const set = (next: Partial<NewIntakeValues>) => setValues((v) => ({ ...v, ...next }));

    return (
        <Modal
            open={open}
            onClose={onClose}
            size="lg"
            breadcrumbs={["Client intake", "New intake"]}
            cancelAction={{ label: "Cancel", onClick: onClose, disabled: saving }}
            primaryAction={{
                label: saving ? "Checking for conflicts..." : "Check for conflicts",
                type: "submit",
                form: formId,
                disabled: !canSubmit,
            }}
        >
            <form
                id={formId}
                className="flex flex-col gap-4 pb-2"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (canSubmit)
                        onCreate({
                            ...values,
                            parties: values.parties.filter((p) => p.name.trim()),
                        });
                }}
            >
                <p className="text-sm text-gray-600">
                    Start with who is involved. The conflict check runs before
                    anyone hears what happened, so don&apos;t ask about the
                    matter yet.
                </p>
                <div>
                    <FieldLabel htmlFor={`${formId}-name`}>Prospective client</FieldLabel>
                    <FormTextInput
                        id={`${formId}-name`}
                        required
                        autoFocus
                        maxLength={200}
                        placeholder="Full name, or the company's legal name"
                        value={values.prospectName}
                        onChange={(event) => set({ prospectName: event.target.value })}
                    />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="min-w-0">
                        <FieldLabel htmlFor={`${formId}-email`}>Email (optional)</FieldLabel>
                        <FormTextInput
                            id={`${formId}-email`}
                            type="email"
                            maxLength={320}
                            value={values.prospectEmail}
                            onChange={(event) => set({ prospectEmail: event.target.value })}
                        />
                    </div>
                    <div className="min-w-0">
                        <FieldLabel htmlFor={`${formId}-phone`}>Phone (optional)</FieldLabel>
                        <FormTextInput
                            id={`${formId}-phone`}
                            type="tel"
                            maxLength={40}
                            value={values.prospectPhone}
                            onChange={(event) => set({ prospectPhone: event.target.value })}
                        />
                    </div>
                </div>
                <div>
                    <FieldLabel htmlFor={`${formId}-type`}>Type of matter (optional)</FieldLabel>
                    <FormTextInput
                        id={`${formId}-type`}
                        maxLength={120}
                        placeholder="For example: Landlord-tenant, Employment, Contract dispute"
                        value={values.matterType}
                        onChange={(event) => set({ matterType: event.target.value })}
                    />
                </div>
                <fieldset>
                    <legend className="mb-2 block text-sm font-medium text-gray-700">
                        Everyone else involved
                    </legend>
                    <p className="mb-2 text-xs text-gray-500">
                        The other side, their company or landlord, and anyone
                        else named. Each name is checked against the firm&apos;s
                        matters and earlier intakes.
                    </p>
                    <IntakePartiesEditor
                        idPrefix={formId}
                        parties={values.parties}
                        disabled={saving}
                        onChange={(parties) => set({ parties })}
                    />
                </fieldset>
            </form>
        </Modal>
    );
}
