"use client";

import { useId, useState } from "react";
import { Modal } from "@/app/components/modals/Modal";
import { ModalSelect } from "@/app/components/modals/ModalSelect";
import { FieldLabel } from "@/app/components/ui/form-field";
import { BRAND_NAME } from "@/app/lib/brand";

interface Props {
    /** The project's documents that can be read and are not in the register. */
    documents: { id: string; filename: string }[];
    saving: boolean;
    onClose: () => void;
    onAdd: (documentId: string) => void;
}

export function AddContractModal({ documents, saving, onClose, onAdd }: Props) {
    const id = useId();
    const [documentId, setDocumentId] = useState("");
    return (
        <Modal
            open
            onClose={onClose}
            size="lg"
            breadcrumbs={["Obligations", "Add contract"]}
            cancelAction={{ label: "Cancel", onClick: onClose, disabled: saving }}
            primaryAction={{
                label: saving ? "Adding..." : "Read contract",
                disabled: !documentId || saving,
                onClick: () => onAdd(documentId),
            }}
        >
            <div className="flex flex-col gap-3 pb-2">
                <div>
                    <FieldLabel htmlFor={`${id}-document`}>Signed contract</FieldLabel>
                    <ModalSelect
                        id={`${id}-document`}
                        value={documentId}
                        options={documents.map((document) => ({
                            value: document.id,
                            label: document.filename,
                        }))}
                        placeholder="Choose a document from this project..."
                        disabled={documents.length === 0}
                        wrapLabels
                        onChange={setDocumentId}
                    />
                </div>
                <p className="text-xs text-gray-500">
                    {documents.length === 0
                        ? "Upload the contract as a PDF or Word file under Documents first."
                        : `${BRAND_NAME} reads the whole contract and lists what each party has to do and by when. A long contract can take a few minutes. You can leave this page while it works.`}
                </p>
            </div>
        </Modal>
    );
}
