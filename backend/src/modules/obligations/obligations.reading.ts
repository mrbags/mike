// Reading a contract into a register. The request records the register as
// "reading" and queues a job, because a long contract takes minutes of model
// time; the job writes the terms and obligations and marks it ready, or
// failed with a sentence the person can act on.
//
// Each attempt has its own read_id. A job writes only while the register
// still carries the id it was started with, so a job the queue ran twice, or
// one a person has since restarted, cannot write over the newer reading.

import { abortable } from "../../lib/abortable";
import { recordAudit } from "../../lib/audit";
import { enqueueDbJob } from "../../lib/dbq/enqueue";
import { dbJobsEnabled } from "../../lib/dbq/runner";
import type { DbJob } from "../../lib/dbq/types";
import { completeText } from "../../lib/llm";
import { logError } from "../../lib/log";
import {
    loadMatterModelPolicy,
    PRIVILEGED_MODEL_REFUSED_DETAIL,
    PrivilegedMatterError,
} from "../../lib/llm/matterPrivilege";
import { resolveEffectiveChatModel } from "../../lib/modelSelection";
import { reportError, setOperation } from "../../lib/observability/sentry";
import { getEffectiveApiKeys, getUserApiKeys } from "../../lib/providerCredentials/index";
import { safeError } from "../../lib/safeError";
import { failure, internalFailure, ok, type ServiceResult } from "../../lib/serviceResult";
import type { Db } from "../../lib/supabase";
import { readStoredDocumentText } from "../documents/documents.service";
import { loadClientDetailsRedaction, withClientDetailsRedaction } from "../user/user.service";
import {
    EXTRACTION_SYSTEM_PROMPT,
    extractionPrompt,
    MAX_OBLIGATIONS,
    parseReply,
    quoteFinder,
    type ContractTerms,
    type ExtractedObligation,
} from "./obligations.extract";
import { READ_INTERRUPTED, readAbandoned } from "./obligations.registers";
import { resolveProject, type Caller, type RegisterRow } from "./obligations.shared";

export const OBLIGATIONS_READ_JOB = "obligations.read";
/** Below the job queue's 10-minute stale claim, so one attempt runs at a time. */
const READ_TIMEOUT_MS = 9 * 60_000;
const MAX_REPLIES = 5;
const REPLY_TOKENS = 16_000;
/** About 150,000 tokens: past this many models cannot read it in one go. */
const MAX_CONTRACT_CHARS = 600_000;
const MAX_REGISTERS_PER_MATTER = 100;

type ReadPayload = {
    registerId: string;
    readId: string;
    userId: string;
    userEmail: string | null;
};

/** A reason written for the person; anything else becomes a general one. */
class ReadingRefused extends Error {}

async function loadApiKeys(db: Db, userId: string, orgId: string | null) {
    const [keys, redact] = await Promise.all([
        orgId ? getEffectiveApiKeys(userId, orgId, db) : getUserApiKeys(userId, db),
        loadClientDetailsRedaction(db, userId),
    ]);
    return withClientDetailsRedaction(keys, redact);
}

