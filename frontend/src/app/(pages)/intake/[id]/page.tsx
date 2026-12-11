"use client";

import { use } from "react";
import { IntakeDetailView } from "@/app/components/intake/IntakeDetailView";

interface Props {
    params: Promise<{ id: string }>;
}

export default function IntakeDetailPage({ params }: Props) {
    const { id } = use(params);
    return <IntakeDetailView key={id} intakeId={id} />;
}
