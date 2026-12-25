"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { GlassIconButtonUI } from "@mike/ui";
import { Modal } from "@/app/components/modals/Modal";
import { ModalSelect } from "@/app/components/modals/ModalSelect";
import { FieldLabel, FormTextInput } from "@/app/components/ui/form-field";
import { TABLE_CHECKBOX_CLASS } from "@/app/components/shared/TablePrimitive";
import type { Document } from "@/app/components/shared/types";
import {
    checkExhibitBinder,
    createExhibitBinder,
    type ExhibitBinderCheck,
    type ExhibitBinderFinding,
} from "@/app/lib/mikeApi";
import {
    LABEL_STYLE_OPTIONS,
    STAMP_POSITION_OPTIONS,
    binderRequest,
    exhibitRow,
    moveRow,
    rowLabel,
    stampPreview,
    type ExhibitBinderDraft,
    type ExhibitLabelStyle,
    type ExhibitRow,
} from "@/app/lib/exhibitBinder";
import { isAbortError, notifyError, notifySuccess } from "@/app/lib/userFacingError";
import { cn } from "@/app/lib/utils";

interface Props {
    open: boolean;
    projectId: string;
    /** The project's documents, for adding one more exhibit. */
    documents: Document[];
    draft: ExhibitBinderDraft;
    onDraftChange: (draft: ExhibitBinderDraft) => void;
    onClose: () => void;
    /** The binder is saved to the project; reload its documents. */
    onBuilt: () => Promise<void>;
}

function Finding({ finding }: { finding: ExhibitBinderFinding }) {
    const error = finding.severity === "error";
    return (
        <li className={cn("[overflow-wrap:anywhere]", error ? "text-red-600" : "text-amber-700")}>
            <span className="font-medium">{error ? "Fix: " : "Check: "}</span>
            {finding.message}
        </li>
    );
}

