import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { WRITE_TOOLS } from "@oktopeak/clio-mcp/lib";

// A stand-in Clio: every request to its host is answered here, and anything
// else (the test's own client) goes to the network as usual. Installed before
// server.mjs is loaded, because that module wraps the fetch it finds.
const realFetch = globalThis.fetch;
const CLIO = "https://eu.app.clio.com";
let clioRequests = [];
let rateLimited = 0;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(String(input));
  if (url.origin !== CLIO) {
    assert.equal(url.hostname, "127.0.0.1", `unexpected request to ${url.origin}`);
    return realFetch(input, init);
  }
  const token = new Headers(init.headers).get("authorization")?.replace("Bearer ", "");
  const method = init.method ?? "GET";
  clioRequests.push({ method, path: url.pathname, token });
  if (token === "expired") return Response.json({ error: "invalid_token" }, { status: 401 });
  if (url.pathname.endsWith("/users/who_am_i.json")) {
    return Response.json({ data: { id: token === "bob" ? 2 : 1 } });
  }
  if (rateLimited > 0) {
    rateLimited -= 1;
    return new Response("", { status: 429, headers: { "retry-after": "1" } });
  }
  if (method === "GET" && url.pathname.endsWith("/matters.json")) {
    return Response.json({ data: [{ id: 7, display_number: `matter-of-${token}` }], meta: {} });
  }
  return Response.json({ data: { id: 99 } });
};

const { createClioMcpServer } = await import("./server.mjs");
const servers = {};
const origins = {};
const auditLines = [];
const realLog = console.log;

before(async () => {
  console.log = (line) => auditLines.push(String(line));
  for (const [name, readOnly] of [["full", false], ["readOnly", true]]) {
    const server = createClioMcpServer({ publicUrl: "http://clio-mcp:3020", region: "eu", readOnly });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    servers[name] = server;
    origins[name] = `http://127.0.0.1:${server.address().port}`;
  }
});
after(() => {
  console.log = realLog;
  for (const server of Object.values(servers)) {
    server.close();
    server.closeAllConnections();
  }
});
beforeEach(() => {
  clioRequests = [];
  rateLimited = 0;
  auditLines.length = 0;
});

/** Opens a session per call, the way the backend does. */
async function withClient(name, token, run) {
  const client = new Client({ name: "test", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${origins[name]}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
    }),
  );
  try {
    return await run(client);
  } finally {
    await client.close();
  }
}

test("points an unauthenticated caller at Clio's own sign-in for the region", async () => {
  const refused = await realFetch(`${origins.full}/mcp`, { method: "POST", body: "{}" });
  assert.equal(refused.status, 401);
  assert.match(
    refused.headers.get("www-authenticate"),
    /resource_metadata="http:\/\/clio-mcp:3020\/\.well-known\/oauth-protected-resource\/mcp"/,
  );
  const metadata = await (await realFetch(`${origins.full}/.well-known/oauth-authorization-server`)).json();
  assert.equal(metadata.issuer, "http://clio-mcp:3020");
  assert.equal(metadata.authorization_endpoint, `${CLIO}/oauth/authorize`);
  assert.equal(metadata.token_endpoint, `${CLIO}/oauth/token`);
  assert.equal(clioRequests.length, 0);
});

test("answers 401 when Clio no longer accepts the token, so the backend refreshes it", async () => {
  const res = await realFetch(`${origins.full}/mcp`, {
    method: "POST",
    headers: { authorization: "Bearer expired" },
    body: "{}",
  });
  assert.equal(res.status, 401);
  assert.match(res.headers.get("www-authenticate"), /invalid_token/);
});

test("lists reads and writes, each marked as what it is", async () => {
  const { tools } = await withClient("full", "alice", (client) => client.listTools());
  const names = tools.map((tool) => tool.name);
  assert.ok(names.includes("list_matters") && names.includes("log_time_entry"));
  for (const hidden of ["upload_document", "export_audit_log", "authenticate", "logout"]) {
    assert.ok(!names.includes(hidden), hidden);
  }
  for (const tool of tools) {
    assert.equal(tool.annotations.readOnlyHint, !WRITE_TOOLS.has(tool.name), tool.name);
    assert.equal(tool.inputSchema.type, "object", tool.name);
  }
  const listMatters = tools.find((tool) => tool.name === "list_matters");
  assert.ok(Object.keys(listMatters.inputSchema.properties).length > 0);
});

test("read-only leaves out every write tool and refuses a call to one", async () => {
  await withClient("readOnly", "alice", async (client) => {
    const { tools } = await client.listTools();
    assert.ok(tools.length > 15);
    assert.deepEqual(tools.filter((tool) => WRITE_TOOLS.has(tool.name)), []);
    const result = await client.callTool({ name: "create_note", arguments: {} }).catch((error) => ({
      isError: true,
      error,
    }));
    assert.equal(result.isError, true);
  });
  assert.deepEqual(clioRequests.filter((request) => request.method !== "GET"), []);
});

test("keeps concurrent users' Clio logins apart", async () => {
  const read = (token) =>
    withClient("full", token, (client) => client.callTool({ name: "list_matters", arguments: {} }));
  const [alice, bob] = await Promise.all([read("alice"), read("bob")]);
  assert.match(alice.content[0].text, /matter-of-alice/);
  assert.match(bob.content[0].text, /matter-of-bob/);
});

const TIME_ENTRY = {
  matter_id: 7,
  date: "2026-12-25",
  quantity_in_hours: 0.4,
  note: "Reviewed the sealed order",
};

test("logs a write without the client's words", async () => {
  const result = await withClient("full", "alice", (client) =>
    client.callTool({ name: "log_time_entry", arguments: TIME_ENTRY }),
  );
  assert.ok(!result.isError, JSON.stringify(result.content));
  assert.equal(clioRequests.filter((request) => request.method === "POST").length, 1);
  const line = auditLines.find((entry) => entry.includes("log_time_entry"));
  assert.equal(JSON.parse(line).clio_user_id, "1");
  assert.ok(!line.includes("sealed order"));
});

test("does not send a write again after the caller has gone", async () => {
  rateLimited = 1;
  const abort = new AbortController();
  const call = realFetch(`${origins.full}/mcp`, {
    method: "POST",
    signal: abort.signal,
    headers: {
      authorization: "Bearer alice",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "log_time_entry", arguments: TIME_ENTRY },
    }),
  }).catch(() => null);
  const posts = () => clioRequests.filter((request) => request.method === "POST").length;
  while (posts() === 0) await new Promise((resolve) => setTimeout(resolve, 10));
  abort.abort();
  await call;
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.equal(posts(), 1);
});
