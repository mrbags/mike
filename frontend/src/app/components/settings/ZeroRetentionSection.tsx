"use client";

import { useEffect, useState } from "react";
import { GlassCardUI, PillButtonUI, ToggleSwitchUI } from "@mike/ui";
import {
    getZeroRetentionProviders,
    setZeroRetentionProviders,
    type ZeroRetentionProviders,
} from "@/app/lib/mikeApi";
import { BRAND_NAME } from "@/app/lib/brand";
import { notifyError } from "@/app/lib/userFacingError";
import { SettingsHeading } from "./SettingsHeading";
import { SettingsRow } from "./SettingsRow";
import { SettingsDescription, SettingsLabel } from "./SettingsText";

/**
 * The AI providers a workspace has approved for privileged projects: the
 * caller's own list in Personal, an organization's in its workspace.
 */
export function ZeroRetentionSection({ workspace }: { workspace: string }) {
    const [state, setState] = useState<ZeroRetentionProviders | null>(null);
    const [loadError, setLoadError] = useState(false);
    const [loadVersion, setLoadVersion] = useState(0);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        (async () => {
            try {
                const next = await getZeroRetentionProviders(
                    workspace,
                    controller.signal,
                );
                if (!controller.signal.aborted) setState(next);
            } catch {
                if (!controller.signal.aborted) setLoadError(true);
            }
        })();
        return () => controller.abort();
    }, [workspace, loadVersion]);

    const change = async (id: string, approved: boolean) => {
        if (!state || saving) return;
        const previous = state;
        const providers = state.providers.map((provider) =>
            provider.id === id ? { ...provider, approved } : provider,
        );
        setState({ ...state, providers });
        setSaving(true);
        try {
            setState(
                await setZeroRetentionProviders(
                    workspace,
                    providers
                        .filter((provider) => provider.approved)
                        .map((provider) => provider.id),
                ),
            );
        } catch (error) {
            setState(previous);
            notifyError(error, { action: "change the approved providers" });
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="space-y-3" aria-labelledby="zero-retention-heading">
            <SettingsHeading id="zero-retention-heading">
                Privileged Projects
            </SettingsHeading>
            <SettingsDescription>
                A project marked privileged only uses models that run locally
                and the providers approved here. Approve a provider only if you
                have a zero-retention agreement with it: {BRAND_NAME} records
                your approval but cannot check the agreement.
            </SettingsDescription>
            <GlassCardUI>
                {state ? (
                    state.providers.map((provider) => (
                        <SettingsRow key={provider.id}>
                            <SettingsLabel>{provider.label}</SettingsLabel>
                            <ToggleSwitchUI
                                checked={provider.approved}
                                disabled={!state.can_edit || saving}
                                aria-label={`Approve ${provider.label} as zero-retention`}
                                onCheckedChange={(checked) =>
                                    void change(provider.id, checked)
                                }
                            >
                                {provider.approved ? "Approved" : "Not approved"}
                            </ToggleSwitchUI>
                        </SettingsRow>
                    ))
                ) : loadError ? (
                    <SettingsRow>
                        <p className="text-sm text-red-600" role="alert">
                            Could not load the approved providers.
                        </p>
                        <PillButtonUI
                            tone="white"
                            size="sm"
                            onClick={() => {
                                setLoadError(false);
                                setLoadVersion((version) => version + 1);
                            }}
                        >
                            Retry
                        </PillButtonUI>
                    </SettingsRow>
                ) : (
                    <div role="status" aria-label="Loading approved providers">
                        {Array.from({ length: 6 }, (_, index) => (
                            <SettingsRow key={index}>
                                <span className="h-4 w-40 animate-pulse rounded bg-gray-200" />
                                <span className="h-5 w-28 animate-pulse rounded bg-gray-200" />
                            </SettingsRow>
                        ))}
                    </div>
                )}
            </GlassCardUI>
        </section>
    );
}
