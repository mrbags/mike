/**
 * The app name shared sentences use, such as "Mike couldn't reach the
 * server". Each client sets it once at startup from its own build-time
 * setting (the web app's NEXT_PUBLIC_BRAND_NAME, the add-in's
 * REACT_APP_BRAND_NAME), so a deployment named "Cochrane" says "Cochrane
 * couldn't reach the server". Unset, it is "Mike".
 */
export const DEFAULT_BRAND_NAME = "Mike";

let configuredBrandName = DEFAULT_BRAND_NAME;

/** One line of at most 40 characters, or the default when empty. */
export function resolveBrandName(raw: string | null | undefined): string {
    const name = (raw ?? "").replace(/\s+/g, " ").trim().slice(0, 40).trim();
    return name || DEFAULT_BRAND_NAME;
}

export function configureBrandName(raw: string | null | undefined): void {
    configuredBrandName = resolveBrandName(raw);
}

export function brandName(): string {
    return configuredBrandName;
}