export function ExhibitBinderModal({
    open,
    projectId,
    documents,
    draft,
    onDraftChange,
    onClose,
    onBuilt,
}: Props) {
    const formId = useId();
    const [busy, setBusy] = useState<"checking" | "building" | null>(null);
    // A result belongs to the exact request it was run on: any edit retires it.
    const [checked, setChecked] = useState<{ key: string; result: ExhibitBinderCheck } | null>(null);
    const checkRef = useRef<AbortController | null>(null);
    useEffect(() => () => checkRef.current?.abort(), []);

    const request = binderRequest(draft);
    const requestKey = JSON.stringify(request);
    const result = checked?.key === requestKey ? checked.result : null;
    const errors = result?.findings.filter((finding) => finding.severity === "error").length ?? 0;
    const ready = !!result && errors === 0;
    const complete =
        !!request.title &&
        request.exhibits.length > 0 &&
        request.exhibits.every((exhibit) => exhibit.label && exhibit.title);

    const update = (patch: Partial<ExhibitBinderDraft>) => onDraftChange({ ...draft, ...patch });
    const updateRow = (key: string, patch: Partial<ExhibitRow>) =>
        update({ rows: draft.rows.map((row) => (row.key === key ? { ...row, ...patch } : row)) });

    async function check() {
        const controller = new AbortController();
        checkRef.current = controller;
        setBusy("checking");
        try {
            const next = await checkExhibitBinder(projectId, request, controller.signal);
            setChecked({ key: requestKey, result: next });
        } catch (error) {
            if (isAbortError(error)) return;
            notifyError(error, { action: "check the exhibits" });
        } finally {
            setBusy(null);
        }
    }

    async function build() {
        setBusy("building");
        try {
            const binder = await createExhibitBinder(projectId, request);
            notifySuccess(`${binder.filename} saved to this project (${binder.pageCount} pages)`);
            onClose();
        } catch (error) {
            notifyError(error, { action: "build the binder" });
            return;
        } finally {
            setBusy(null);
        }
        await onBuilt().catch((error: unknown) =>
            notifyError(error, { action: "refresh the project's documents" }),
        );
    }

    function close() {
        checkRef.current?.abort();
        onClose();
    }

    const textField = (
        name: "title" | "court" | "caseCaption" | "caseNumber",
        label: string,
        maxLength: number,
        placeholder?: string,
    ) => (
        <div className="min-w-0">
            <FieldLabel htmlFor={`${formId}-${name}`}>{label}</FieldLabel>
            <FormTextInput
                id={`${formId}-${name}`}
                type="text"
                maxLength={maxLength}
                placeholder={placeholder}
                value={draft[name]}
                onChange={(event) => update({ [name]: event.target.value })}
            />
        </div>
    );

    const summary = !result
        ? null
        : errors > 0
          ? `${errors} ${errors === 1 ? "problem" : "problems"} to fix before the binder can be built.`
          : `Ready: ${result.pageCount} numbered ${result.pageCount === 1 ? "page" : "pages"} plus the index.${
                result.findings.length ? " Read the notes marked Check first." : ""
            }`;
    const wholeBinder = result?.findings.filter((finding) => finding.exhibit === null) ?? [];

    return (
        <Modal
            open={open}
            onClose={close}
            size="xl"
            className="h-[min(760px,calc(100vh-2rem))]"
            breadcrumbs={["Documents", "Exhibit binder"]}
            footerStatus={
                <span role="status" className="text-xs text-gray-700">
                    {summary}
                </span>
            }
            cancelAction={{ label: "Close", onClick: close, disabled: busy === "building" }}
            primaryAction={{
                label: (
                    <span className="whitespace-nowrap">
                        {busy === "checking" ? "Checking files..."
                            : busy === "building" ? "Building..."
                            : ready ? "Build binder"
                            : "Check files"}
                    </span>
                ),
                type: "submit",
                form: formId,
                disabled: !complete || busy !== null,
            }}
        >
            <form
                id={formId}
                data-modal-scroll="vertical"
                className="min-h-0 flex-1 overflow-y-auto"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (complete && !busy) void (ready ? build() : check());
                }}
            >
                <fieldset disabled={busy !== null} className="flex min-w-0 flex-col gap-5 pb-2">
                    <legend className="sr-only">Exhibit binder</legend>
                    {wholeBinder.length > 0 && (
                        <ul className="flex flex-col gap-1 text-xs">
                            {wholeBinder.map((finding) => (
                                <Finding key={finding.message} finding={finding} />
                            ))}
                        </ul>
                    )}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {textField("title", "Binder title", 200)}
                        {textField("caseCaption", "Case name (optional)", 300, "Smith v. Jones")}
                        {textField("court", "Court (optional)", 200, "Wake County Superior Court")}
                        {textField("caseNumber", "Case number (optional)", 100, "26 CVS 1234")}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="min-w-0">
                            <FieldLabel htmlFor={`${formId}-style`}>Exhibit labels</FieldLabel>
                            <ModalSelect
                                id={`${formId}-style`}
                                value={draft.labelStyle}
                                options={LABEL_STYLE_OPTIONS}
                                disabled={busy !== null}
                                wrapLabels
                                onChange={(value) => update({ labelStyle: value as ExhibitLabelStyle })}
                            />
                        </div>
                        <div className="min-w-0">
                            <FieldLabel htmlFor={`${formId}-prefix`}>Page number prefix</FieldLabel>
                            <FormTextInput
                                id={`${formId}-prefix`}
                                type="text"
                                maxLength={20}
                                placeholder="SMITH"
                                aria-describedby={`${formId}-stamp`}
                                value={draft.stampPrefix}
                                onChange={(event) => update({ stampPrefix: event.target.value })}
                            />
                        </div>
                        <div className="min-w-0">
                            <FieldLabel htmlFor={`${formId}-start`}>First page number</FieldLabel>
                            <FormTextInput
                                id={`${formId}-start`}
                                type="number"
                                min={1}
                                max={99999}
                                step={1}
                                value={draft.startPage}
                                onChange={(event) => update({ startPage: event.target.value })}
                            />
                        </div>
                        <div className="min-w-0">
                            <FieldLabel htmlFor={`${formId}-position`}>Page number position</FieldLabel>
                            <ModalSelect
                                id={`${formId}-position`}
                                value={draft.stampPosition}
                                options={STAMP_POSITION_OPTIONS}
                                disabled={busy !== null}
                                wrapLabels
                                onChange={(value) =>
                                    update({ stampPosition: value as ExhibitBinderDraft["stampPosition"] })
                                }
                            />
                        </div>
                    </div>
                    <div className="flex flex-col gap-2 text-xs text-gray-500">
                        <p id={`${formId}-stamp`} className="[overflow-wrap:anywhere]">
                            The first page will be stamped {stampPreview(draft)}. The index in front is not numbered.
                        </p>
                        <label className="flex items-start gap-2 text-gray-700">
                            <input
                                type="checkbox"
                                className={`${TABLE_CHECKBOX_CLASS} mt-0.5`}
                                checked={draft.exhibitSheets}
                                onChange={(event) => update({ exhibitSheets: event.target.checked })}
                            />
                            Put a title page in front of each exhibit
                        </label>
                    </div>

                    <section aria-label="Exhibits" className="flex flex-col gap-3">
                        <p className="text-sm font-medium text-gray-700">
                            Exhibits{draft.rows.length ? ` (${draft.rows.length})` : ""}
                        </p>
                        {draft.rows.length === 0 && (
                            <p className="text-xs text-gray-500">
                                Add documents below. You can also close this, select documents in the
                                table, and open it again.
                            </p>
                        )}
                        <ol className="flex flex-col gap-3">
                            {draft.rows.map((row, index) => {
                                const label = rowLabel(draft, index);
                                const findings =
                                    result?.findings.filter((finding) => finding.exhibit === label.trim()) ?? [];
                                return (
                                    <li
                                        key={row.key}
                                        aria-label={`Exhibit ${label}`}
                                        className="flex flex-col gap-2 rounded-xl border border-gray-200 p-3"
                                    >
                                        <div className="flex items-start gap-2">
                                            <p className="min-w-0 flex-1 pt-1 text-xs text-gray-500 [overflow-wrap:anywhere]">
                                                {row.filename}
                                            </p>
                                            <GlassIconButtonUI
                                                aria-label={`Move exhibit ${label} up`}
                                                className="disabled:opacity-40"
                                                disabled={index === 0}
                                                onClick={() => update({ rows: moveRow(draft.rows, index, -1) })}
                                            >
                                                <ArrowUp className="h-3.5 w-3.5" />
                                            </GlassIconButtonUI>
                                            <GlassIconButtonUI
                                                aria-label={`Move exhibit ${label} down`}
                                                className="disabled:opacity-40"
                                                disabled={index === draft.rows.length - 1}
                                                onClick={() => update({ rows: moveRow(draft.rows, index, 1) })}
                                            >
                                                <ArrowDown className="h-3.5 w-3.5" />
                                            </GlassIconButtonUI>
                                            <GlassIconButtonUI
                                                aria-label={`Remove exhibit ${label}`}
                                                onClick={() =>
                                                    update({ rows: draft.rows.filter((other) => other.key !== row.key) })
                                                }
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </GlassIconButtonUI>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[5.5rem_minmax(0,1fr)_9rem_7rem]">
                                            <FormTextInput
                                                aria-label={`Label of exhibit ${index + 1}`}
                                                className="order-1"
                                                maxLength={12}
                                                value={label}
                                                onChange={(event) => updateRow(row.key, { label: event.target.value })}
                                                onBlur={() => {
                                                    // Cleared: follow the label style again.
                                                    if (row.label?.trim() === "") updateRow(row.key, { label: null });
                                                }}
                                            />
                                            <FormTextInput
                                                aria-label={`Description of exhibit ${label}`}
                                                className="order-3 col-span-2 sm:order-2 sm:col-span-1"
                                                maxLength={300}
                                                placeholder="Description"
                                                value={row.title}
                                                onChange={(event) => updateRow(row.key, { title: event.target.value })}
                                            />
                                            <FormTextInput
                                                aria-label={`Date of exhibit ${label}`}
                                                className="order-4 sm:order-3"
                                                maxLength={40}
                                                placeholder="Date"
                                                value={row.date}
                                                onChange={(event) => updateRow(row.key, { date: event.target.value })}
                                            />
                                            <FormTextInput
                                                aria-label={`Pages of exhibit ${label}`}
                                                className="order-2 sm:order-4"
                                                maxLength={100}
                                                placeholder="All pages"
                                                title="Leave empty for all pages, or write them like 1-3, 7"
                                                value={row.pages}
                                                onChange={(event) => updateRow(row.key, { pages: event.target.value })}
                                            />
                                        </div>
                                        {findings.length > 0 && (
                                            <ul className="flex flex-col gap-1 text-xs">
                                                {findings.map((finding) => (
                                                    <Finding key={finding.message} finding={finding} />
                                                ))}
                                            </ul>
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                        <ModalSelect
                            id={`${formId}-add`}
                            aria-label="Add a document"
                            value=""
                            placeholder={documents.length ? "Add a document..." : "This project has no documents"}
                            options={documents.map((document) => ({
                                value: document.id,
                                label: document.filename,
                            }))}
                            disabled={busy !== null || documents.length === 0}
                            wrapLabels
                            onChange={(id) => {
                                const document = documents.find((candidate) => candidate.id === id);
                                if (document) update({ rows: [...draft.rows, exhibitRow(document)] });
                            }}
                        />
                    </section>
                </fieldset>
            </form>
        </Modal>
    );
}
