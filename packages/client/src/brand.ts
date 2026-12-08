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

/** Where "Contact support" drafts go unless a deployment names its own. */
export const DEFAULT_SUPPORT_EMAIL = "support@mikeoss.com";

let configuredSupportEmail = DEFAULT_SUPPORT_EMAIL;

/** A plain address such as help@example.com, or null when it is not one. */
export function resolveSupportEmail(
    raw: string | null | undefined,
): string | null {
    const value = (raw ?? "").trim();
    // Checked by hand rather than with one regular expression, whose
    // backtracking can be slow on long hostile input.
    if (value.length > 254 || /[\s<>"',;:?&]/.test(value)) return null;
    const [local, domain, ...rest] = value.split("@");
    if (!local || !domain || rest.length > 0) return null;
    const labels = domain.split(".");
    return local && labels.length > 1 && labels.every(Boolean) ? value : null;
}

/**
 * Sets where support emails go (BRAND_SUPPORT_EMAIL). An empty or malformed
 * value keeps the default rather than producing a broken mailto link.
 */
export function configureSupportEmail(raw: string | null | undefined): void {
    configuredSupportEmail = resolveSupportEmail(raw) ?? DEFAULT_SUPPORT_EMAIL;
}

export function supportEmail(): string {
    return configuredSupportEmail;
}
