"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "@/app/components/modals/Modal";
import { AccessVisibilityField } from "@/app/components/modals/AccessVisibilityField";
import { FieldLabel } from "@/app/components/ui/form-field";
import type { ContentVisibility } from "@/app/components/shared/types";
import { cn } from "@/app/lib/utils";
import { loadPresetPlaybooks, type PresetPlaybook } from "./presetPlaybooks";

/**
 * Starts a playbook from a preset: a public reviewer checklist already
 * converted into rules. The playbook is an independent copy the user can
 * edit; the preset itself never changes.
 */
export function PresetPlaybookModal({
  open,
  organizationName,
  onClose,
  onCreate,
  load = loadPresetPlaybooks,
}: {
  open: boolean;
  /** The organization's name, or null in a personal workspace. */
  organizationName: string | null;
  onClose: () => void;
  /** Resolves false when creating failed; the caller has said why. */
  onCreate: (
    preset: PresetPlaybook,
    visibility: ContentVisibility,
  ) => Promise<boolean>;
  /** Replaced in tests. */
  load?: () => Promise<PresetPlaybook[]>;
}) {
  const [presets, setPresets] = useState<PresetPlaybook[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<ContentVisibility>("private");
  const [creating, setCreating] = useState(false);
  const legendId = useId();

  const fetchPresets = useCallback(() => {
    setLoadFailed(false);
    load().then(
      (loaded) => {
        setPresets(loaded);
        setSelectedId((current) => current ?? loaded[0]?.id ?? null);
      },
      () => setLoadFailed(true),
    );
  }, [load]);

  // Each opening starts on the first preset, as private.
  const [wasOpen, setWasOpen] = useState(false);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setSelectedId(presets?.[0]?.id ?? null);
      setVisibility("private");
    }
  }
  useEffect(() => {
    if (open && !presets) fetchPresets();
  }, [open, presets, fetchPresets]);

  const selected = presets?.find((preset) => preset.id === selectedId) ?? null;

  async function create() {
    if (!selected || creating) return;
    setCreating(true);
    try {
      await onCreate(selected, visibility);
    } finally {
      setCreating(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!creating) onClose();
      }}
      breadcrumbs={["Playbooks", "Start from a preset"]}
      primaryAction={{
        label: creating ? "Creating…" : "Create",
        icon: creating ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : undefined,
        onClick: () => void create(),
        disabled: !selected || creating,
      }}
      cancelAction={{ label: "Cancel", onClick: onClose, disabled: creating }}
    >
      <form
        data-modal-scroll="vertical"
        className="min-h-0 flex-1 space-y-6 overflow-y-auto pb-4"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <fieldset aria-labelledby={legendId} disabled={creating}>
          <FieldLabel as="span">
            <span id={legendId}>Preset</span>
          </FieldLabel>
          {loadFailed ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
              <span>Couldn’t load the presets.</span>
              <button
                type="button"
                onClick={fetchPresets}
                className="rounded-md font-medium text-gray-900 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              >
                Retry
              </button>
            </div>
          ) : !presets ? (
            <div className="flex flex-col gap-2" aria-hidden="true">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="space-y-2 rounded-xl px-3 py-2">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-gray-900/10" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-gray-900/5" />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {presets.map((preset) => (
                <PresetOption
                  key={preset.id}
                  preset={preset}
                  checked={preset.id === selectedId}
                  onSelect={() => setSelectedId(preset.id)}
                />
              ))}
            </div>
          )}
        </fieldset>
        <p className="text-xs text-gray-500">
          Presets are adapted from public reviewer checklists. They are legal
          information to check against the cited authorities, not legal advice.
          Each rule lists its authorities in its guidance, and you can edit the
          rules once the playbook is created.
        </p>
        {organizationName !== null && (
          <AccessVisibilityField
            visibility={visibility}
            onChange={setVisibility}
            organizationName={organizationName}
            resourceNoun="playbook"
            disabled={creating}
          />
        )}
      </form>
    </Modal>
  );
}

function PresetOption({
  preset,
  checked,
  onSelect,
}: {
  preset: PresetPlaybook;
  checked: boolean;
  onSelect: () => void;
}) {
  const detailId = useId();
  return (
    <div
      className={cn(
        "rounded-xl px-3 py-2 text-sm",
        "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-500/40",
        checked ? "bg-gray-900/5" : "hover:bg-gray-900/5",
      )}
    >
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="radio"
          name="preset-playbook"
          value={preset.id}
          checked={checked}
          onChange={onSelect}
          aria-describedby={detailId}
          className="mt-0.5 h-4 w-4 shrink-0 accent-gray-900"
        />
        <span className="min-w-0 break-words font-medium text-gray-900">
          {preset.title}
        </span>
      </label>
      <div
        id={detailId}
        className="ml-6 mt-0.5 space-y-0.5 text-xs text-gray-500"
      >
        <p className="break-words">{preset.coverage}</p>
        <p>
          {preset.ruleCount} rules · last reviewed {preset.lastReviewed}
        </p>
        <p className="break-words">
          By {preset.source.authors},{" "}
          <a
            href={preset.source.url}
            target="_blank"
            rel="noreferrer"
            className="underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            {preset.source.publisher}
          </a>
          ,{" "}
          <a
            href={preset.source.licenseUrl}
            target="_blank"
            rel="noreferrer"
            className="underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            {preset.source.license}
          </a>
        </p>
      </div>
    </div>
  );
}
