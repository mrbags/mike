import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A small PostgREST stand-in: eq/in filters over in-memory tables.
type Row = Record<string, unknown>;
const tables = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  errors: {} as Record<string, unknown>,
}));

function makeDb() {
  return {
    from: (table: string) => {
      const filters: ((row: Row) => boolean)[] = [];
      const run = () =>
        tables.errors[table]
          ? { data: null, error: tables.errors[table] }
          : {
              data: (tables.rows[table] ?? []).filter((row) =>
                filters.every((keep) => keep(row)),
              ),
              error: null,
            };
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => {
          filters.push((row) => row[column] === value);
          return query;
        },
        in: (column: string, values: unknown[]) => {
          filters.push((row) => values.includes(row[column]));
          return query;
        },
        maybeSingle: async () => {
          const { data, error } = run();
          return { data: data?.[0] ?? null, error };
        },
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve(run()).then(resolve),
      };
      return query;
    },
  };
}

vi.mock("../supabase", () => ({ createServerSupabase: () => makeDb() }));
const provider = vi.hoisted(() => ({
  streamWithProvider: vi.fn(async () => ({ fullText: "ok" })),
  completeWithProvider: vi.fn(async () => "ok"),
}));
vi.mock("./providers", () => provider);

import { completeText, streamChatWithTools } from "./index";
import {
  approvableProviders,
  isLocalModel,
  loadMatterModelPolicy,
  modelAllowedByPolicy,
  PrivilegedMatterError,
} from "./matterPrivilege";
import { resetModelRegistryCache } from "./registry";
import type { MatterScope } from "./types";

const db = makeDb() as never;
const send = (model: string, matter: MatterScope) =>
  completeText({
    model,
    user: "privileged text",
    usage: { userId: "u1", orgId: null, surface: "chat", matter },
  });

