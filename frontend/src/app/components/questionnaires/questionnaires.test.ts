import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { fillDocx, listDocxHighlights } from "@/app/lib/docxFill";
import { PRESET_TEMPLATES } from "@/app/components/library/presetTemplates";
import { markdownToDocx } from "@/app/lib/markdownDocx";
import { templateReferences } from "@/app/lib/templateRender";
import { QUESTIONNAIRES, questionnaireById, questionnaireForPreset } from "./definitions";
import {
  allQuestions,
  authoredMarkdown,
  effectiveAnswers,
  isQuestionVisible,
  replacementsFor,
  validateStep,
  type Answers,
  type AuthoredQuestionnaire,
  type PresetQuestionnaire,
  type Question,
  type Questionnaire,
} from "./questionnaire";

const PRESET_QUESTIONNAIRES = QUESTIONNAIRES.filter(
  (q): q is PresetQuestionnaire => q.kind === "preset",
);
const AUTHORED = QUESTIONNAIRES.filter((q): q is AuthoredQuestionnaire => q.kind === "authored");

const root = join(process.cwd(), "public/preset-templates");

function sampleAnswer(question: Question): string {
  switch (question.type) {
    case "date":
      return "2027-01-15";
    case "email":
      return "person@example.com";
    case "number":
      return "24";
    case "decimal":
      return "6.5";
    case "year":
      return "2018";
    case "money":
      return "185000";
    case "choice":
      return question.options![0].value;
    default:
      return `Sample ${question.id}`;
  }
}

function sampleAnswers(questions: Question[]): Answers {
  return Object.fromEntries(questions.map((q) => [q.id, sampleAnswer(q)]));
}

/** Every combination of choice answers, so each conditional branch renders. */
function choiceCombinations(questionnaire: Questionnaire): Answers[] {
  const base = sampleAnswers(allQuestions(questionnaire));
  let combos: Answers[] = [base];
  for (const question of allQuestions(questionnaire)) {
    if (question.type !== "choice") continue;
    combos = combos.flatMap((combo) =>
      question.options!.map((option) => ({ ...combo, [question.id]: option.value })),
    );
  }
  return combos;
}

describe.each(QUESTIONNAIRES.map((q) => [q.id, q] as const))("%s definition", (_, questionnaire) => {
  it("has unique question ids and conditions on earlier questions", () => {
    const questions = allQuestions(questionnaire);
    const ids = questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    questions.forEach((question, index) => {
      if (question.type === "choice") expect(question.options?.length).toBeGreaterThan(1);
      if (question.showIf) expect(ids.slice(0, index)).toContain(question.showIf.question);
    });
    expect(ids).toContain(questionnaire.filenameAnswer);
    expect(questionnaireById(questionnaire.id)).toBe(questionnaire);
  });
});

async function documentText(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")!.async("string");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  return Array.from(doc.getElementsByTagName("w:t"), (node) => node.textContent).join("");
}

describe.each(PRESET_QUESTIONNAIRES.map((q) => [q.id, q] as const))("%s preset questionnaire", (_, questionnaire) => {
  const preset = PRESET_TEMPLATES.find((candidate) => candidate.id === questionnaire.presetId);
  const template = () => readFileSync(join(root, questionnaire.presetId));

  it("fills a bundled DOCX preset", () => {
    expect(preset?.format).toBe("docx");
    expect(questionnaireForPreset(questionnaire.presetId)).toBe(questionnaire);
  });

  it("answers every highlighted placeholder when all questions are answered", async () => {
    const answers = sampleAnswers(allQuestions(questionnaire));
    for (const step of questionnaire.steps) expect(validateStep(step, answers)).toEqual({});
    const { bytes, unmatched } = await fillDocx(template(), replacementsFor(questionnaire, answers));
    expect(unmatched).toEqual([]);
    expect(await listDocxHighlights(bytes)).toEqual([]);
    const text = await documentText(bytes);
    for (const question of allQuestions(questionnaire)) {
      if (question.type === "text" && isQuestionVisible(question, answers)) {
        expect(text).toContain(answers[question.id]);
      }
    }
  });

  it("leaves placeholders for unanswered questions highlighted", async () => {
    const { bytes } = await fillDocx(template(), replacementsFor(questionnaire, {}));
    expect((await listDocxHighlights(bytes)).length).toBeGreaterThan(0);
  });
});

