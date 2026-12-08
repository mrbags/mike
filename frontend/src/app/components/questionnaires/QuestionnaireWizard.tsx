"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronLeft, FileText } from "lucide-react";
import { GlassCardUI, PillButtonUI, TabPillButtonUI, TextButtonUI } from "@mike/ui";
import { FieldLabel, FORM_CONTROL_GLASS_CLASS, FormTextInput } from "@/app/components/ui/form-field";
import { EmptyState } from "@/app/components/ui/empty-state";
import { PageHeader } from "@/app/components/shared/PageHeader";
import { OpenPage } from "@/app/components/shared/PageSheet";
import type { Document } from "@/app/components/shared/types";
import { useLibraryWorkspace } from "@/app/components/library/LibraryWorkspace";
import { useWorkspaceParam } from "@/app/contexts/WorkspaceContext";
import { notifyError } from "@/app/lib/userFacingError";
import { useAssignLatest } from "@/app/hooks/useLatestRef";
import { cn } from "@/app/lib/utils";
import { questionnaireById } from "./definitions";
import {
  answerSummary,
  effectiveAnswers,
  isQuestionVisible,
  validateStep,
  type Answers,
  type Question,
  type Questionnaire,
} from "./questionnaire";
import { saveQuestionnaireDocument, type QuestionnaireDestination } from "./generate";

const QUESTIONNAIRES_PATH = "/library/templates/questionnaires";

// Answers are kept for this browser tab only, so a refresh doesn't lose them
// but client details don't linger on a shared computer.
function draftKey(id: string) {
  return `mike.questionnaire.${id}`;
}

function readDraft(id: string): Answers {
  try {
    const raw = window.sessionStorage.getItem(draftKey(id));
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([, value]) => typeof value === "string"),
    ) as Answers;
  } catch {
    // Storage may be unavailable or hold an old shape; start with no answers.
    return {};
  }
}

function writeDraft(id: string, answers: Answers | null) {
  try {
    if (answers) window.sessionStorage.setItem(draftKey(id), JSON.stringify(answers));
    else window.sessionStorage.removeItem(draftKey(id));
  } catch {
    // Without storage the draft lives only in memory, which still works.
  }
}

export function QuestionnaireWizard({ questionnaireId }: { questionnaireId: string }) {
  const router = useRouter();
  const questionnaire = questionnaireById(questionnaireId);

  if (!questionnaire) {
    return (
      <OpenPage>
        <QuestionnaireHeader title="Not found" />
        <div className="px-6 py-10">
          <EmptyState
            icon={<FileText className="h-6 w-6" aria-hidden />}
            title="Questionnaire not found"
            description="It may have been renamed or removed."
            action={
              <PillButtonUI type="button" tone="black" onClick={() => router.push(QUESTIONNAIRES_PATH)}>
                All questionnaires
              </PillButtonUI>
            }
          />
        </div>
      </OpenPage>
    );
  }
  return <Wizard questionnaire={questionnaire} />;
}

function QuestionnaireHeader({ title }: { title: string }) {
  const router = useRouter();
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Library", onClick: () => router.push("/library") },
        { label: "Templates", onClick: () => router.push("/library/templates") },
        { label: "Questionnaires", onClick: () => router.push(QUESTIONNAIRES_PATH) },
        { label: title },
      ]}
    />
  );
}

