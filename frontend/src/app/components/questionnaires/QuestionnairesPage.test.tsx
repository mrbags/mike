import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuestionnairesPage } from "./QuestionnairesPage";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

describe("QuestionnairesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    );
  });

  it("lists each questionnaire and opens it", async () => {
    render(<QuestionnairesPage />);
    for (const title of [
      "Mutual Non-Disclosure Agreement",
      "One-Way Non-Disclosure Agreement",
      "Employee Offer Letter (California exempt)",
      "Advisor Agreement",
    ]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole("button", { name: /Advisor Agreement/ }));
    expect(push).toHaveBeenCalledWith("/library/templates/questionnaires/advisor-agreement");
  });
});
