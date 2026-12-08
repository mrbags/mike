/**
 * The name and mark this deployment shows for the app. A self-hosted install
 * can present itself under its own name without forking the source: set
 * BRAND_NAME (and optionally BRAND_LOGO_URL / BRAND_HOME_URL) in the root
 * `.env`, and Compose passes them to `next build` as the NEXT_PUBLIC_ values
 * read here. Like every NEXT_PUBLIC_ variable they are inlined at build time,
 * so changing them needs a rebuild of the frontend image.
 *
 * Unset, the app is "Mike" with its own icon, exactly as before.
 */
import { configureBrandName } from "@mike/client";
import { resolveBrand } from "./brandConfig";

const brand = resolveBrand({
    name: process.env.NEXT_PUBLIC_BRAND_NAME,
    logoUrl: process.env.NEXT_PUBLIC_BRAND_LOGO_URL,
    homeUrl: process.env.NEXT_PUBLIC_BRAND_HOME_URL,
});

// Shared sentences from @mike/client (connection and support messages) name
// the app too. Every page loads this module through the root layout and the
// providers, so it is set before any of them is shown.
configureBrandName(brand.name);

/** The app's display name, such as "Mike" or "Cochrane". */
export const BRAND_NAME = brand.name;
/** An image to use instead of the Mike icon, or null for the Mike icon. */
export const BRAND_LOGO_URL = brand.logoUrl;
/** Where the logo on the sign-in pages links, or null for the default. */
export const BRAND_HOME_URL = brand.homeUrl;
/** The browser-tab title of the app. */
export const BRAND_TITLE = `${brand.name} - Legal AI Platform`;
