import type { DocxReplacement } from "@/app/lib/docxFill";

export type QuestionType =
  | "text"
  | "longText"
  | "date"
  | "email"
  | "number"
  | "money"
  | "choice";

export interface QuestionOption {
  value: string;
  label: string;
  /**
   * What the option writes into the document, when it differs from the
   * label. It may reference other answers with `{{questionId}}`.
   */
  text?: string;
}

export interface Question {
  id: string;
  label: string;
  /** Plain-language help shown under the label. */
  help?: string;
  type: QuestionType;
  required?: boolean;
  placeholder?: string;
  options?: QuestionOption[];
  /** Ask this question only when an earlier choice has one of these values. */
  showIf?: { question: string; equals: string[] };
}

export interface QuestionnaireStep {
  id: string;
  title: string;
  description?: string;
  questions: Question[];
}

/**
 * One placeholder in the template and what fills it. `value` is a template
 * such as `"{{signerName}}, {{signerTitle}}"`. When any answer it names is
 * blank the placeholder is left highlighted for the lawyer to complete.
 */
export interface FieldMapping extends Omit<DocxReplacement, "value"> {
  value: string;
}

export interface Questionnaire {
  /** URL-safe id. */
  id: string;
  /** The bundled preset this questionnaire fills, by its catalog id. */
  presetId: string;
  title: string;
  summary: string;
  /** Filename stem for the generated document. */
  outputName: string;
  /** The answer that tells copies apart, appended to the filename. */
  filenameAnswer: string;
  steps: QuestionnaireStep[];
  fields: FieldMapping[];
}

export type Answers = Record<string, string>;

const REFERENCE = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;
const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function allQuestions(questionnaire: Questionnaire): Question[] {
  return questionnaire.steps.flatMap((step) => step.questions);
}

export function isQuestionVisible(question: Question, answers: Answers): boolean {
  if (!question.showIf) return true;
  return question.showIf.equals.includes(answers[question.showIf.question] ?? "");
}

/** The error to show for one answer, or null when it is acceptable. */
export function validateAnswer(question: Question, raw: string | undefined): string | null {
  const value = (raw ?? "").trim();
  if (value === "") return question.required ? "This question needs an answer." : null;
  switch (question.type) {
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : "Enter an email address, like name@example.com.";
    case "date":
      return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
        ? null
        : "Choose a date.";
    case "number":
      return /^\d+$/.test(value.replace(/,/g, "")) ? null : "Enter a whole number.";
    case "money":
      return /^\d+(\.\d{1,2})?$/.test(value.replace(/[$,\s]/g, ""))
        ? null
        : "Enter an amount, like 85,000.";
    case "choice":
      return question.options?.some((option) => option.value === value)
        ? null
        : "Choose one of the options.";
    default:
      return null;
  }
}

/** Errors for every visible question in a step, keyed by question id. */
export function validateStep(
  step: QuestionnaireStep,
  answers: Answers,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const question of step.questions) {
    if (!isQuestionVisible(question, answers)) continue;
    const error = validateAnswer(question, answers[question.id]);
    if (error) errors[question.id] = error;
  }
  return errors;
}

/** An answer as it should read in the document, or null when blank. */
export function formatAnswer(
  question: Question,
  answers: Answers,
  questions: ReadonlyMap<string, Question>,
  seen: ReadonlySet<string> = new Set(),
): string | null {
  if (!isQuestionVisible(question, answers)) return null;
  const value = (answers[question.id] ?? "").trim();
  if (value === "") return null;
  switch (question.type) {
    case "date": {
      const time = Date.parse(value);
      return Number.isNaN(time) ? value : LONG_DATE.format(time);
    }
    case "number":
      return Number(value.replace(/,/g, "")).toLocaleString("en-US");
    case "money":
      return Number(value.replace(/[$,\s]/g, "")).toLocaleString("en-US", {
        minimumFractionDigits: value.includes(".") ? 2 : 0,
        maximumFractionDigits: 2,
      });
    case "choice": {
      const option = question.options?.find((candidate) => candidate.value === value);
      if (!option) return null;
      if (option.text === undefined) return option.label;
      const nested = new Set(seen).add(question.id);
      return renderTemplate(option.text, answers, questions, nested);
    }
    default:
      return value;
  }
}

/** Fills `{{id}}` references, or returns null if any of them is blank. */
export function renderTemplate(
  template: string,
  answers: Answers,
  questions: ReadonlyMap<string, Question>,
  seen: ReadonlySet<string> = new Set(),
): string | null {
  let blank = false;
  const text = template.replace(REFERENCE, (_, id: string) => {
    const question = questions.get(id);
    if (!question) throw new Error(`Unknown question "${id}"`);
    if (seen.has(id)) throw new Error(`Question "${id}" refers to itself`);
    const value = formatAnswer(question, answers, questions, seen);
    if (value === null) blank = true;
    return value ?? "";
  });
  return blank ? null : text;
}

/** The document replacements for a set of answers. */
export function replacementsFor(
  questionnaire: Questionnaire,
  answers: Answers,
): DocxReplacement[] {
  const questions = new Map(allQuestions(questionnaire).map((q) => [q.id, q]));
  const replacements: DocxReplacement[] = [];
  for (const field of questionnaire.fields) {
    const value = renderTemplate(field.value, answers, questions);
    if (value !== null) replacements.push({ ...field, value });
  }
  return replacements;
}

/** Visible questions with their answers, for the review screen. */
export function answerSummary(
  questionnaire: Questionnaire,
  answers: Answers,
): Array<{ step: QuestionnaireStep; items: Array<{ question: Question; answer: string | null }> }> {
  const questions = new Map(allQuestions(questionnaire).map((q) => [q.id, q]));
  return questionnaire.steps.map((step) => ({
    step,
    items: step.questions
      .filter((question) => isQuestionVisible(question, answers))
      .map((question) => {
        const raw = (answers[question.id] ?? "").trim();
        if (raw === "") return { question, answer: null };
        if (question.type === "choice") {
          const label = question.options?.find((o) => o.value === raw)?.label ?? null;
          return { question, answer: label };
        }
        return { question, answer: formatAnswer(question, answers, questions) };
      }),
  }));
}
