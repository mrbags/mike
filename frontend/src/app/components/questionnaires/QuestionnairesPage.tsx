"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ClipboardList } from "lucide-react";
import { GlassCardUI, TabPillButtonUI } from "@mike/ui";
import { PageHeader } from "@/app/components/shared/PageHeader";
import { OpenPage } from "@/app/components/shared/PageSheet";
import { TableToolbar } from "@/app/components/shared/TableToolbar";
import { QUESTIONNAIRES } from "./definitions";
import type { Questionnaire } from "./questionnaire";

function byCategory(): Array<[string, Questionnaire[]]> {
  const groups = new Map<string, Questionnaire[]>();
  for (const questionnaire of QUESTIONNAIRES) {
    const group = groups.get(questionnaire.category) ?? [];
    group.push(questionnaire);
    groups.set(questionnaire.category, group);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

/** Lists the guided questionnaires that fill a bundled template. */
export function QuestionnairesPage() {
  const router = useRouter();
  return (
    <OpenPage>
      <PageHeader
        breadcrumbs={[
          { label: "Library", onClick: () => router.push("/library") },
          { label: "Templates", onClick: () => router.push("/library/templates") },
          { label: "Questionnaires" },
        ]}
      />
      <TableToolbar
        leading={
          <TabPillButtonUI onClick={() => router.push("/library/templates")} className="pl-2">
            <ChevronLeft className="h-3.5 w-3.5" />
            Back
          </TabPillButtonUI>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:px-6">
          <p className="text-sm text-gray-600">
            Answer a few plain-language questions and Mike fills in the template for you, then
            saves a Word document to your library.
          </p>
          {byCategory().map(([category, questionnaires]) => {
            const headingId = `questionnaires-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
            return (
              <section key={category} aria-labelledby={headingId} className="flex flex-col gap-2">
                <h2 id={headingId} className="text-xs font-medium text-gray-500">
                  {category}
                </h2>
                <ul className="flex flex-col gap-3">
                  {questionnaires.map((questionnaire) => (
                    <li key={questionnaire.id}>
                      <GlassCardUI>
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/library/templates/questionnaires/${questionnaire.id}`)
                          }
                          className="flex w-full items-start gap-3 rounded-xl p-4 text-left transition-colors hover:bg-gray-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                        >
                          <ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-gray-500" aria-hidden />
                          <span className="flex min-w-0 flex-1 flex-col gap-1">
                            <span className="text-sm font-medium text-gray-900">
                              {questionnaire.title}
                            </span>
                            <span className="text-xs text-gray-600">{questionnaire.summary}</span>
                            <span className="text-xs text-gray-500">
                              {questionnaire.steps.length} steps · up to{" "}
                              {questionnaire.steps.reduce((n, s) => n + s.questions.length, 0)} questions
                            </span>
                          </span>
                          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                        </button>
                      </GlassCardUI>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </OpenPage>
  );
}