function Wizard({ questionnaire }: { questionnaire: Questionnaire }) {
  const router = useRouter();
  const workspace = useWorkspaceParam();
  const { collections, setDocumentsForKind } = useLibraryWorkspace();
  const [answers, setAnswers] = useState<Answers>({});
  const [loaded, setLoaded] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [destination, setDestination] = useState<QuestionnaireDestination>("files");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Document | null>(null);
  const saveRef = useRef<AbortController | null>(null);
  const retrySaveRef = useRef<(() => void) | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const steps = questionnaire.steps;
  // Hidden questions keep what was typed (in case they come back) but are
  // treated as unanswered everywhere else.
  const visibleAnswers = useMemo(
    () => effectiveAnswers(questionnaire, answers),
    [answers, questionnaire],
  );
  const reviewIndex = steps.length;
  const onReview = stepIndex === reviewIndex;
  const step = onReview ? null : steps[stepIndex];

  useEffect(() => {
    setAnswers(readDraft(questionnaire.id));
    setLoaded(true);
  }, [questionnaire.id]);
  useEffect(() => {
    if (loaded && !saved) writeDraft(questionnaire.id, answers);
  }, [answers, loaded, questionnaire.id, saved]);
  useEffect(() => () => saveRef.current?.abort(), []);
  // Move focus to the new step's heading so screen readers announce it.
  useEffect(() => {
    if (loaded) headingRef.current?.focus();
  }, [stepIndex, loaded, saved]);

  const setAnswer = useCallback((id: string, value: string) => {
    setAnswers((current) => ({ ...current, [id]: value }));
    setErrors((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);

  const goNext = () => {
    if (!step) return;
    const stepErrors = validateStep(step, visibleAnswers);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) {
      const first = step.questions.find((q) => stepErrors[q.id]);
      if (first) document.getElementById(fieldId(first.id))?.focus();
      return;
    }
    setStepIndex((index) => index + 1);
  };

  const goBack = () => {
    setErrors({});
    setStepIndex((index) => Math.max(0, index - 1));
  };

  const firstInvalidStep = useMemo(
    () => steps.findIndex((s) => Object.keys(validateStep(s, visibleAnswers)).length > 0),
    [visibleAnswers, steps],
  );

  const handleSave = async () => {
    if (saveRef.current) return;
    if (firstInvalidStep >= 0) {
      setStepIndex(firstInvalidStep);
      setErrors(validateStep(steps[firstInvalidStep], visibleAnswers));
      return;
    }
    const controller = new AbortController();
    saveRef.current = controller;
    setSaving(true);
    try {
      const document = await saveQuestionnaireDocument(
        questionnaire,
        answers,
        destination,
        controller.signal,
        workspace,
      );
      if (controller.signal.aborted) return;
      if (collections[destination] !== null) {
        setDocumentsForKind(destination, (current) => [
          document,
          ...current.filter((item) => item.id !== document.id),
        ]);
      }
      writeDraft(questionnaire.id, null);
      setSaved(document);
    } catch (error) {
      if (controller.signal.aborted) return;
      notifyError(error, {
        action: "create the document",
        onRetry: () => retrySaveRef.current?.(),
      });
    } finally {
      saveRef.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  };

  useAssignLatest(retrySaveRef, () => void handleSave());

  const startOver = () => {
    writeDraft(questionnaire.id, null);
    setAnswers({});
    setErrors({});
    setSaved(null);
    setStepIndex(0);
  };

  const libraryPath = destination === "files" ? "/library/files" : "/library/templates";

  return (
    <OpenPage>
      <QuestionnaireHeader title={questionnaire.title} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:px-6">
          {saved ? (
            <GlassCardUI className="flex flex-col gap-3 p-5">
              <CheckCircle2 className="h-6 w-6 text-green-600" aria-hidden />
              <h2
                ref={headingRef}
                tabIndex={-1}
                className="font-serif text-xl text-gray-900 outline-none"
              >
                Document created
              </h2>
              <p className="text-sm text-gray-600">
                <span className="break-words font-medium text-gray-800">{saved.filename}</span>{" "}
                was saved to Library › {destination === "files" ? "Files" : "Templates"}. Have a
                lawyer review it before it is signed or sent.
              </p>
              <div className="flex flex-wrap gap-2">
                <PillButtonUI type="button" tone="black" onClick={() => router.push(libraryPath)}>
                  Open {destination === "files" ? "Files" : "Templates"}
                </PillButtonUI>
                <PillButtonUI type="button" tone="white" onClick={startOver}>
                  Start another
                </PillButtonUI>
              </div>
            </GlassCardUI>
          ) : (
            <>
              <StepProgress
                current={stepIndex}
                total={steps.length + 1}
                label={step?.title ?? "Review"}
              />
              {step ? (
                <section aria-labelledby="questionnaire-step-title" className="flex flex-col gap-5">
                  <header className="flex flex-col gap-1">
                    <h2
                      id="questionnaire-step-title"
                      ref={headingRef}
                      tabIndex={-1}
                      className="font-serif text-xl text-gray-900 outline-none"
                    >
                      {step.title}
                    </h2>
                    {step.description ? (
                      <p className="text-sm text-gray-600">{step.description}</p>
                    ) : null}
                  </header>
                  <form
                    noValidate
                    className="flex flex-col gap-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      goNext();
                    }}
                  >
                    {step.questions
                      .filter((question) => isQuestionVisible(question, visibleAnswers))
                      .map((question) => (
                        <QuestionField
                          key={question.id}
                          question={question}
                          value={answers[question.id] ?? ""}
                          error={errors[question.id]}
                          onChange={(value) => setAnswer(question.id, value)}
                        />
                      ))}
                    <StepNavigation
                      canGoBack={stepIndex > 0}
                      onBack={goBack}
                      nextLabel={stepIndex === steps.length - 1 ? "Review answers" : "Next"}
                    />
                  </form>
                </section>
              ) : (
                <ReviewStep
                  questionnaire={questionnaire}
                  answers={answers}
                  headingRef={headingRef}
                  destination={destination}
                  onDestinationChange={setDestination}
                  onEditStep={(index) => setStepIndex(index)}
                  onBack={goBack}
                  onSave={() => void handleSave()}
                  saving={saving}
                />
              )}
            </>
          )}
        </div>
      </div>
    </OpenPage>
  );
}

function fieldId(questionId: string) {
  return `questionnaire-field-${questionId}`;
}

function StepProgress({ current, total, label }: { current: number; total: number; label: string }) {
  const percent = Math.round(((current + 1) / total) * 100);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs text-gray-500">
        Step {current + 1} of {total}
      </p>
      <div
        role="progressbar"
        aria-label={`Step ${current + 1} of ${total}: ${label}`}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current + 1}
        className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200"
      >
        <div className="h-full rounded-full bg-gray-900 transition-[width]" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function StepNavigation({
  canGoBack,
  onBack,
  nextLabel,
}: {
  canGoBack: boolean;
  onBack: () => void;
  nextLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 pt-2">
      {canGoBack ? (
        <TextButtonUI type="button" onClick={onBack}>
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
          Back
        </TextButtonUI>
      ) : (
        <span />
      )}
      <PillButtonUI type="submit" tone="black">
        {nextLabel}
      </PillButtonUI>
    </div>
  );
}

export function QuestionField({
  question,
  value,
  error,
  onChange,
}: {
  question: Question;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = fieldId(question.id);
  const helpId = useId();
  const errorId = useId();
  const describedBy = [question.help ? helpId : null, error ? errorId : null]
    .filter(Boolean)
    .join(" ") || undefined;
  const label = (
    <>
      {question.label}
      {question.required ? null : <span className="font-normal text-gray-500"> (optional)</span>}
    </>
  );
  const help = question.help ? (
    <p id={helpId} className="mt-1.5 text-xs text-gray-500">
      {question.help}
    </p>
  ) : null;
  const errorText = error ? (
    <p id={errorId} className="mt-1.5 text-xs text-red-600">
      {error}
    </p>
  ) : null;

  if (question.type === "choice") {
    return (
      <fieldset aria-describedby={describedBy} aria-invalid={error ? true : undefined}>
        <FieldLabel as="span">
          <legend className="contents">{label}</legend>
        </FieldLabel>
        <div className="flex flex-col gap-2">
          {question.options?.map((option, index) => (
            <label
              key={option.value}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-gray-700",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-500/40",
                value === option.value ? "bg-gray-900/5 text-gray-900" : "hover:bg-gray-900/5",
              )}
            >
              <input
                id={index === 0 ? id : undefined}
                type="radio"
                name={question.id}
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                className="h-4 w-4 accent-gray-900"
              />
              {option.label}
            </label>
          ))}
        </div>
        {help}
        {errorText}
      </fieldset>
    );
  }

  const common = {
    id,
    value,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
    "aria-required": question.required ? true : undefined,
    placeholder: question.placeholder,
  } as const;

  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {question.type === "longText" ? (
        <textarea
          {...common}
          rows={3}
          onChange={(event) => onChange(event.target.value)}
          className={cn(FORM_CONTROL_GLASS_CLASS, "min-h-20 resize-y py-2")}
        />
      ) : (
        <FormTextInput
          {...common}
          type={question.type === "date" ? "date" : question.type === "email" ? "email" : "text"}
          inputMode={
            question.type === "number" || question.type === "year"
              ? "numeric"
              : question.type === "money" || question.type === "decimal"
                ? "decimal"
                : undefined
          }
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {help}
      {errorText}
    </div>
  );
}

function ReviewStep({
  questionnaire,
  answers,
  headingRef,
  destination,
  onDestinationChange,
  onEditStep,
  onBack,
  onSave,
  saving,
}: {
  questionnaire: Questionnaire;
  answers: Answers;
  headingRef: RefObject<HTMLHeadingElement | null>;
  destination: QuestionnaireDestination;
  onDestinationChange: (destination: QuestionnaireDestination) => void;
  onEditStep: (index: number) => void;
  onBack: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  const summary = answerSummary(questionnaire, answers);
  return (
    <section aria-labelledby="questionnaire-review-title" className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h2
          id="questionnaire-review-title"
          ref={headingRef}
          tabIndex={-1}
          className="font-serif text-xl text-gray-900 outline-none"
        >
          Review your answers
        </h2>
        <p className="text-sm text-gray-600">
          Check everything before creating the {questionnaire.title}.
        </p>
      </header>
      {summary.map(({ step, items }, index) => (
        <GlassCardUI key={step.id} className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-gray-900">{step.title}</h3>
            <TextButtonUI
              type="button"
              onClick={() => onEditStep(index)}
              aria-label={`Edit ${step.title}`}
            >
              Edit
            </TextButtonUI>
          </div>
          <dl className="flex flex-col gap-2">
            {items.map(({ question, answer }) => (
              <div key={question.id} className="flex flex-col gap-0.5">
                <dt className="text-xs text-gray-500">{question.label}</dt>
                <dd className="whitespace-pre-wrap break-words text-sm text-gray-900">
                  {answer ?? <span className="text-gray-400">Not answered</span>}
                </dd>
              </div>
            ))}
          </dl>
        </GlassCardUI>
      ))}
      <div className="flex flex-col gap-2">
        <FieldLabel as="p" id="questionnaire-destination-label">
          Save to
        </FieldLabel>
        <div role="group" aria-labelledby="questionnaire-destination-label" className="flex flex-wrap gap-1">
          <TabPillButtonUI
            type="button"
            active={destination === "files"}
            onClick={() => onDestinationChange("files")}
          >
            Library › Files
          </TabPillButtonUI>
          <TabPillButtonUI
            type="button"
            active={destination === "templates"}
            onClick={() => onDestinationChange("templates")}
          >
            Library › Templates
          </TabPillButtonUI>
        </div>
      </div>
      <p className="text-xs text-gray-500">
        This creates a Word document from the General Legal template. It is a starting point,
        not legal advice: have a lawyer review it before use.
      </p>
      <div className="flex items-center justify-between gap-2">
        <TextButtonUI type="button" onClick={onBack} disabled={saving}>
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
          Back
        </TextButtonUI>
        <PillButtonUI type="button" tone="black" loading={saving} onClick={onSave}>
          {saving ? "Creating…" : "Create document"}
        </PillButtonUI>
      </div>
    </section>
  );
}
