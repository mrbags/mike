import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { fillDocx, listDocxHighlights } from "@/app/lib/docxFill";
import { PRESET_TEMPLATES } from "@/app/components/library/presetTemplates";
import { QUESTIONNAIRES, questionnaireForPreset } from "./definitions";
import {
  allQuestions,
  isQuestionVisible,
  replacementsFor,
  validateStep,
  type Answers,
  type Question,
} from "./questionnaire";

const root = join(process.cwd(), "public/preset-templates");

function sampleAnswer(question: Question): string {
  switch (question.type) {
    case "date":
      return "2027-01-15";
    case "email":
      return "person@example.com";
    case "number":
      return "24";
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

async function documentText(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")!.async("string");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  return Array.from(doc.getElementsByTagName("w:t"), (node) => node.textContent).join("");
}

describe.each(QUESTIONNAIRES.map((q) => [q.id, q] as const))("%s questionnaire", (_, questionnaire) => {
  const preset = PRESET_TEMPLATES.find((candidate) => candidate.id === questionnaire.presetId);
  const template = () => readFileSync(join(root, questionnaire.presetId));

  it("fills a bundled DOCX preset", () => {
    expect(preset?.format).toBe("docx");
    expect(questionnaireForPreset(questionnaire.presetId)).toBe(questionnaire);
  });

  it("has unique question ids and valid conditions", () => {
    const questions = allQuestions(questionnaire);
    const ids = questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const question of questions) {
      if (question.type === "choice") expect(question.options?.length).toBeGreaterThan(1);
      if (question.showIf) expect(ids).toContain(question.showIf.question);
    }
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

describe("employee offer letter answers", () => {
  const questionnaire = QUESTIONNAIRES.find((q) => q.id === "employee-offer-letter-ca")!;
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
