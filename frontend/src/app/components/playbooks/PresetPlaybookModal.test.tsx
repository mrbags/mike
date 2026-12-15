import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PresetPlaybookModal } from "./PresetPlaybookModal";
import { loadPresetPlaybooks, type PresetPlaybook } from "./presetPlaybooks";

describe("PresetPlaybookModal", () => {
  it("creates the chosen preset with the access chosen", async () => {
    const presets = await loadPresetPlaybooks();
    const onCreate = vi.fn().mockResolvedValue(true);
    render(
      <PresetPlaybookModal
        open
        organizationName="Acme"
        onClose={vi.fn()}
        onCreate={onCreate}
        load={() => Promise.resolve(presets)}
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Start from a preset" });
    const nc = await within(dialog).findByRole("radio", {
      name: "North Carolina Non-Compete Agreement Reviewer Checklist",
    });
    expect(nc).toBeChecked();
    expect(nc).toHaveAccessibleDescription(
      /47 rules.*OpenAgreements.*CC BY 4\.0/,
    );
    await userEvent.click(
      within(dialog).getByRole("radio", {
        name: "Employment Offer Letter Reviewer Checklist",
      }),
    );
    await userEvent.click(
      within(
        within(dialog).getByRole("group", { name: "Organisational Access" }),
      ).getByRole("button", { name: "Public" }),
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Create" }),
    );

    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({ id: "openagreements-offer-letter-us" }),
        "organization",
      ),
    );
  });

  it("offers a retry when the presets cannot load", async () => {
    const preset = {
      id: "p",
      title: "Preset",
      coverage: "US",
      lastReviewed: "2026-01-01",
      ruleCount: 1,
      source: {
        publisher: "Pub",
        authors: "A",
        url: "https://example.com",
        license: "CC BY 4.0",
        licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
        file: "p.json",
      },
    } as PresetPlaybook;
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error("chunk failed"))
      .mockResolvedValueOnce([preset]);
    render(
      <PresetPlaybookModal
        open
        organizationName={null}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        load={load}
      />,
    );

    await userEvent.click(await screen.findByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("radio", { name: "Preset" })).toBeChecked();
  });
});

describe("preset playbook catalog", () => {
  it("credits its source and license in every preset", async () => {
    const presets = await loadPresetPlaybooks();
    expect(presets.map((preset) => preset.id)).toEqual([
      "openagreements-non-compete-nc",
      "openagreements-non-compete-us",
      "openagreements-offer-letter-us",
      "openagreements-invention-assignment-us",
    ]);
    for (const preset of presets) {
      expect(preset.content.description).toContain(preset.source.url);
      expect(preset.content.description).toContain(
        "https://creativecommons.org/licenses/by/4.0/",
      );
      expect(preset.content.description).toMatch(/Changes:/);
      // Attorney-facing text never names the internal product.
      expect(JSON.stringify(preset.content)).not.toMatch(/\bmike\b/i);
      const rules = preset.content.topics.flatMap((topic) => topic.rules);
      expect(rules).toHaveLength(preset.ruleCount);
      for (const rule of rules)
        expect(rule.guidance).toContain("openagreements.org/checklists/");
    }
  });
});
