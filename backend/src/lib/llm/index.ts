import { createServerSupabase } from "../supabase";
import { assertModelAllowedForMatter } from "./matterPrivilege";
import { completeWithProvider, streamWithProvider } from "./providers";
import type {
    StreamChatParams,
    StreamChatResult,
    UsageContext,
    UserApiKeys,
} from "./types";

export * from "./types";
export * from "./models";

/** Refuses, before anything is sent, a model a privileged matter rules out. */
function checkMatter(model: string, usage: UsageContext): Promise<void> {
    return assertModelAllowedForMatter(createServerSupabase, {
        model,
        matter: usage.matter,
        userId: usage.userId,
    });
}

/**
 * Who a call's tokens are recorded against is required here, the door every
 * caller uses, so a new call site cannot go unrecorded.
 */
export async function streamChatWithTools(
    params: StreamChatParams & { usage: UsageContext },
): Promise<StreamChatResult> {
    await checkMatter(params.model, params.usage);
    return streamWithProvider(params);
}

export async function completeText(params: {
    model: string;
    systemPrompt?: string;
    user: string;
    maxTokens?: number;
    abortSignal?: AbortSignal;
    apiKeys?: UserApiKeys;
    usage: UsageContext;
}): Promise<string> {
    await checkMatter(params.model, params.usage);
    return completeWithProvider(params);
}
