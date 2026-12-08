export const DEFAULT_BRAND_NAME = "Mike";

export interface Brand {
    name: string;
    logoUrl: string | null;
    homeUrl: string | null;
}

/** Only http(s) URLs and same-site paths are accepted as a logo or link. */
function safeUrl(value: string | undefined): string | null {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
    try {
        const url = new URL(trimmed);
        return url.protocol === "https:" || url.protocol === "http:"
            ? url.toString()
            : null;
    } catch {
        return null;
    }
}

/** Normalizes the build-time brand settings, falling back to Mike. */
export function resolveBrand(input: {
    name?: string;
    logoUrl?: string;
    homeUrl?: string;
}): Brand {
    // One line, at most 40 characters, so a stray value cannot break the
    // header or the tab title.
    const name = input.name?.replace(/\s+/g, " ").trim().slice(0, 40);
    return {
        name: name || DEFAULT_BRAND_NAME,
        logoUrl: safeUrl(input.logoUrl),
        homeUrl: safeUrl(input.homeUrl),
    };
}
