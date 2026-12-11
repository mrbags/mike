// Client-detail redaction ("Redact client details before sending to AI").
//
// When a user turns this on, every model call made with their credentials
// swaps names, organizations, contact details and identifiers for
// placeholders such as [PERSON_k3x9_1] before anything leaves the server, and
// swaps the originals back into what the model returns. Detection runs
// locally through stella anonymize (@stll/anonymize, Apache-2.0,
// https://github.com/stella/anonymize); it makes no network or model calls.
//
// One redactor serves one provider request (one streamWithProvider or
// completeWithProvider call, retries included), so a name gets the same
// placeholder in the system prompt, every message and every tool result of
// that request. The placeholder map holds the client's original details: it
// lives only in this process for the duration of the request and must never
// be logged, persisted or attached to an error report.
//
// The wrapper below rewrites the provider-neutral StreamChatParams, so it
// covers both model layers (the AI SDK on the web, Pi on the desktop):
//   * outbound: system prompt, messages, stored reasoning, tool results;
//   * inbound: streamed text and reasoning, tool-call inputs (restored before
//     the tool runs, so a search for [PERSON_k3x9_1] searches for the name),
//     web-search queries shown to the user, the final text, and the answer
//     handed to a follow-up check.
//
// Redaction is fail-closed: when the detector cannot load or cannot process a
// text, the request stops with an explanation instead of sending the
// original text.

import { randomInt } from "node:crypto";
import { UserFacingError } from "../userFacingError";
import type {
  CompleteProviderParams,
  NormalizedToolCall,
  ProviderWebSearchEvent,
  StreamChatParams,
  StreamChatResult,
} from "./types";

/** What the redactor needs from a stella anonymize session. */
export type RedactionEngineSession = {
  redact(text: string): { text: string; map: ReadonlyMap<string, string> };
};

/** Creates one isolated session; see `createStellaEngine`. */
export type RedactionEngine = (sessionId: string) => RedactionEngineSession;

export class ClientRedactionUnavailableError extends UserFacingError {
  constructor(options?: ErrorOptions) {
    super(
      "Client details could not be redacted, so nothing was sent to the AI model. Try again, or turn off \"Redact client details\" in Settings > Features.",
      options,
    );
    this.name = "ClientRedactionUnavailableError";
  }
}

// Kept as written: legal analysis depends on them and they rarely identify a
// client on their own. Everything else the detector finds is replaced.
const KEPT_LABELS = ["date", "monetary amount", "country"] as const;

// Jurisdictions the detector reports as addresses. Replacing "North Carolina"
// would hide which law applies, so these stay readable.
const US_JURISDICTIONS = new Set(
  [
    "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado",
    "Connecticut", "Delaware", "Florida", "Georgia", "Hawaii", "Idaho",
    "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine",
    "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi",
    "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey",
    "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio",
    "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina",
    "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia",
    "Washington", "West Virginia", "Wisconsin", "Wyoming",
    "District of Columbia", "Puerto Rico", "Guam", "United States",
    "United States of America", "U.S.", "USA",
  ].map((name) => name.toLowerCase()),
);

function isKeptValue(original: string): boolean {
  return US_JURISDICTIONS.has(original.trim().toLowerCase());
}

