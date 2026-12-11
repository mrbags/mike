"use client";

import { use } from "react";
import { MatterPartiesView } from "@/app/components/intake/MatterPartiesView";
import { useProjectWorkspace } from "@/app/components/projects/ProjectWorkspace";

interface Props {
    params: Promise<{ id: string }>;
}

export default function ProjectPartiesPage({ params }: Props) {
    use(params);
    const { projectId, search } = useProjectWorkspace();
    return <MatterPartiesView projectId={projectId} search={search} />;
}
