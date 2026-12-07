import { fillDocx } from "@/app/lib/docxFill";
import { uploadLibraryDocument } from "@/app/lib/mikeApi";
import {
  fetchPresetBytes,
  PRESET_TEMPLATES,
} from "@/app/components/library/presetTemplates";
import type { Document } from "@/app/components/shared/types";
import { replacementsFor, type Answers, type Questionnaire } from "./questionnaire";

const DOCX_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** `Offer Letter - Jane Doe.docx`, without characters filesystems reject. */
export function questionnaireFilename(
  questionnaire: Questionnaire,
  answers: Answers,
): string {
  const label = (answers[questionnaire.filenameAnswer] ?? "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${questionnaire.outputName}${label ? ` - ${label}` : ""}.docx`;
}

/** Fills the questionnaire's template with the answers. */
export async function buildQuestionnaireFile(
  questionnaire: Questionnaire,
  answers: Answers,
  signal: AbortSignal,
): Promise<File> {
  const preset = PRESET_TEMPLATES.find((p) => p.id === questionnaire.presetId);
  if (!preset) throw new Error("The template for this questionnaire is missing");
  const template = await fetchPresetBytes(preset, signal);
  const { bytes } = await fillDocx(template, replacementsFor(questionnaire, answers));
  signal.throwIfAborted();
  return new File([bytes as BlobPart], questionnaireFilename(questionnaire, answers), {
    type: DOCX_TYPE,
  });
}

export type QuestionnaireDestination = "files" | "templates";

/** Fills the template and saves the result to the user's library. */
export async function saveQuestionnaireDocument(
  questionnaire: Questionnaire,
  answers: Answers,
  destination: QuestionnaireDestination,
  signal: AbortSignal,
  workspace?: string,
): Promise<Document> {
  const file = await buildQuestionnaireFile(questionnaire, answers, signal);
  return uploadLibraryDocument({ kind: destination, workspace }, file, null, { signal });
}
