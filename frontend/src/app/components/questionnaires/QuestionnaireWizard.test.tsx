import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuestionnaireWizard } from "./QuestionnaireWizard";
import { saveQuestionnaireDocument } from "./generate";

const push = vi.fn();
const setDocumentsForKind = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/app/contexts/WorkspaceContext", () => ({ useWorkspaceParam: () => undefined }));
vi.mock("@/app/components/library/LibraryWorkspace", () => ({
  useLibraryWorkspace: () => ({
    collections: { files: { documents: [], folders: [] }, templates: null },
    setDocumentsForKind,
  }),
}));
vi.mock("@/app/lib/userFacingError", () => ({ notifyError: vi.fn() }));
vi.mock("./generate", () => ({ saveQuestionnaireDocument: vi.fn() }));

async function answerMutualNda(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Your company's legal name"), "Acme, Inc.");
  await user.type(screen.getByLabelText("Your company's business address"), "1 Main St");
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.type(screen.getByLabelText("Their legal name"), "Globex LLC");
  await user.type(screen.getByLabelText("State where they are organized"), "Delaware");
  await user.click(screen.getByLabelText("Limited liability company"));
  await user.type(screen.getByLabelText("Their business address"), "2 Side St");
  await user.click(screen.getByRole("button", { name: "Review answers" }));
}

describe("QuestionnaireWizard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    );
  });

  it("blocks a step until required answers are given", async () => {
    const user = userEvent.setup();
    render(<QuestionnaireWizard questionnaireId="mutual-nda" />);
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    const name = screen.getByLabelText("Your company's legal name");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveFocus();
    expect(screen.getAllByText("This question needs an answer.")).toHaveLength(2);
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
  });

  it("reviews the answers and saves the filled document to Files", async () => {
    const user = userEvent.setup();
    vi.mocked(saveQuestionnaireDocument).mockResolvedValue({
      id: "doc-1",
      filename: "Mutual NDA - Globex LLC.docx",
    } as never);
    render(<QuestionnaireWizard questionnaireId="mutual-nda" />);
    await answerMutualNda(user);

    expect(screen.getByRole("heading", { name: "Review your answers" })).toBeInTheDocument();
    const other = screen.getByRole("heading", { name: "The other party" }).parentElement!.parentElement!;
    expect(within(other).getByText("Limited liability company")).toBeInTheDocument();
    expect(within(other).getByText("Globex LLC")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create document" }));
    expect(saveQuestionnaireDocument).toHaveBeenCalledWith(
      expect.objectContaining({ id: "mutual-nda" }),
      expect.objectContaining({ companyName: "Acme, Inc.", otherEntityType: "llc" }),
      "files",
      expect.any(AbortSignal),
      undefined,
    );
    expect(await screen.findByRole("heading", { name: "Document created" })).toBeInTheDocument();
    expect(screen.getByText("Mutual NDA - Globex LLC.docx")).toBeInTheDocument();
    expect(setDocumentsForKind).toHaveBeenCalledWith("files", expect.any(Function));
    // The draft is cleared once the document exists.
    expect(window.sessionStorage.getItem("mike.questionnaire.mutual-nda")).toBeNull();
  });

  it("keeps answers in the tab's session storage across a reload", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<QuestionnaireWizard questionnaireId="mutual-nda" />);
    await user.type(screen.getByLabelText("Your company's legal name"), "Acme");
    unmount();
    render(<QuestionnaireWizard questionnaireId="mutual-nda" />);
    expect(screen.getByLabelText("Your company's legal name")).toHaveValue("Acme");
  });

  it("shows a follow-up question only when its condition applies", async () => {
    const user = userEvent.setup();
    window.sessionStorage.setItem(
      "mike.questionnaire.employee-offer-letter-ca",
      JSON.stringify({
        companyName: "Acme",
        signerName: "Pat Lee",
        signerTitle: "CEO",
        letterDate: "2027-01-02",
        employeeName: "Sam Doe",
        firstName: "Sam",
        addressLine1: "1 Main St",
        addressLine2: "Oakland, CA 94607",
        employeeEmail: "sam@example.com",
      }),
    );
    render(<QuestionnaireWizard questionnaireId="employee-offer-letter-ca" />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "The role" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Office address")).not.toBeInTheDocument();
    await user.click(screen.getByLabelText("At the company's office"));
    expect(screen.getByLabelText("Office address")).toBeInTheDocument();
    await user.click(screen.getByLabelText("From home (remote)"));
    expect(screen.queryByLabelText("Office address")).not.toBeInTheDocument();
  });

  it("explains when a questionnaire does not exist", () => {
    render(<QuestionnaireWizard questionnaireId="nope" />);
    expect(screen.getByText("Questionnaire not found")).toBeInTheDocument();
  });
});
