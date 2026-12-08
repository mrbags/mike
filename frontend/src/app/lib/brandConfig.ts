export const DEFAULT_BRAND_NAME = "Mike";

export const DEFAULT_TERMS_URL = "https://mikeoss.com/terms";
export const DEFAULT_PRIVACY_URL = "https://mikeoss.com/privacy";

export interface Brand {
    name: string;
    logoUrl: string | null;
    homeUrl: string | null;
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

/** Normalizes the build-time brand settings, falling back to Mike. */
export function resolveBrand(input: {
    name?: string;
    logoUrl?: string;
    homeUrl?: string;
    termsUrl?: string;
    privacyUrl?: string;
}): Brand {
    // One line, at most 40 characters, so a stray value cannot break the
    // header or the tab title.
    const name = input.name?.replace(/\s+/g, " ").trim().slice(0, 40);
    const renamed = !!name && name !== DEFAULT_BRAND_NAME;
    return {
        name: name || DEFAULT_BRAND_NAME,
        logoUrl: safeUrl(input.logoUrl),
        homeUrl: safeUrl(input.homeUrl),
        termsUrl:
            safeUrl(input.termsUrl) ?? (renamed ? null : DEFAULT_TERMS_URL),
        privacyUrl:
            safeUrl(input.privacyUrl) ?? (renamed ? null : DEFAULT_PRIVACY_URL),
    };
}
