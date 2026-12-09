export const DEFAULT_BRAND_NAME = "Mike";

export const DEFAULT_TERMS_URL = "https://mikeoss.com/terms";
export const DEFAULT_PRIVACY_URL = "https://mikeoss.com/privacy";
export const DEFAULT_SITE_URL = "https://app.mikeoss.com";

export interface Brand {
    name: string;
    logoUrl: string | null;
    homeUrl: string | null;
    /**
     * The deployment's public origin, used for link previews (Open Graph
     * URL and image) and as the base of absolute metadata URLs. A renamed
     * deployment without one names no origin, rather than Mike's own.
     */
    siteUrl: string | null;
    /**
     * The Terms of Use and Privacy Policy the sign-up and setup pages link.
     * A renamed deployment that names none links none, rather than showing
     * Mike's own policies under its name.
     */
    termsUrl: string | null;
    privacyUrl: string | null;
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

/** Only an absolute http(s) origin is accepted as the site URL. */
function safeOrigin(value: string | undefined): string | null {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    try {
        const url = new URL(trimmed);
        return url.protocol === "https:" || url.protocol === "http:"
            ? url.origin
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
    siteUrl?: string;
    termsUrl?: string;
    privacyUrl?: string;
}): Brand {
    // One line, at most 40 characters, so a stray value cannot break the
    // header or the tab title.
    const name = input.name?.replace(/\s+/g, " ").trim().slice(0, 40);
    const renamed = !!name && name !== DEFAULT_BRAND_NAME;
    const siteUrl =
        safeOrigin(input.siteUrl) ?? (renamed ? null : DEFAULT_SITE_URL);
    return {
        name: name || DEFAULT_BRAND_NAME,
        logoUrl: safeUrl(input.logoUrl),
        // A renamed deployment's logo links its own app, never mikeoss.com.
        homeUrl: safeUrl(input.homeUrl) ?? (renamed ? (siteUrl ?? "/") : null),
        siteUrl,
        termsUrl:
            safeUrl(input.termsUrl) ?? (renamed ? null : DEFAULT_TERMS_URL),
        privacyUrl:
            safeUrl(input.privacyUrl) ?? (renamed ? null : DEFAULT_PRIVACY_URL),
    };
}
