"use client";

import { AlertTriangle, Siren } from "lucide-react";
import type {
    IntakeEmergencyResource,
    IntakeUrgency,
} from "@/app/lib/mikeApi";
import { URGENCY_LABEL } from "@/app/lib/intake";
import { cn } from "@/app/lib/utils";

interface Props {
    urgency: IntakeUrgency;
    reasons: string[];
    resources: IntakeEmergencyResource[];
    className?: string;
}

/**
 * The help a person needs right away. Shown the moment the screen flags
 * something, before the intake is saved.
 */
export function IntakeEmergencyNotice({ urgency, reasons, resources, className }: Props) {
    if (urgency === "routine" || resources.length === 0) return null;
    const emergency = urgency === "emergency";
    const Icon = emergency ? Siren : AlertTriangle;
    return (
        <div
            role="alert"
            className={cn(
                "rounded-2xl px-4 py-3 text-sm",
                emergency ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900",
                className,
            )}
        >
            <p className="flex items-center gap-2 font-medium">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {URGENCY_LABEL[urgency]}: {reasons.join("; ")}
            </p>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-6">
                {resources.map((resource) => (
                    <li key={resource.id} className="[overflow-wrap:anywhere]">
                        {resource.label}
                    </li>
                ))}
            </ul>
        </div>
    );
}
