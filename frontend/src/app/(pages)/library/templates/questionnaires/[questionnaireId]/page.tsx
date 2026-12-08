"use client";

import { use } from "react";
import { QuestionnaireWizard } from "@/app/components/questionnaires/QuestionnaireWizard";

interface Props {
    params: Promise<{ questionnaireId: string }>;
}

export default function LibraryQuestionnairePage({ params }: Props) {
    const { questionnaireId } = use(params);
    return <QuestionnaireWizard questionnaireId={questionnaireId} />;
}