/** Record a contract to read and queue the reading. Also restarts a failed one. */
export async function readContract(
    db: Db,
    projectId: string,
    caller: Caller,
    body: { documentId?: unknown; model?: unknown },
): Promise<ServiceResult<{ registerId: string }>> {
    const project = await resolveProject(db, projectId, caller, "content.edit");
    if (!project.ok) return project;
    if (typeof body.documentId !== "string" || !body.documentId)
        return failure("validation", "Choose a contract from this project.");
    try {
        const { data: document, error: documentError } = await db
            .from("documents")
            .select("id, current_version_id")
            .eq("id", body.documentId)
            .eq("project_id", projectId)
            .is("archived_at", null)
            .maybeSingle();
        if (documentError) throw documentError;
        if (!document?.current_version_id)
            return failure("not_found", "That document is not in this project.");
        const { data: version, error: versionError } = await db
            .from("document_versions")
            .select("filename")
            .eq("id", document.current_version_id as string)
            .maybeSingle();
        if (versionError) throw versionError;

        const { data: rows, error: rowsError } = await db
            .from("contract_registers")
            .select("*")
            .eq("project_id", projectId);
        if (rowsError) throw rowsError;
        const registers = (rows ?? []) as RegisterRow[];
        const existing = registers.find((row) => row.document_id === document.id);
        if (existing?.state === "ready")
            return failure(
                "conflict",
                "This contract is already in the register. Delete it there first to read it again.",
            );
        if (existing?.state === "reading" && !readAbandoned(existing))
            return ok({ registerId: existing.id });
        if (!existing && registers.length >= MAX_REGISTERS_PER_MATTER)
            return failure("conflict", "This matter has reached the limit of contracts.");

        const { data: profile } = await db
            .from("user_profiles")
            .select("last_selected_chat_model")
            .eq("user_id", caller.userId)
            .maybeSingle();
        const model = await resolveEffectiveChatModel({
            requested: typeof body.model === "string" ? body.model : null,
            lastSelectedModel:
                (profile as { last_selected_chat_model?: string | null } | null)
                    ?.last_selected_chat_model ?? null,
            apiKeys: await loadApiKeys(db, caller.userId, project.data.orgId),
            userId: caller.userId,
            db,
            orgId: project.data.orgId,
            matterPolicy: await loadMatterModelPolicy(
                db,
                { projectIds: [projectId], documentIds: [body.documentId] },
                caller.userId,
            ),
        });
        if (!model.ok) return failure("validation", model.detail);

        const now = new Date().toISOString();
        const readId = crypto.randomUUID();
        const attempt = {
            state: "reading" as const,
            read_id: readId,
            read_started_at: now,
            error: null,
            model: model.model,
            updated_at: now,
        };
        const saved = existing
            ? await db
                  .from("contract_registers")
                  .update(attempt)
                  .eq("id", existing.id)
                  .eq("read_id", existing.read_id)
                  .select("id")
                  .single()
            : await db
                  .from("contract_registers")
                  .insert({
                      ...attempt,
                      project_id: projectId,
                      document_id: document.id,
                      title:
                          ((version?.filename as string | undefined) ?? "")
                              .replace(/\.[a-z0-9]{1,5}$/i, "")
                              .slice(0, 300) || "Contract",
                      created_by: caller.userId,
                  })
                  .select("id")
                  .single();
        if (saved.error) throw saved.error;
        const registerId = saved.data.id as string;
        await dispatchReading(db, {
            registerId,
            readId,
            userId: caller.userId,
            userEmail: caller.userEmail ?? null,
        });
        return ok({ registerId });
    } catch (error) {
        return internalFailure(error);
    }
}

/**
 * Hand the reading to the job queue. With the queue switched off nothing
 * would ever claim it, so it runs here, detached from the request.
 */
async function dispatchReading(db: Db, payload: ReadPayload): Promise<void> {
    if (!dbJobsEnabled()) {
        void runReading(db, payload).catch(async (error: unknown) => {
            reportError(error, { tags: { component: "obligations", stage: "read" } });
            logError("obligations.read", safeError(error));
            await failReading(db, payload, READ_INTERRUPTED).catch((hookError: unknown) =>
                logError("obligations.read", safeError(hookError)),
            );
        });
        return;
    }
    try {
        await enqueueDbJob(db, {
            kind: OBLIGATIONS_READ_JOB,
            payload,
            dedupeKey: `${OBLIGATIONS_READ_JOB}:${payload.readId}`,
            maxAttempts: 2,
        });
    } catch (error) {
        await failReading(db, payload, READ_INTERRUPTED);
        throw error;
    }
}

export async function handleObligationsRead(db: Db, job: DbJob): Promise<void> {
    setOperation("obligations.read");
    await runReading(db, job.payload as unknown as ReadPayload);
}

/** Retries exhausted: the register says so instead of reading for ever. */
export async function markObligationsReadFailed(db: Db, job: DbJob): Promise<void> {
    await failReading(db, job.payload as unknown as ReadPayload, READ_INTERRUPTED);
}

async function failReading(db: Db, payload: ReadPayload, message: string): Promise<void> {
    const { error } = await db
        .from("contract_registers")
        .update({ state: "failed", error: message, updated_at: new Date().toISOString() })
        .eq("id", payload.registerId)
        .eq("read_id", payload.readId)
        .eq("state", "reading");
    if (error) throw error;
}

