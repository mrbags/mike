/**
 * The name and mark this deployment shows for the app. A self-hosted install
 * can present itself under its own name without forking the source: set
 * BRAND_NAME (and optionally the other BRAND_* settings) in the root
 * `.env`, and Compose passes them to `next build` as the NEXT_PUBLIC_ values
 * read here. Like every NEXT_PUBLIC_ variable they are inlined at build time,
 * so changing them needs a rebuild of the frontend image.
 *
 * Unset, the app is "Mike" with its own icon, exactly as before.
 */
import { configureBrandName, configureSupportEmail } from "@mike/client";
import { resolveBrand } from "./brandConfig";

const brand = resolveBrand({
    name: process.env.NEXT_PUBLIC_BRAND_NAME,
    logoUrl: process.env.NEXT_PUBLIC_BRAND_LOGO_URL,
    homeUrl: process.env.NEXT_PUBLIC_BRAND_HOME_URL,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    termsUrl: process.env.NEXT_PUBLIC_BRAND_TERMS_URL,
    privacyUrl: process.env.NEXT_PUBLIC_BRAND_PRIVACY_URL,
});

// Shared sentences from @mike/client (connection and support messages) name
// the app too, and its "Contact support" drafts go to the support address. Every page loads this module through the root layout and the
// providers, so it is set before any of them is shown.
configureBrandName(brand.name);
configureSupportEmail(process.env.NEXT_PUBLIC_BRAND_SUPPORT_EMAIL);

/** The app's display name, such as "Mike" or "Cochrane". */
export const BRAND_NAME = brand.name;
/** An image to use instead of the Mike icon, or null for the Mike icon. */
export const BRAND_LOGO_URL = brand.logoUrl;
/** Where the logo on the sign-in pages links, or null for the default. */
export const BRAND_HOME_URL = brand.homeUrl;
/** The deployment's public origin for link previews, or null for none. */
export const BRAND_SITE_URL = brand.siteUrl;
/** The Terms of Use the sign-up and setup pages link, or null for none. */
export const BRAND_TERMS_URL = brand.termsUrl;
/** The Privacy Policy the sign-up and setup pages link, or null for none. */
export const BRAND_PRIVACY_URL = brand.privacyUrl;
/** The browser-tab title of the app. */
export const BRAND_TITLE = `${brand.name} - Legal AI Platform`;
