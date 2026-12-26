export const CONNECTOR_PRESETS: ReadonlyArray<{
    name: string;
    serverUrl: string;
}> = [
    { name: "Slack", serverUrl: "https://mcp.slack.com/mcp" },
    { name: "Notion", serverUrl: "https://mcp.notion.com/mcp" },
    { name: "Airtable", serverUrl: "https://mcp.airtable.com/mcp" },
    { name: "Linear", serverUrl: "https://mcp.linear.app/mcp" },
    { name: "Lawve", serverUrl: "https://mcp.lawve.ai" },
    { name: "Legal Data Hunter", serverUrl: "https://legaldatahunter.com/mcp" },
    // Free Law Project's own server. Separate from the built-in CourtListener
    // connector, which covers case law only. The server answers at the root.
    { name: "CourtListener Dockets", serverUrl: "https://mcp.courtlistener.com/" },
    // Third-party service, free for licensed attorneys. Its terms may not
    // allow offering it to other firms: see docs/third-party-services.md
    // before distributing this app outside the firm. Keep the trailing slash:
    // /mcp redirects to /mcp/, and the MCP client does not follow redirects.
    { name: "DingDuff", serverUrl: "https://app.dingduff.com/mcp/" },
    // Paid third-party case-law research service; each attorney signs in
    // with their own Descrybe account. See docs/third-party-services.md
    // before distributing this app outside the firm.
    { name: "Descrybe Legal Engine", serverUrl: "https://mcp.descrybe.com/mcp" },
    // The optional container beside the backend, not a hosted service. Until
    // an operator sets it up (docs/clio.md), Add answers with setup guidance.
    { name: "Clio", serverUrl: "http://clio-mcp:3020/mcp" },
    { name: "Midpage", serverUrl: "https://app.midpage.ai/mcp" },
];

/**
 * Preset URLs and stored connector URLs differ in trailing slashes and
 * fragments, so every comparison between the two goes through this.
 */
export function normalizedServerUrl(serverUrl: string) {
    try {
        const url = new URL(serverUrl);
        url.hash = "";
        url.pathname = url.pathname.replace(/\/$/, "") || "/";
        return url.toString();
    } catch {
        return serverUrl.trim();
    }
}

/**
 * The preset a connector was installed from, or undefined when its URL matches
 * none of them — which is what makes a connector "custom".
 */
export function findConnectorPreset(serverUrl: string) {
    return CONNECTOR_PRESETS.find(
        (candidate) =>
            normalizedServerUrl(candidate.serverUrl) ===
            normalizedServerUrl(serverUrl),
    );
}