const SESSION_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function newSessionId(): string {
  let id = "";
  for (let i = 0; i < 4; i += 1)
    id += SESSION_ALPHABET[randomInt(SESSION_ALPHABET.length)];
  return id;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The longest a placeholder can be, for holding back a partial one in a stream. */
const MAX_PLACEHOLDER_LENGTH = 64;

export class ClientRedactor {
  private readonly session: RedactionEngineSession;
  private readonly placeholderToOriginal = new Map<string, string>();
  private readonly placeholderPattern: RegExp;
  /** Originals longest first, for the whole-word sweep in `redact`. */
  private sweep: Array<[pattern: RegExp, placeholder: string]> = [];

  constructor(engine: RedactionEngine, readonly sessionId = newSessionId()) {
    this.session = engine(sessionId);
    this.placeholderPattern = new RegExp(
      `\\[[A-Z][A-Z_]*_${escapeRegExp(sessionId)}_\\d+\\]`,
      "g",
    );
  }

  /** How many distinct details this request has replaced so far. */
  get replacedCount(): number {
    return this.placeholderToOriginal.size;
  }

  redact(text: string): string {
    if (!text) return text;
    // The detector refuses text that already holds this session's
    // placeholders, which a model can echo back; detect on the originals.
    const input = this.restore(text);
    let result: ReturnType<RedactionEngineSession["redact"]>;
    try {
      result = this.session.redact(input);
    } catch (error) {
      throw new ClientRedactionUnavailableError({ cause: error });
    }
    let redacted = result.text;
    let learned = false;
    for (const [placeholder, original] of result.map) {
      if (isKeptValue(original)) {
        redacted = redacted.split(placeholder).join(original);
        continue;
      }
      if (!this.placeholderToOriginal.has(placeholder)) {
        this.placeholderToOriginal.set(placeholder, original);
        learned = true;
      }
    }
    if (learned) {
      this.sweep = [...this.placeholderToOriginal]
        .filter(([, original]) => original.trim().length >= 3)
        .sort((a, b) => b[1].length - a[1].length)
        .map(([placeholder, original]): [RegExp, string] => [
          new RegExp(
            `(?<![\\p{L}\\p{N}])${escapeRegExp(original)}(?![\\p{L}\\p{N}])`,
            "gu",
          ),
          placeholder,
        ]);
    }
    // A name the detector found in one message is replaced everywhere it
    // appears as a whole word, even where the surrounding text gave the
    // detector no cue.
    for (const [pattern, placeholder] of this.sweep)
      redacted = redacted.replace(pattern, () => placeholder);
    return redacted;
  }

  restore(text: string): string {
    if (!text || this.placeholderToOriginal.size === 0) return text;
    return text.replace(
      this.placeholderPattern,
      (placeholder) => this.placeholderToOriginal.get(placeholder) ?? placeholder,
    );
  }

  /** Restore every string inside a JSON-like value (a tool call's input). */
  restoreDeep<T>(value: T): T {
    if (typeof value === "string") return this.restore(value) as T;
    if (Array.isArray(value)) return value.map((item) => this.restoreDeep(item)) as T;
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value)) out[key] = this.restoreDeep(item);
      return out as T;
    }
    return value;
  }

  /**
   * Restores a streamed text whose deltas can split a placeholder: holds
   * back an unfinished "[…" until it is complete or clearly not one.
   */
  streamRestorer(): { push(delta: string): string; flush(): string } {
    let pending = "";
    return {
      push: (delta: string) => {
        pending += delta;
        const open = pending.lastIndexOf("[");
        let ready = pending;
        if (
          open !== -1 &&
          !pending.includes("]", open) &&
          pending.length - open < MAX_PLACEHOLDER_LENGTH
        ) {
          ready = pending.slice(0, open);
          pending = pending.slice(open);
        } else {
          pending = "";
        }
        return this.restore(ready);
      },
      flush: () => {
        const rest = pending;
        pending = "";
        return this.restore(rest);
      },
    };
  }
}

// The part of stella anonymize's native Node API this module uses. Declared
// here because the package's export map points "./native-node" at an
// internal declaration chunk (4.0.0), so its own types do not resolve.
type StellaPipeline = {
  createRedactionSession(sessionId: string): {
    redact_text(
      text: string,
      options: { operators: Record<string, "keep"> },
    ): {
      redaction: {
        redactedText: string;
        redactionMap: ReadonlyMap<string, string>;
      };
    };
  };
};
type StellaModule = {
  createPipeline(options: { language: "en" }): Promise<StellaPipeline>;
};

let pipelinePromise: Promise<StellaPipeline> | null = null;

/**
 * The English stella anonymize pipeline, loaded once per process. A failed
 * load is not cached, so a transient failure does not disable redaction for
 * the life of the server.
 */
function loadPipeline(): Promise<StellaPipeline> {
  pipelinePromise ??= import("@stll/anonymize/native-node")
    .then((stella) =>
      (stella as unknown as StellaModule).createPipeline({ language: "en" }),
    )
    .catch((error: unknown) => {
      pipelinePromise = null;
      throw error;
    });
  return pipelinePromise;
}

const OPERATORS = Object.fromEntries(
  KEPT_LABELS.map((label) => [label, "keep" as const]),
);

/** The production engine: stella anonymize's native Node pipeline. */
export async function createStellaEngine(): Promise<RedactionEngine> {
  let pipeline: StellaPipeline;
  try {
    pipeline = await loadPipeline();
  } catch (error) {
    throw new ClientRedactionUnavailableError({ cause: error });
  }
  return (sessionId) => {
    const session = pipeline.createRedactionSession(sessionId);
    return {
      redact(text) {
        const result = session.redact_text(text, { operators: OPERATORS });
        return {
          text: result.redaction.redactedText,
          map: result.redaction.redactionMap,
        };
      },
    };
  };
}

