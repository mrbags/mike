import { parseClioRegion } from "@oktopeak/clio-mcp/lib";
import { createClioMcpServer } from "./server.mjs";

const PORT = 3020;

/** Only a clear "no" allows writes: a typo must not switch read-only off. */
function readOnlyFromEnv(raw) {
  const value = (raw ?? "").trim().toLowerCase();
  return !["", "false", "0", "no", "off"].includes(value);
}

const region = parseClioRegion(process.env.CLIO_REGION);
const readOnly = readOnlyFromEnv(process.env.CLIO_READ_ONLY);

const server = createClioMcpServer({ publicUrl: "http://clio-mcp:3020", region, readOnly });
server.listen(PORT, () => {
  console.log(`[clio-mcp] listening on ${PORT}, region ${region}, ${readOnly ? "read-only" : "read and write"}`);
});
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => server.close(() => process.exit(0)));
