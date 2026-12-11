"use client";

import { Plus, X } from "lucide-react";
import { TextButtonUI } from "@mike/ui";
import { FormTextInput } from "@/app/components/ui/form-field";
import type { IntakePartyInput, IntakePartyRole } from "@/app/lib/mikeApi";
import { PARTY_ROLE_LABEL } from "@/app/lib/intake";
import { ModalSelect } from "@/app/components/modals/ModalSelect";

const ROLE_OPTIONS = (["adverse", "related"] as const).map((role) => ({
    value: role,
    label: PARTY_ROLE_LABEL[role],
}));

interface Props {
    idPrefix: string;
    parties: IntakePartyInput[];
    onChange: (parties: IntakePartyInput[]) => void;
    disabled?: boolean;
}

/** The other people and companies involved, entered before the story. */
export function IntakePartiesEditor({ idPrefix, parties, onChange, disabled }: Props) {
    function update(index: number, next: Partial<IntakePartyInput>) {
        onChange(parties.map((party, i) => (i === index ? { ...party, ...next } : party)));
    }
    return (
        <div className="flex flex-col gap-2">
            {parties.map((party, index) => (
                <div key={index} className="flex flex-wrap items-center gap-2">
                    <FormTextInput
                        id={`${idPrefix}-party-${index}`}
                        aria-label={`Name of person or company ${index + 1}`}
                        className="min-w-0 flex-1 basis-48"
                        placeholder="Name of a person or company"
                        value={party.name}
                        maxLength={200}
                        disabled={disabled}
                        onChange={(event) => update(index, { name: event.target.value })}
                    />
                    <div className="basis-52">
                        <ModalSelect
                            id={`${idPrefix}-party-role-${index}`}
                            aria-label={`Role of person or company ${index + 1}`}
                            value={party.role}
                            options={ROLE_OPTIONS}
                            disabled={disabled}
                            onChange={(role) =>
                                update(index, { role: role as IntakePartyRole })
                            }
                        />
                    </div>
                    <button
                        type="button"
                        aria-label={`Remove ${party.name || `person or company ${index + 1}`}`}
                        disabled={disabled}
                        className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                        onClick={() => onChange(parties.filter((_, i) => i !== index))}
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
            ))}
            <div>
                <TextButtonUI
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange([...parties, { name: "", role: "adverse" }])}
                >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add a person or company
                </TextButtonUI>
            </div>
        </div>
    );
}