export async function createClientRedactor(
  engine?: RedactionEngine,
): Promise<ClientRedactor> {
  return new ClientRedactor(engine ?? (await createStellaEngine()));
}

function restoreWebSearchEvent(
  redactor: ClientRedactor,
  event: ProviderWebSearchEvent,
): ProviderWebSearchEvent {
  if ("query" in event && typeof event.query === "string")
    return { ...event, query: redactor.restore(event.query) };
  return event;
}

/**
 * The same request with its outbound text redacted and its inbound text
 * restored. `flush` emits any streamed text still held back.
 */
export function redactStreamParams(
  params: StreamChatParams,
  redactor: ClientRedactor,
): { params: StreamChatParams; flush: () => void } {
  const callbacks = params.callbacks;
  const content = redactor.streamRestorer();
  const reasoning = redactor.streamRestorer();
  const flushContent = () => {
    const rest = content.flush();
    if (rest) callbacks?.onContentDelta?.(rest);
  };
  const flushReasoning = () => {
    const rest = reasoning.flush();
    if (rest) callbacks?.onReasoningDelta?.(rest);
  };
  const restoreCall = (call: NormalizedToolCall): NormalizedToolCall => ({
    ...call,
    input: redactor.restoreDeep(call.input),
  });

  const redacted: StreamChatParams = {
    ...params,
    systemPrompt: redactor.redact(params.systemPrompt),
    messages: params.messages.map((message) => ({
      ...message,
      content: redactor.redact(message.content),
      ...(message.reasoning !== undefined
        ? { reasoning: redactor.redact(message.reasoning) }
        : {}),
    })),
    runTools: params.runTools
      ? async (calls) => {
          const results = await params.runTools!(calls.map(restoreCall));
          return results.map((result) => ({
            ...result,
            content: redactor.redact(result.content),
          }));
        }
      : undefined,
    followUp: params.followUp
      ? (answer) => params.followUp!(redactor.restore(answer))
      : undefined,
    callbacks: callbacks && {
      ...callbacks,
      onContentDelta: callbacks.onContentDelta
        ? (delta) => {
            const ready = content.push(delta);
            if (ready) callbacks.onContentDelta!(ready);
          }
        : undefined,
      onReasoningDelta: callbacks.onReasoningDelta
        ? (delta) => {
            const ready = reasoning.push(delta);
            if (ready) callbacks.onReasoningDelta!(ready);
          }
        : undefined,
      onReasoningBlockEnd: callbacks.onReasoningBlockEnd
        ? () => {
            flushReasoning();
            callbacks.onReasoningBlockEnd!();
          }
        : undefined,
      onStopNotice: callbacks.onStopNotice
        ? (text) => {
            flushContent();
            callbacks.onStopNotice!(text);
          }
        : undefined,
      onToolInputStart: callbacks.onToolInputStart
        ? (call) => {
            flushContent();
            callbacks.onToolInputStart!(call);
          }
        : undefined,
      onToolCallStart: callbacks.onToolCallStart
        ? (call) => {
            flushContent();
            callbacks.onToolCallStart!(restoreCall(call));
          }
        : undefined,
      onWebSearch: callbacks.onWebSearch
        ? (event) => callbacks.onWebSearch!(restoreWebSearchEvent(redactor, event))
        : undefined,
      onUsage: callbacks.onUsage
        ? (usage, finishReason) => {
            flushContent();
            flushReasoning();
            callbacks.onUsage!(usage, finishReason);
          }
        : undefined,
    },
  };
  return {
    params: redacted,
    flush: () => {
      flushReasoning();
      flushContent();
    },
  };
}

/** Run one streamed request through `redactor`. */
export async function streamRedacted(
  params: StreamChatParams,
  redactor: ClientRedactor,
  stream: (params: StreamChatParams) => Promise<StreamChatResult>,
): Promise<StreamChatResult> {
  const { params: redacted, flush } = redactStreamParams(params, redactor);
  // Flush whatever a stream held back, also when it fails part-way, so the
  // partial answer a caller keeps is complete.
  try {
    const result = await stream(redacted);
    return { ...result, fullText: redactor.restore(result.fullText) };
  } finally {
    flush();
  }
}

export function redactCompleteParams(
  params: CompleteProviderParams,
  redactor: ClientRedactor,
): CompleteProviderParams {
  return {
    ...params,
    systemPrompt:
      params.systemPrompt === undefined
        ? undefined
        : redactor.redact(params.systemPrompt),
    user: redactor.redact(params.user),
  };
}
