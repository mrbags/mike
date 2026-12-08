import { brandName, configureBrandName } from "@mike/client";

/**
 * The name this deployment gives the app (REACT_APP_BRAND_NAME, inlined by
 * webpack at build time), such as "Cochrane". Unset, it is "Mike". Setting it
 * here also makes the shared @mike/client sentences use it.
 */
configureBrandName(process.env.REACT_APP_BRAND_NAME);

export const BRAND_NAME = brandName();
