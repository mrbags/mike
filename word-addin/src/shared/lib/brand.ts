import {
  brandName,
  configureBrandName,
  configureSupportEmail,
} from "@mike/client";

/**
 * The name this deployment gives the app (REACT_APP_BRAND_NAME, inlined by
 * webpack at build time), such as "Cochrane". Unset, it is "Mike". Setting it
 * here also makes the shared @mike/client sentences use it.
 */
configureBrandName(process.env.REACT_APP_BRAND_NAME);
// Where "Contact support" drafts go (REACT_APP_BRAND_SUPPORT_EMAIL).
configureSupportEmail(process.env.REACT_APP_BRAND_SUPPORT_EMAIL);

export const BRAND_NAME = brandName();
