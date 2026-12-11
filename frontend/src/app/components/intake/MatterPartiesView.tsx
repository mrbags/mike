"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Users, X } from "lucide-react";
import { PillButtonUI, TextButtonUI } from "@mike/ui";
import { EmptyState } from "@/app/components/ui/empty-state";
import { FormTextInput } from "@/app/components/ui/form-field";
import { ModalSelect } from "@/app/components/modals/ModalSelect";
import { SkeletonLine } from "@/app/components/shared/TablePrimitive";
import { ProjectSectionToolbar } from "@/app/components/projects/ProjectWorkspace";
import {
    addMatterParty,
    listMatterParties,
    removeMatterParty,
    type MatterParty,
    type MatterPartyRole,
} from "@/app/lib/mikeApi";
import { MATTER_PARTY_ROLE_LABEL } from "@/app/lib/intake";
import { isAbortError, notifyError, reportFault } from "@/app/lib/userFacingError";

const ROLE_OPTIONS = (Object.keys(MATTER_PARTY_ROLE_LABEL) as MatterPartyRole[]).map(
    (role) => ({ value: role, label: MATTER_PARTY_ROLE_LABEL[role] }),
);

type LoadState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; parties: MatterParty[]; canEdit: boolean };

/** A matter's parties. New client intakes are conflict-checked against them. */
export function MatterPartiesView({ projectId, search }: { projectId: string; search: string }) {
    const formId = useId();
    const [state, setState] = useState<LoadState>({ status: "loading" });
    const [reload, setReload] = useState(0);
    const [name, setName] = useState("");
    const [role, setRole] = useState<MatterPartyRole>("adverse");
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        listMatterParties(projectId, controller.signal)
            .then((data) => setState({ status: "ready", ...data }))
            .catch((error: unknown) => {
                if (isAbortError(error)) return;
                setState({
                    status: "error",
                    message: reportFault(error, {
                        action: "load this matter's parties",
                        operation: "matter_parties.list",
                    }).message,
                });
            });
        return () => controller.abort();
    }, [projectId, reload]);

    const parties = useMemo(() => {
        if (state.status !== "ready") return [];
        const needle = search.trim().toLowerCase();
        return state.parties.filter((p) => !needle || p.name.toLowerCase().includes(needle));
    }, [state, search]);

    async function add() {
        if (state.status !== "ready" || !name.trim()) return;
        setAdding(true);
        try {
            const party = await addMatterParty(projectId, { name, role });
            setState({ ...state, parties: [...state.parties, party] });
            setName("");
        } catch (error) {
            notifyError(error, { action: "add the party", operation: "matter_parties.add" });
        } finally {
            setAdding(false);
        }
    }

    async function remove(party: MatterParty) {
        if (state.status !== "ready") return;
        setRemoving(party.id);
        try {
            await removeMatterParty(projectId, party.id);
            setState({ ...state, parties: state.parties.filter((p) => p.id !== party.id) });
        } catch (error) {
            notifyError(error, { action: "remove the party", operation: "matter_parties.remove" });
        } finally {
            setRemoving(null);
        }
    }

    return (
        <>
            <ProjectSectionToolbar />
            <div className="mx-3 mb-3 flex min-h-0 flex-1 flex-col gap-4 overflow-auto">
                <p className="px-1 text-sm text-gray-600">
                    Everyone on this matter. New client intakes are checked
                    against these names for conflicts.
                </p>
                {state.status === "loading" ? (
                    <ul className="flex flex-col gap-2 px-1" aria-busy="true">
                        {[0, 1, 2].map((row) => (
                            <li key={row} className="flex gap-4">
                                <SkeletonLine className="w-48" />
                                <SkeletonLine className="w-24" />
                            </li>
                        ))}
                    </ul>
                ) : state.status === "error" ? (
                    <div className="py-24">
                        <EmptyState
                            tone="error"
                            title="Parties didn't load"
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
                    <>
                        {state.canEdit ? (
                            <form
                                className="flex flex-wrap items-center gap-2 px-1"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    void add();
                                }}
                            >
                                <FormTextInput
                                    id={`${formId}-name`}
                                    aria-label="Party name"
                                    className="min-w-0 flex-1 basis-56"
                                    placeholder="Name of a person or company"
                                    maxLength={200}
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                />
                                <div className="basis-52">
                                    <ModalSelect
                                        id={`${formId}-role`}
                                        aria-label="Party role"
                                        value={role}
                                        options={ROLE_OPTIONS}
                                        onChange={(next) => setRole(next as MatterPartyRole)}
                                    />
                                </div>
                                <PillButtonUI
                                    tone="black"
                                    type="submit"
                                    disabled={!name.trim()}
                                    loading={adding}
                                >
                                    Add party
                                </PillButtonUI>
                            </form>
                        ) : null}
                        {parties.length === 0 ? (
                            <div className="mx-auto w-full max-w-sm py-16">
                                <EmptyState
                                    icon={<Users className="text-gray-400" />}
                                    title={search ? "No matching parties" : "No parties yet"}
                                    description={
                                        search
                                            ? "Try another name."
                                            : "Add the client, the other side and anyone else involved."
                                    }
                                />
                            </div>
                        ) : (
                            <ul className="flex flex-col gap-1 px-1" aria-label="Matter parties">
                                {parties.map((party) => (
                                    <li
                                        key={party.id}
                                        className="flex flex-wrap items-center justify-between gap-2 py-1 text-sm"
                                    >
                                        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                            <span className="text-gray-900">{party.name}</span>
                                            <span className="text-gray-500">
                                                {" "}· {MATTER_PARTY_ROLE_LABEL[party.role]}
                                            </span>
                                        </span>
                                        {state.canEdit ? (
                                            <button
                                                type="button"
                                                aria-label={`Remove ${party.name}`}
                                                disabled={removing === party.id}
                                                className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                                                onClick={() => void remove(party)}
                                            >
                                                <X className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                        ) : null}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                )}
            </div>
        </>
    );
}
