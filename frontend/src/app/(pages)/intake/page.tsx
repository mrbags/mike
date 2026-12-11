"use client";

import { IntakeListView } from "@/app/components/intake/IntakeListView";
import { useWorkspaceParam } from "@/app/contexts/WorkspaceContext";

export default function IntakePage() {
    const workspace = useWorkspaceParam();
    // The list, search and open dialog belong to the active workspace.
    return <IntakeListView key={workspace ?? "personal"} />;
}
