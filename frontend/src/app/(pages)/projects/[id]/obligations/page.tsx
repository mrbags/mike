"use client";

import { use } from "react";
import { MatterObligationsView } from "@/app/components/obligations/MatterObligationsView";
import { useProjectWorkspace } from "@/app/components/projects/ProjectWorkspace";

interface Props {
    params: Promise<{ id: string }>;
}

export default function ProjectObligationsPage({ params }: Props) {
    use(params);
    const { projectId, project, search } = useProjectWorkspace();
    return (
        <MatterObligationsView
            projectId={projectId}
            documents={project?.documents ?? []}
            search={search}
        />
    );
}
