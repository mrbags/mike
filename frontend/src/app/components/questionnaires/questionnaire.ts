import type { DocxReplacement } from "@/app/lib/docxFill";
import { escapeMarkdown } from "@/app/lib/markdownDocx";
import { renderTemplate as renderAuthoredTemplate } from "@/app/lib/templateRender";

export type QuestionType =
  | "text"
  | "longText"
  | "date"
  | "email"
  | "number"
  | "decimal"
  | "year"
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
  /**
   * Ask this question only when an earlier answer has one of the `equals`
   * values, or, with `answered`, when it is not blank.
   */
  showIf?: { question: string; equals?: string[]; answered?: true };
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

interface QuestionnaireBase {
  /** URL-safe id. */
  id: string;
  title: string;
  /** Groups questionnaires on the list page. */
  category: string;
  /** The state whose law the document is written for, when it matters. */
  jurisdiction?: string;
  summary: string;
  /** Filename stem for the generated document. */
  outputName: string;
  /** The answer that tells copies apart, appended to the filename. */
  filenameAnswer: string;
  steps: QuestionnaireStep[];
}

/** Fills the highlighted placeholders of a bundled DOCX preset. */
export interface PresetQuestionnaire extends QuestionnaireBase {
  kind: "preset";
  /** The bundled preset this questionnaire fills, by its catalog id. */
  presetId: string;
  fields: FieldMapping[];
}

/**
 * Builds the document from original text written in Mike's template
 * language (see `lib/templateRender.ts`) and Markdown subset (see
 * `lib/markdownDocx.ts`).
 */
export interface AuthoredQuestionnaire extends QuestionnaireBase {
  kind: "authored";
  template: string;
}

export type Questionnaire = PresetQuestionnaire | AuthoredQuestionnaire;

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
  const value = (answers[question.showIf.question] ?? "").trim();
  if (question.showIf.answered) return value !== "";
  return (question.showIf.equals ?? []).includes(value);
}

/**
 * The answers with every hidden question blanked, so a follow-up to a
 * question that is itself hidden is hidden too. Questions are visited in
 * order; a condition must refer to an earlier question.
 */
export function effectiveAnswers(questionnaire: Questionnaire, answers: Answers): Answers {
  const effective: Answers = {};
  for (const question of allQuestions(questionnaire)) {
    const value = answers[question.id];
    if (value !== undefined && isQuestionVisible(question, effective)) {
      effective[question.id] = value;
    }
  }
  return effective;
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
    case "decimal":
      return /^\d+(\.\d{1,3})?$/.test(value) ? null : "Enter a number, like 6.5.";
    case "year":
      return /^\d{4}$/.test(value) ? null : "Enter a four-digit year.";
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
  questionnaire: PresetQuestionnaire,
  rawAnswers: Answers,
): DocxReplacement[] {
  const answers = effectiveAnswers(questionnaire, rawAnswers);
  const questions = new Map(allQuestions(questionnaire).map((q) => [q.id, q]));
  const replacements: DocxReplacement[] = [];
  for (const field of questionnaire.fields) {
    const value = renderTemplate(field.value, answers, questions);
    if (value !== null) replacements.push({ ...field, value });
  }
  return replacements;
}

/**
 * The Markdown for an authored questionnaire. Answers are escaped so they
 * read literally; a blank one becomes a highlighted prompt naming the
 * question, for the lawyer to complete.
 */
export function authoredMarkdown(
  questionnaire: AuthoredQuestionnaire,
  rawAnswers: Answers,
): string {
  const answers = effectiveAnswers(questionnaire, rawAnswers);
  const questions = new Map(allQuestions(questionnaire).map((q) => [q.id, q]));
  const lookup = (id: string) => {
    const question = questions.get(id);
    if (!question) throw new Error(`Unknown question "${id}"`);
    return question;
  };
  return renderAuthoredTemplate(questionnaire.template, {
    // Conditions compare numbers by value, so "0.0" counts as 0.
    raw: (id) => {
      const value = (answers[id] ?? "").trim();
      return lookup(id).type === "decimal" && value !== "" ? String(Number(value)) : value;
    },
    display: (id) => {
      const question = lookup(id);
      const value = formatAnswer(question, answers, questions);
      return value === null ? `==[${escapeMarkdown(question.label)}]==` : escapeMarkdown(value);
    },
  });
}

/** Visible questions with their answers, for the review screen. */
export function answerSummary(
  questionnaire: Questionnaire,
  rawAnswers: Answers,
): Array<{ step: QuestionnaireStep; items: Array<{ question: Question; answer: string | null }> }> {
  const answers = effectiveAnswers(questionnaire, rawAnswers);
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