beforeEach(() => {
  vi.stubEnv("OLLAMA_BASE_URL", "http://localhost:11434/v1");
  provider.completeWithProvider.mockClear();
  provider.streamWithProvider.mockClear();
  tables.errors = {};
  tables.rows = {
    projects: [
      { id: "secret", org_id: null, privileged: true },
      { id: "open", org_id: null, privileged: false },
      { id: "firm-secret", org_id: "firm", privileged: true },
    ],
    organizations: [
      { id: "firm", kind: "team", zero_retention_providers: ["openai"] },
    ],
    user_profiles: [{ user_id: "u1", zero_retention_providers: ["claude"] }],
    documents: [
      { id: "doc-secret", project_id: "secret" },
      { id: "doc-open", project_id: "open" },
      { id: "doc-library", project_id: null },
    ],
    chats: [{ id: "chat-1", project_id: null }],
    chat_messages: [
      { chat_id: "chat-1", role: "user", files: [{ document_id: "doc-secret" }] },
    ],
    word_chat_messages: [
      { chat_id: "word-1", role: "user", files: [{ document_id: "doc-secret" }] },
    ],
    tabular_reviews: [
      { id: "review-1", project_id: null, document_ids: ["doc-secret"] },
      { id: "review-2", project_id: "secret", document_ids: null },
    ],
    tabular_review_chats: [{ id: "tab-1", review_id: "review-1" }],
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetModelRegistryCache();
});

describe("the gate on every model call", () => {
  const privileged: [string, MatterScope][] = [
    ["the project", { projectIds: ["secret"] }],
    ["a document of it", { documentIds: ["doc-library", "doc-secret"] }],
    ["a review of its documents", { reviewIds: ["review-1"] }],
    ["a review filed in it", { reviewIds: ["review-2"] }],
    ["a chat with its document attached earlier", { conversations: [{ surface: "chat", id: "chat-1" }] }],
    ["a Word chat with its document", { conversations: [{ surface: "word", id: "word-1" }] }],
    ["a chat about a review of it", { conversations: [{ surface: "tabular", id: "tab-1" }] }],
    ["another project alongside it", { projectIds: ["open"], documentIds: ["doc-secret"] }],
  ];

  it.each(privileged)("refuses an unapproved provider for %s", async (_name, matter) => {
    await expect(send("gpt-6-astra", matter)).rejects.toBeInstanceOf(PrivilegedMatterError);
    await expect(
      streamChatWithTools({
        model: "gpt-6-astra",
        systemPrompt: "",
        messages: [],
        usage: { userId: "u1", orgId: null, surface: "chat", matter },
      }),
    ).rejects.toBeInstanceOf(PrivilegedMatterError);
    expect(provider.completeWithProvider).not.toHaveBeenCalled();
    expect(provider.streamWithProvider).not.toHaveBeenCalled();
  });

  it.each(privileged)("allows an approved provider and a local model for %s", async (_name, matter) => {
    await expect(send("claude-opus-5-5", matter)).resolves.toBe("ok");
    await expect(send("ollama/qwen3.6", matter)).resolves.toBe("ok");
  });

  it("leaves everything else alone", async () => {
    await expect(send("gpt-6-astra", {})).resolves.toBe("ok");
    await expect(
      send("gpt-6-astra", { projectIds: ["open", null], documentIds: ["doc-open", "doc-library"] }),
    ).resolves.toBe("ok");
  });

  it("follows the organization's approvals, not the person's, for its projects", async () => {
    await expect(send("gpt-6-astra", { projectIds: ["firm-secret"] })).resolves.toBe("ok");
    await expect(send("claude-opus-5-5", { projectIds: ["firm-secret"] })).rejects.toBeInstanceOf(PrivilegedMatterError);
  });

  it("needs both approvals when matters under different rules meet", async () => {
    const both = { projectIds: ["secret", "firm-secret"] };
    await expect(send("gpt-6-astra", both)).rejects.toBeInstanceOf(PrivilegedMatterError);
    await expect(send("claude-opus-5-5", both)).rejects.toBeInstanceOf(PrivilegedMatterError);
  });

  it.each(["projects", "documents", "user_profiles"])(
    "sends nothing when reading %s fails",
    async (table) => {
      tables.errors[table] = { code: "57014", message: "statement timeout" };
      await expect(send("gpt-6-astra", { documentIds: ["doc-secret"] })).rejects.toThrow();
      expect(provider.completeWithProvider).not.toHaveBeenCalled();
    },
  );

  it("treats a database without the migration as having no privileged matters", async () => {
    tables.errors.projects = {
      code: "42703",
      message: "column projects.privileged does not exist",
    };
    expect(await loadMatterModelPolicy(db, { projectIds: ["secret"] }, "u1")).toBeNull();
  });
});

describe("local models", () => {
  it.each([
    ["http://localhost:11434/v1", true],
    ["http://ollama:11434/v1", true],
    ["http://host.docker.internal:11434/v1", true],
    ["http://192.168.1.20:11434/v1", true],
    ["https://ollama.com/v1", false],
    ["https://gpu.example.com/v1", false],
    ["http://8.8.8.8:11434/v1", false],
    ["not a url", false],
  ])("an Ollama server at %s is local: %s", (url, local) => {
    vi.stubEnv("OLLAMA_BASE_URL", url);
    expect(isLocalModel("ollama/qwen3.6")).toBe(local);
  });

  it.each(["ollama/gpt-oss:120b-cloud", "ollama/glm-4.6:cloud"])(
    "%s runs on Ollama's servers, through the local one",
    (model) => {
      expect(isLocalModel(model)).toBe(false);
      expect(modelAllowedByPolicy({ approved: new Set() }, model)).toBe(false);
      expect(modelAllowedByPolicy({ approved: new Set(["ollama"]) }, model)).toBe(true);
    },
  );

  it("goes by a declared model's location, and approves a cloud one by its id", () => {
    vi.stubEnv(
      "MIKE_MODEL_CONFIG_JSON",
      JSON.stringify({
        models: [
          { id: "office", provider: "openai-compatible", location: "local", baseUrl: "http://gpu/v1" },
          { id: "hosted", provider: "openai-compatible", location: "cloud", baseUrl: "https://x.example/v1" },
        ],
      }),
    );
    resetModelRegistryCache();
    expect(isLocalModel("office")).toBe(true);
    expect(isLocalModel("hosted")).toBe(false);
    expect(modelAllowedByPolicy({ approved: new Set(["hosted"]) }, "hosted")).toBe(true);
    const ids = approvableProviders().map((item) => item.id);
    expect(ids).toContain("hosted");
    expect(ids).not.toContain("office");
  });
});
