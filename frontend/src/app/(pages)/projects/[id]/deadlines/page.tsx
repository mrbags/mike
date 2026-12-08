"use client";

import { use } from "react";
import { MatterDeadlinesView } from "@/app/components/deadlines/MatterDeadlinesView";
import { useProjectWorkspace } from "@/app/components/projects/ProjectWorkspace";

interface Props {
    params: Promise<{ id: string }>;
}

export default function ProjectDeadlinesPage({ params }: Props) {
    use(params);
    const { projectId, search } = useProjectWorkspace();
    return <MatterDeadlinesView projectId={projectId} search={search} />;
}