async function loadReading(db: Db, payload: ReadPayload): Promise<RegisterRow | null> {
    const { data, error } = await db
        .from("contract_registers")
        .select("*")
        .eq("id", payload.registerId)
        .eq("read_id", payload.readId)
        .eq("state", "reading")
        .maybeSingle();
    if (error) throw error;
    return data as RegisterRow | null;
}

async function contractText(
    db: Db,
    documentId: string,
    payload: ReadPayload,
): Promise<{ text: string; unreadablePages: number }> {
    const { data: document, error } = await db
        .from("documents")
        .select("current_version_id")
        .eq("id", documentId)
        .maybeSingle();
    if (error) throw error;
    // Rechecks that the person who asked may still read the document.
    const stored = document?.current_version_id
        ? await readStoredDocumentText(db, {
              userId: payload.userId,
              userEmail: payload.userEmail,
              documentId,
              versionId: document.current_version_id as string,
          })
        : null;
    if (!stored) throw new ReadingRefused("The contract could not be opened.");
    if (stored.status === "pending" || stored.status === "processing")
        throw new ReadingRefused(
            "The document's text is still being prepared. Try again in a minute.",
        );
    const text = stored.text?.trim() ?? "";
    if (stored.status === "failed" || !text.replace(/^\[Page \d+\]$/gm, "").trim())
        throw new ReadingRefused("No text could be read from this document.");
    if (text.length > MAX_CONTRACT_CHARS)
        throw new ReadingRefused(
            "This document is too long to read in one go. Split it and add the parts separately.",
        );
    return { text, unreadablePages: stored.textless_page_count ?? 0 };
}

type Reading = {
    terms: ContractTerms;
    obligations: ExtractedObligation[];
    complete: boolean;
};

/** Ask the model, continuing while a reply was cut off by the output limit. */
async function askModel(
    text: string,
    complete: (prompt: string) => Promise<string>,
): Promise<Reading> {
    let terms: ContractTerms | null = null;
    let finished = false;
    const obligations = new Map<string, ExtractedObligation>();
    for (let round = 0; round < MAX_REPLIES && !finished; round += 1) {
        const reply = parseReply(await complete(extractionPrompt(text, [...obligations.values()])));
        terms ??= reply.terms;
        finished = reply.complete;
        const quotes = new Set([...obligations.values()].map((o) => o.quote));
        const before = obligations.size;
        for (const obligation of reply.obligations) {
            if (obligations.size >= MAX_OBLIGATIONS) break;
            // A continuation that repeats an earlier line adds nothing.
            if (round > 0 && quotes.has(obligation.quote)) continue;
            let { key } = obligation;
            for (let n = 2; obligations.has(key); n += 1) key = `${obligation.key}-${n}`;
            obligations.set(key, { ...obligation, key });
        }
        if (obligations.size === before || obligations.size >= MAX_OBLIGATIONS) break;
    }
    if (!terms)
        throw new ReadingRefused(
            "The AI's answer could not be read. Try again, or choose another model.",
        );
    return { terms, obligations: [...obligations.values()], complete: finished };
}

async function saveReading(
    db: Db,
    register: RegisterRow,
    payload: ReadPayload,
    reading: Reading,
    text: string,
    warnings: string[],
): Promise<boolean> {
    // A crashed earlier attempt may have left rows behind.
    const cleared = await db
        .from("contract_obligations")
        .delete()
        .eq("register_id", register.id);
    if (cleared.error) throw cleared.error;
    const quoteFound = quoteFinder(text);
    const rows = reading.obligations.map((o, position) => ({
        register_id: register.id,
        project_id: register.project_id,
        key: o.key,
        position,
        obligor: o.obligor,
        obligee: o.obligee,
        category: o.category,
        description: o.description,
        clause_ref: o.clauseRef,
        quote: o.quote,
        quote_found: quoteFound(o.quote),
        trigger: o.trigger,
        condition: o.condition,
        consequence: o.consequence,
        lead_days: o.leadDays,
        note: o.note,
    }));
    if (rows.length) {
        const { error } = await db.from("contract_obligations").insert(rows);
        if (error) throw error;
    }
    const { terms } = reading;
    const { data, error } = await db
        .from("contract_registers")
        .update({
            state: "ready",
            error: null,
            title: terms.title ?? register.title,
            parties: terms.parties,
            effective_date: terms.effectiveDate,
            expiry_date: terms.expiryDate,
            renewal_months: terms.renewalMonths,
            term_quote: terms.termQuote,
            governing_law: terms.governingLaw,
            business_day_quote: terms.businessDayQuote,
            notice_quote: terms.noticeQuote,
            warnings,
            updated_at: new Date().toISOString(),
        })
        .eq("id", register.id)
        .eq("read_id", payload.readId)
        .eq("state", "reading")
        .select("id");
    if (error) throw error;
    return ((data as unknown[] | null) ?? []).length > 0;
}

