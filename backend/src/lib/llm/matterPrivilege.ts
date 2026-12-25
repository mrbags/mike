// Privileged matters.
//
// A project (a matter) can be marked privileged (projects.privileged). From
// then on, anything of that matter may only be sent to a model that runs
// locally or to a provider the workspace has recorded as holding a
// zero-retention agreement with it. The rule is enforced at the two doors
// every model call goes through (streamChatWithTools and completeText in
// ./index.ts): each call states whose matter it carries (UsageContext.matter,
// a required field, so a new call site cannot forget), and a call that
// breaks the rule never leaves the server. The checks callers make earlier
// only turn that refusal into a friendlier one.
//
// Who approves providers follows whose keys the work runs on: an
// organization's owners and admins for its matters, and the person
// themselves in Personal. The agreement belongs to the account behind the
// key, so nobody else's approval can stand in for it.

import { uniqueIds, selectInBatches } from "../batchedQuery";
import { teamOrgIdOf } from "../personalOrgs";
import { isPrivateIpv4 } from "../privateIp";
import type { Db } from "../supabase";
import { ACCOUNT_MODEL_LABELS, providerForModel } from "./models";
import { ProviderConfigurationError } from "./providerErrors";
import { ollamaBaseUrl } from "./providerConfig";
import { getConfiguredModel, loadModelRegistry } from "./registry";
import type { MatterScope, Provider } from "./types";

/** What a privileged matter allows; null where nothing is privileged. */
export type MatterModelPolicy = {
  /** Approval keys (approvalKeyForModel) every matter involved accepts. */
  approved: ReadonlySet<string>;
};

/** For a call that carries nothing from any matter. */
export const NO_MATTER: MatterScope = Object.freeze({});

/** A model call refused because of a privileged matter. */
export class PrivilegedMatterError extends ProviderConfigurationError {}

export const PRIVILEGED_MODEL_REFUSED_DETAIL =
  "This project is marked privileged, so it only uses local models and providers approved as zero-retention. Select another model, or approve this provider in Settings → Model Preferences.";

export const PRIVILEGED_MODEL_REQUIRED_DETAIL =
  "This project is marked privileged. Select a local model, or a model from a provider approved as zero-retention in Settings → Model Preferences.";

// ---------------------------------------------------------------------------
// Which models count
// ---------------------------------------------------------------------------

/** Ollama's hosted models are reached through a local server under a cloud tag. */
const OLLAMA_CLOUD_TAG = /(?:^|[:-])cloud$/i;

