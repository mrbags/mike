// user client-detail redaction setting — implementation behind the module facade.
//
// Settings > Features > "Redact client details": when on, every model call
// made for this user replaces names and identifiers with placeholders before
// it leaves the server (lib/llm/clientRedaction.ts). Stored as
// user_profiles.redact_client_details and written through PATCH /user/profile.
import { type Db } from "./user.shared";

const COLUMN = "redact_client_details";

function isNotMigrated(error: unknown): boolean {
    const { code, message } = (error ?? {}) as {
        code?: unknown;
        message?: unknown;
    };
    return (
        (code === "42703" || code === "PGRST204") &&
        typeof message === "string" &&
        message.includes(COLUMN)
    );
}

/**
 * Whether the user asked for client details to be redacted. A database that
 * has not applied the migration reads as off, since nobody can have turned it
 * on there. Any other read failure throws: guessing "off" would send client
 * details the user asked to keep back.
 */
export async function loadClientDetailsRedaction(
    db: Db,
    userId: string,
): Promise<boolean> {
    const { data, error } = await db
        .from("user_profiles")
        .select(COLUMN)
        .eq("user_id", userId)
        .maybeSingle();
    if (error) {
        if (isNotMigrated(error)) return false;
        throw error;
    }
    return (data as { redact_client_details?: unknown } | null)
        ?.redact_client_details === true;
}

/** `apiKeys`, marked so model calls made with them redact client details. */
export function withClientDetailsRedaction<T extends object>(
    apiKeys: T,
    redact: boolean,
): T & { redactClientDetails?: boolean } {
    return redact ? { ...apiKeys, redactClientDetails: true } : apiKeys;
}
