import {
  loadMatterModelPolicy,
  modelAllowedByPolicy,
} from "../../lib/llm/matterPrivilege";
import type { MatterScope } from "../../lib/llm/types";
import type { Db } from "../../lib/supabase";
import { getUserModelSettings } from "./user.settings";
import {
  resolveEffectiveChatModel,
  resolveEffectiveReasoningLevel,
} from "../../lib/modelSelection";

/** Shared request → saved chat → profile selection, with no chat mutation.
 * Callers authorize their chat before calling, and own persistence afterwards.
 * In particular Word's local-only mode must not acquire a persistence side effect.
 */
export async function resolveUserChatSelection(
  db: Db,
  args: {
    userId: string;
    requestedModel?: string | null;
    requestedReasoning?: unknown;
    chatModel?: string | null;
    chatReasoningLevel?: unknown;
    /** The organization the chat belongs to, whose keys it then runs on. */
    orgId?: string | null;
    /** The matters the chat draws on; a privileged one limits its models. */
    matter: MatterScope;
  },
) {
  const [settings, matterPolicy] = await Promise.all([
    getUserModelSettings(args.userId, db, { orgId: args.orgId }),
    loadMatterModelPolicy(db, args.matter, args.userId),
  ]);
  // A background preference the matter rules out gives way to its default,
  // which follows the chat's own (allowed) model.
  const allowed = (model: string | null) =>
    model && modelAllowedByPolicy(matterPolicy, model) ? model : null;
  const modelSettings = matterPolicy
    ? {
        ...settings,
        title_model: allowed(settings.title_model),
        subagent_model: allowed(settings.subagent_model),
      }
    : settings;
  const resolution = await resolveEffectiveChatModel({
    requested: args.requestedModel,
    chatModel: args.chatModel,
    lastSelectedModel: modelSettings.last_selected_chat_model,
    apiKeys: modelSettings.api_keys,
    userId: args.userId,
    db,
    orgId: args.orgId,
    matterPolicy,
  });
  if (!resolution.ok) return resolution;
  const selectedReasoningLevel = resolveEffectiveReasoningLevel({
    model: resolution.model,
    requested: args.requestedReasoning,
    chatReasoningLevel: args.chatReasoningLevel,
    lastSelectedReasoningLevel: modelSettings.last_selected_reasoning_level,
  });
  return {
    ok: true as const,
    modelSettings,
    selectedModel: resolution.model,
    selectedReasoningLevel,
  };
}