/** Whether the deployment's Ollama server is on this machine or its network. */
export function ollamaServerIsLocal(): boolean {
  let host: string;
  try {
    host = new URL(ollamaBaseUrl()).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (host === "[::1]") return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return isPrivateIpv4(host);
  // A bare name ("ollama", "localhost") is a Compose service or this machine.
  return (
    /^[a-z0-9_-]+$/.test(host) ||
    /\.(?:local|internal|localhost|lan)$/.test(host)
  );
}

/** A model whose requests stay on machines the deployment runs. */
export function isLocalModel(model: string): boolean {
  const configured = getConfiguredModel(model);
  if (configured) return configured.location === "local";
  return (
    providerForModel(model) === "ollama" &&
    !OLLAMA_CLOUD_TAG.test(model) &&
    ollamaServerIsLocal()
  );
}

/**
 * What an approval names: the provider, whose account holds the agreement,
 * or, for a model the deployment declares, the model itself, since each one
 * has an endpoint of its own.
 */
export function approvalKeyForModel(model: string): string {
  return getConfiguredModel(model) ? model : providerForModel(model);
}

export function modelAllowedByPolicy(
  policy: MatterModelPolicy | null | undefined,
  model: string,
): boolean {
  return (
    !policy ||
    isLocalModel(model) ||
    policy.approved.has(approvalKeyForModel(model))
  );
}

const APPROVABLE_PROVIDERS: Record<
  Exclude<Provider, "openai-compatible">,
  string
> = {
  claude: "Anthropic (Claude)",
  gemini: "Google (Gemini)",
  openai: "OpenAI",
  mistral: "Mistral AI",
  openrouter: "OpenRouter",
  vercel: "Vercel AI Gateway",
  "opencode-go": "OpenCode Go",
  ...ACCOUNT_MODEL_LABELS,
  ollama: "Ollama cloud or remote models",
};

/** Everything that can be approved. Local models never need it. */
export function approvableProviders(): { id: string; label: string }[] {
  return [
    ...Object.entries(APPROVABLE_PROVIDERS).map(([id, label]) => ({
      id,
      label,
    })),
    ...loadModelRegistry()
      .models.filter((model) => model.location === "cloud")
      .map((model) => ({ id: model.id, label: model.label || model.id })),
  ];
}

// ---------------------------------------------------------------------------
// Approvals
// ---------------------------------------------------------------------------

/**
 * The database has not run the migration yet, so nobody can have marked a
 * matter privileged or approved a provider there.
 */
export function isMatterPrivilegeNotMigrated(error: unknown): boolean {
  const { code, message } = (error ?? {}) as {
    code?: unknown;
    message?: unknown;
  };
  return (
    (code === "42703" || code === "PGRST204") &&
    typeof message === "string" &&
    /\bprivileged\b|zero_retention_providers/.test(message)
  );
}

/** Whose approvals: a team organization's, or a person's own. */
export type ApprovalOwner = { orgId: string } | { userId: string };

export async function loadZeroRetentionApprovals(
  db: Db,
  owner: ApprovalOwner,
): Promise<string[]> {
  const query =
    "orgId" in owner
      ? db
          .from("organizations")
          .select("zero_retention_providers")
          .eq("id", owner.orgId)
      : db
          .from("user_profiles")
          .select("zero_retention_providers")
          .eq("user_id", owner.userId);
  const { data, error } = await query.maybeSingle();
  if (error) {
    if (isMatterPrivilegeNotMigrated(error)) return [];
    throw new Error("Failed to read the zero-retention approvals", {
      cause: error,
    });
  }
  const stored = (data as { zero_retention_providers?: unknown } | null)
    ?.zero_retention_providers;
  return Array.isArray(stored)
    ? stored.filter((id): id is string => typeof id === "string")
    : [];
}

// ---------------------------------------------------------------------------
// The matters a call carries
// ---------------------------------------------------------------------------

/** Several scopes as one. */
export function mergeMatterScopes(
  ...scopes: (MatterScope | null | undefined)[]
): MatterScope {
  const list = <K extends keyof MatterScope>(key: K) =>
    scopes.flatMap((scope) => [...(scope?.[key] ?? [])]);
  return {
    projectIds: list("projectIds") as MatterScope["projectIds"],
    documentIds: list("documentIds") as string[],
    reviewIds: list("reviewIds") as string[],
    conversations: list("conversations") as MatterScope["conversations"],
  };
}

/** What a chat turn draws on: its project, its attachments and its history. */
export function chatMatterScope(args: {
  projectId?: string | null;
  messages: readonly { files?: { document_id?: string | null }[] | null }[];
  chatId: string | null;
  surface?: "chat" | "word";
  documentIds?: readonly (string | null | undefined)[];
}): MatterScope {
  return {
    projectIds: [args.projectId],
    documentIds: uniqueIds([
      ...(args.documentIds ?? []),
      ...args.messages.flatMap((message) =>
        (message.files ?? []).map((file) => file.document_id),
      ),
    ]),
    conversations: args.chatId
      ? [{ surface: args.surface ?? "chat", id: args.chatId }]
      : [],
  };
}

type FailedRead = { code?: unknown; message?: unknown };

function readFailure(what: string, error: unknown): Error {
  return new Error(`Failed to read ${what} for the privileged check`, {
    cause: error as FailedRead,
  });
}

/** Documents attached to a stored conversation, and the review it is about. */
async function conversationContents(
  db: Db,
  conversations: NonNullable<MatterScope["conversations"]>,
): Promise<{ projectIds: string[]; documentIds: string[]; reviewIds: string[] }> {
  const projectIds: string[] = [];
  const documentIds: string[] = [];
  const reviewIds: string[] = [];
  for (const { surface, id } of conversations) {
    if (surface === "tabular") {
      const { data, error } = await db
        .from("tabular_review_chats")
        .select("review_id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw readFailure("the review chat", error);
      const reviewId = (data as { review_id?: string | null } | null)?.review_id;
      if (reviewId) reviewIds.push(reviewId);
      continue;
    }
    if (surface === "chat") {
      const { data, error } = await db
        .from("chats")
        .select("project_id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw readFailure("the chat", error);
      const projectId = (data as { project_id?: string | null } | null)
        ?.project_id;
      if (projectId) projectIds.push(projectId);
    }
    const { data, error } = await db
      .from(surface === "word" ? "word_chat_messages" : "chat_messages")
      .select("files")
      .eq("chat_id", id)
      .eq("role", "user");
    if (error) throw readFailure("the chat's attachments", error);
    for (const row of (data ?? []) as { files?: unknown }[]) {
      if (!Array.isArray(row.files)) continue;
      for (const file of row.files as { document_id?: unknown }[]) {
        if (typeof file?.document_id === "string")
          documentIds.push(file.document_id);
      }
    }
  }
  return { projectIds, documentIds, reviewIds };
}

/** A review's own project, and the documents its rows are read from. */
async function reviewContents(
  db: Db,
  reviewIds: string[],
): Promise<{ projectIds: string[]; documentIds: string[] }> {
  const projectIds: string[] = [];
  const documentIds: string[] = [];
  for (const reviewId of uniqueIds(reviewIds)) {
    const { data, error } = await db
      .from("tabular_reviews")
      .select("project_id, document_ids")
      .eq("id", reviewId)
      .maybeSingle();
    if (error) throw readFailure("the tabular review", error);
    const review = data as {
      project_id?: string | null;
      document_ids?: unknown;
    } | null;
    if (review?.project_id) projectIds.push(review.project_id);
    if (Array.isArray(review?.document_ids)) {
      documentIds.push(
        ...review.document_ids.filter(
          (id): id is string => typeof id === "string",
        ),
      );
    }
  }
  return { projectIds, documentIds };
}

async function privilegedProjects(
  db: Db,
  projectIds: Iterable<string | null | undefined>,
): Promise<{ id: string; org_id: string | null }[]> {
  try {
    const rows = await selectInBatches(
      "privileged matters",
      projectIds,
      (batch) =>
        db
          .from("projects")
          .select("id, org_id, privileged")
          .in("id", batch)
          .eq("privileged", true),
    );
    // Filtered here too: the answer decides whether a model may be used.
    return (
      rows as { id: string; org_id: string | null; privileged?: unknown }[]
    ).filter((row) => row.privileged === true);
  } catch (error) {
    const cause = (error as { cause?: unknown }).cause;
    if (isMatterPrivilegeNotMigrated(cause)) return [];
    throw error;
  }
}

/**
 * What `matter` allows `userId` to run on, or null when nothing in it is
 * privileged. A read that fails throws: answering "not privileged" would
 * send the matter to a provider it must not reach.
 */
export async function loadMatterModelPolicy(
  db: Db,
  matter: MatterScope | null | undefined,
  userId: string,
): Promise<MatterModelPolicy | null> {
  if (!matter) return null;
  // The project itself first: it answers most calls without another read.
  let privileged = await privilegedProjects(db, matter.projectIds ?? []);
  if (privileged.length === 0) {
    const chats = await conversationContents(db, matter.conversations ?? []);
    const reviews = await reviewContents(db, [
      ...(matter.reviewIds ?? []),
      ...chats.reviewIds,
    ]);
    const documents = (await selectInBatches(
      "privileged matter documents",
      [
        ...(matter.documentIds ?? []),
        ...chats.documentIds,
        ...reviews.documentIds,
      ],
      (batch) => db.from("documents").select("id, project_id").in("id", batch),
    )) as { project_id?: string | null }[];
    const checked = new Set(uniqueIds(matter.projectIds ?? []));
    privileged = await privilegedProjects(
      db,
      [
        ...chats.projectIds,
        ...reviews.projectIds,
        ...documents.map((document) => document.project_id),
      ].filter((id) => !!id && !checked.has(id)),
    );
  }
  if (privileged.length === 0) return null;

  const owners = new Map<string, ApprovalOwner>();
  for (const orgId of new Set(privileged.map((project) => project.org_id))) {
    const teamOrgId = await teamOrgIdOf(db, orgId);
    owners.set(teamOrgId ?? "", teamOrgId ? { orgId: teamOrgId } : { userId });
  }
  const lists = await Promise.all(
    [...owners.values()].map((owner) => loadZeroRetentionApprovals(db, owner)),
  );
  return {
    approved: new Set(
      lists[0].filter((id) => lists.every((list) => list.includes(id))),
    ),
  };
}

/** The gate itself: throws unless `model` may be given what `matter` holds. */
export async function assertModelAllowedForMatter(
  db: () => Db,
  args: {
    model: string;
    matter: MatterScope | undefined;
    userId: string;
  },
): Promise<void> {
  const { matter } = args;
  if (
    !matter ||
    ![
      matter.projectIds?.some(Boolean),
      matter.documentIds?.length,
      matter.reviewIds?.length,
      matter.conversations?.length,
    ].some(Boolean) ||
    isLocalModel(args.model)
  )
    return;
  const policy = await loadMatterModelPolicy(db(), matter, args.userId);
  if (!modelAllowedByPolicy(policy, args.model))
    throw new PrivilegedMatterError(PRIVILEGED_MODEL_REFUSED_DETAIL);
}