export async function runReading(db: Db, payload: ReadPayload): Promise<void> {
    const register = await loadReading(db, payload);
    if (!register) return; // Finished, deleted or restarted since.
    const caller: Caller = {
        userId: payload.userId,
        userEmail: payload.userEmail ?? undefined,
    };
    const controller = new AbortController();
    const timer = setTimeout(
        () => controller.abort(new DOMException("Contract reading timed out", "TimeoutError")),
        READ_TIMEOUT_MS,
    );
    timer.unref?.();
    let orgId: string | null = null;
    let reading: Reading;
    let text: string;
    let unreadablePages: number;
    try {
        const project = await resolveProject(db, register.project_id, caller, "content.edit");
        if (!project.ok || !register.document_id || !register.model)
            throw new ReadingRefused("The contract could not be opened.");
        orgId = project.data.orgId;
        const model = register.model;
        const documentId = register.document_id;
        const apiKeys = await loadApiKeys(db, caller.userId, orgId);
        ({ text, unreadablePages } = await contractText(db, register.document_id, payload));
        reading = await askModel(text, (prompt) =>
            abortable(
                completeText({
                    model,
                    systemPrompt: EXTRACTION_SYSTEM_PROMPT,
                    user: prompt,
                    maxTokens: REPLY_TOKENS,
                    apiKeys,
                    abortSignal: controller.signal,
                    usage: {
                        userId: caller.userId,
                        orgId,
                        surface: "contract_obligations",
                        matter: {
                            projectIds: [register.project_id],
                            documentIds: [documentId],
                        },
                    },
                }),
                controller.signal,
            ),
        );
    } catch (error) {
        // Recorded, not retried: running the model again on the same contract
        // costs money to fail the same way. The person can choose to.
        if (
            !(error instanceof ReadingRefused) &&
            !(error instanceof PrivilegedMatterError)
        ) {
            reportError(error, { tags: { component: "obligations", stage: "read" } });
            logError("obligations.read", safeError(error));
        }
        await failReading(
            db,
            payload,
            // Marked privileged since the reading was asked for.
            error instanceof PrivilegedMatterError
                ? PRIVILEGED_MODEL_REFUSED_DETAIL
                : error instanceof ReadingRefused
                  ? error.message
                  : controller.signal.aborted
                    ? "Reading this contract took too long. Try again, or choose a faster model."
                    : "The AI could not read this contract. Check the model's API key and try again.",
        );
        return;
    } finally {
        clearTimeout(timer);
    }

    const warnings = [...reading.terms.warnings];
    if (!reading.complete)
        warnings.unshift(
            "The AI stopped before the end of the contract, so obligations may be missing. Check the later clauses.",
        );
    if (unreadablePages > 0)
        warnings.unshift(
            `${unreadablePages === 1 ? "1 page has" : `${unreadablePages} pages have`} no readable text and ${unreadablePages === 1 ? "was" : "were"} not checked for obligations.`,
        );
    if (!(await saveReading(db, register, payload, reading, text, warnings))) return;
    await recordAudit(db, {
        userId: caller.userId,
        userEmail: caller.userEmail,
        orgId,
        projectId: register.project_id,
        documentId: register.document_id,
        action: "obligations.contract_read",
        title: reading.terms.title ?? register.title,
        model: register.model,
        detail: { obligations: reading.obligations.length, complete: reading.complete },
    });
}
