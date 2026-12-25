// Stateless HTTP host for the tools in @oktopeak/clio-mcp.
//
// The package's own HTTP mode keeps each person's Clio login in memory under
// the MCP session it was made in. The backend opens a new MCP session for
// every tool call, so a login made there would be gone by the next call. Here
// the backend owns the login instead: this server advertises Clio's own OAuth
// endpoints, the backend signs each user in to Clio, stores and refreshes the
// tokens encrypted with its other connector credentials, and sends the user's
// Clio access token with each request. This process stores no credential and
// never sees the Clio app's client secret.
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  ClioOAuthError,
  configureAudit,
  fetchClioWhoAmI,
  getClioAuthorizeUrl,
  getClioTokenUrl,
  registerAllTools,
  runWithSessionContext,
} from "@oktopeak/clio-mcp/lib";

const MAX_BODY_BYTES = 1024 * 1024;
const TOKEN_CHECK_TTL_MS = 60_000;
const MAX_CHECKED_TOKENS = 1000;
// Below the backend's 30-second limit on one MCP request (lib/mcp/types.ts).
const LAST_CLIO_REQUEST_MS = 25_000;

// upload_document reads a path on this server's disk, never the user's file.
// export_audit_log reads the package's log file, which is not written here.
const EXCLUDED_TOOLS = ["upload_document", "export_audit_log"];

/**
 * When Clio rate-limits a call, the package waits and sends it again for up to
 * 90 seconds. The backend has given up by then and reported a failure, so a
 * late retry could still log a time entry the user was told did not go through
 * and has since entered again. Once the caller is gone or out of time, nothing
 * more is sent to Clio on its behalf.
 */
const callerGone = new AsyncLocalStorage();
const plainFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  if (callerGone.getStore()?.aborted) {
    throw new Error("Clio is busy and the request ran out of time, so it was not sent. Try again in a minute.");
  }
  return plainFetch(input, init);
};

/** One line per tool call: who, what and whether it worked, no client data. */
function logAuditEntry(entry) {
  // An error message can quote what Clio said about a record, so it stays out.
  const { error_message: _omitted, ...line } = entry;
  console.log(JSON.stringify({ audit: "clio-mcp", ...line }));
}

function bearerToken(req) {
  return /^Bearer +(\S+)$/i.exec(req.headers.authorization ?? "")?.[1] ?? null;
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error("Body too large"), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Invalid JSON"), { status: 400 });
  }
}

/**
 * @param {object} options
 * @param {string} options.publicUrl Origin the backend reaches this server at.
 * @param {"us"|"eu"|"au"|"ca"} options.region
 * @param {boolean} options.readOnly Leave every tool that writes to Clio out.
 */
export function createClioMcpServer({ publicUrl, region, readOnly }) {
  const origin = new URL(publicUrl).origin;
  const resourceMetadataUrl = `${origin}/.well-known/oauth-protected-resource/mcp`;

  configureAudit({
    sink: {
      append: async (entry) => logAuditEntry(entry),
      read: async () => ({ entries: [], total_matched: 0 }),
    },
  });

  /** sha256(token) -> { until, clioUserId } for tokens Clio accepted lately. */
  const checkedTokens = new Map();

  /**
   * Asks Clio whose token this is. A token Clio refuses must be answered with
   * a 401 here, because that is what makes the backend refresh it.
   */
  async function checkToken(token) {
    const key = createHash("sha256").update(token).digest("hex");
    const known = checkedTokens.get(key);
    if (known && known.until > Date.now()) return { valid: true, clioUserId: known.clioUserId };
    checkedTokens.delete(key);
    let clioUserId;
    try {
      clioUserId = (await fetchClioWhoAmI(token, { region })).id;
    } catch (error) {
      if (error instanceof ClioOAuthError && error.status === 401) return { valid: false };
      // A Clio app without the user permission answers 403, and an outage says
      // nothing about the token. The tool call itself reports either one.
      return { valid: true };
    }
    if (checkedTokens.size >= MAX_CHECKED_TOKENS) {
      checkedTokens.delete(checkedTokens.keys().next().value);
    }
    checkedTokens.set(key, { until: Date.now() + TOKEN_CHECK_TTL_MS, clioUserId });
    return { valid: true, clioUserId };
  }

  function sendJson(res, status, body, headers = {}) {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(JSON.stringify(body));
  }

  async function handleMcp(req, res) {
    const token = bearerToken(req);
    const check = token ? await checkToken(token) : { valid: false };
    if (!check.valid) {
      sendJson(res, 401, { error: token ? "invalid_token" : "unauthorized" }, {
        "www-authenticate":
          `Bearer ${token ? 'error="invalid_token", ' : ""}resource_metadata="${resourceMetadataUrl}"`,
      });
      return;
    }
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "method_not_allowed" }, { allow: "POST" });
      return;
    }
    const body = await readJsonBody(req);

    const mcp = new McpServer({ name: "clio-mcp", version: "1.0.0" });
    registerAllTools(mcp, { readOnly, auth: "none", resources: false, exclude: EXCLUDED_TOOLS });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const gone = new AbortController();
    const deadline = setTimeout(() => gone.abort(), LAST_CLIO_REQUEST_MS);
    res.on("close", () => {
      clearTimeout(deadline);
      gone.abort();
      void transport.close();
      void mcp.close();
    });
    const session = {
      sessionId: randomUUID(),
      clioUserId: check.clioUserId,
      region,
      getAccessToken: async () => token,
      getTokens: async () => null,
      storeTokens: async () => {},
      clearTokens: async () => {},
    };
    await callerGone.run(gone.signal, () =>
      runWithSessionContext(session, async () => {
        await mcp.connect(transport);
        await transport.handleRequest(req, res, body);
      }),
    );
  }

  async function handle(req, res) {
    const { pathname } = new URL(req.url ?? "/", origin);
    if (pathname === "/mcp") return handleMcp(req, res);
    if (req.method !== "GET") return sendJson(res, 404, { error: "not_found" });
    switch (pathname) {
      case "/health":
        return sendJson(res, 200, { ok: true, region, readOnly });
      case "/.well-known/oauth-protected-resource":
      case "/.well-known/oauth-protected-resource/mcp":
        return sendJson(res, 200, {
          resource: `${origin}/mcp`,
          authorization_servers: [origin],
          bearer_methods_supported: ["header"],
        });
      // Clio publishes no OAuth metadata of its own. The backend accepts these
      // endpoints only when they match the ones it has pinned for the region
      // (backend/src/lib/mcp/providers.ts).
      case "/.well-known/oauth-authorization-server":
        return sendJson(res, 200, {
          issuer: origin,
          authorization_endpoint: getClioAuthorizeUrl(region),
          token_endpoint: getClioTokenUrl(region),
          response_types_supported: ["code"],
          grant_types_supported: ["authorization_code", "refresh_token"],
          code_challenge_methods_supported: ["S256"],
          token_endpoint_auth_methods_supported: ["client_secret_post"],
        });
      default:
        return sendJson(res, 404, { error: "not_found" });
    }
  }

  return createServer((req, res) => {
    handle(req, res).catch((error) => {
      if (!error.status) console.error("[clio-mcp] request failed:", error);
      if (res.headersSent) res.end();
      else sendJson(res, error.status ?? 500, { error: error.status ? error.message : "internal_error" });
    });
  });
}