describe.each(AUTHORED.map((q) => [q.id, q] as const))("%s authored questionnaire", (_, questionnaire) => {
  it("only refers to its own questions", () => {
    const ids = new Set(allQuestions(questionnaire).map((q) => q.id));
    for (const id of templateReferences(questionnaire.template)) expect(ids).toContain(id);
  });

  it("renders every branch with no blanks, stray tags or doubled section numbers", () => {
    for (const answers of choiceCombinations(questionnaire)) {
      const markdown = authoredMarkdown(questionnaire, answers);
      expect(markdown).not.toMatch(/==\[/);
      expect(markdown).not.toContain("{{");
      const numbers = [...markdown.matchAll(/^## (\d+)\./gm)].map((m) => Number(m[1]));
      expect(numbers).toEqual(numbers.map((_, index) => index + 1));
    }
  });

  it("highlights unanswered questions instead of leaving gaps", () => {
    expect(authoredMarkdown(questionnaire, {})).toMatch(/==\[/);
  });

  it("builds a Word document", async () => {
    const bytes = await markdownToDocx(
      authoredMarkdown(questionnaire, sampleAnswers(allQuestions(questionnaire))),
      questionnaire.title,
    );
    const text = await documentText(bytes);
    expect(text.length).toBeGreaterThan(500);
  });
});

describe("conditional questions", () => {
  it("hide a follow-up whose own condition question is hidden", () => {
    const notice = questionnaireById("eviction-notice-nc")!;
    const answers = { reason: "rent", cureAllowed: "yes", cureDeadline: "2027-01-01" };
    expect(effectiveAnswers(notice, answers)).toEqual({ reason: "rent" });
  });

  it("show a follow-up when an earlier answer is filled in", () => {
    const lease = questionnaireById("residential-lease-nc")!;
    expect(effectiveAnswers(lease, { deposit: "", depositBank: "First Bank" })).toEqual({ deposit: "" });
    expect(effectiveAnswers(lease, { deposit: "1500", depositBank: "First Bank" })).toEqual({
      deposit: "1500",
      depositBank: "First Bank",
    });
  });
});

describe("answer validation", () => {
  it("checks years and decimals", async () => {
    const { validateAnswer } = await import("./questionnaire");
    const year: Question = { id: "y", label: "Year", type: "year", required: true };
    const rate: Question = { id: "r", label: "Rate", type: "decimal", required: true };
    expect(validateAnswer(year, "2018")).toBeNull();
    expect(validateAnswer(year, "18")).toMatch(/four-digit/);
    expect(validateAnswer(rate, "6.25")).toBeNull();
    expect(validateAnswer(rate, "6.2.5")).toMatch(/number/);
  });
});

describe("authored document text", () => {
  it("writes answers literally and picks the right branch", () => {
    const note = questionnaireById("promissory-note") as AuthoredQuestionnaire;
    const markdown = authoredMarkdown(note, {
      ...sampleAnswers(allQuestions(note)),
      borrowerName: "Pat *Star* Lee",
      principal: "12500",
      interestRate: "0.00",
      repayment: "lump_sum",
      lateFee: "no",
    });
    expect(markdown).toContain("**Pat \\*Star\\* Lee**");
    expect(markdown).toContain("principal sum of **$12,500**");
    expect(markdown).toContain("This loan does not bear interest");
    expect(markdown).not.toContain("Late Charge");
    expect(markdown).toContain("## 4. Default");
  });
});

describe("employee offer letter answers", () => {
  const questionnaire = questionnaireForPreset(
    "General Legal/Employee Offer Letter (California Exempt Employees Only).docx",
  )!;
  const template = () => readFileSync(join(root, questionnaire.presetId));

  it("writes the chosen work location, formatted salary and dates", async () => {
    const answers: Answers = {
      ...sampleAnswers(allQuestions(questionnaire)),
      workLocation: "office",
      officeAddress: "1 Market St, San Francisco",
      workCity: "San Francisco",
      salary: "185000",
      payFrequency: "biweekly",
      acceptBy: "2027-01-08",
      startDate: "2027-02-01",
    };
    const { bytes } = await fillDocx(template(), replacementsFor(questionnaire, answers));
    const text = await documentText(bytes);
    expect(text).toContain(
      "Your regular work location will be the Company’s office at 1 Market St, San Francisco in San Francisco, California.",
    );
    expect(text).toContain("Your annual base salary will be $185,000, subject to");
    expect(text).toContain("payroll practices on a biweekly basis.");
    expect(text).toContain("no later than January 8, 2027.");
    expect(text).toContain("start date will be February 1, 2027");
  });

  it("asks for an office address only for office work", () => {
    const step = questionnaire.steps.find((s) => s.id === "role")!;
    const base = sampleAnswers(step.questions);
    expect(validateStep(step, { ...base, workLocation: "remote", officeAddress: "" })).toEqual({});
    expect(validateStep(step, { ...base, workLocation: "office", officeAddress: "" })).toHaveProperty(
      "officeAddress",
    );
  });
});

describe("questionnaireFilename", () => {
  it("names the copy after the counterparty without unsafe characters", async () => {
    const { questionnaireFilename } = await import("./generate");
    const nda = QUESTIONNAIRES.find((q) => q.id === "mutual-nda")!;
    expect(questionnaireFilename(nda, { otherName: "Globex / R&D: LLC" })).toBe(
      "Mutual NDA - Globex R&D LLC.docx",
    );
    expect(questionnaireFilename(nda, {})).toBe("Mutual NDA.docx");
  });
});
