/**
 * The name this deployment gives the app and its assistant. A self-hosted
 * install sets BRAND_NAME (for example "Cochrane") in its `.env`; unset, the
 * app is "Mike" as before. The frontend reads the same setting at build time
 * (frontend/src/app/lib/brand.ts).
 *
 * The value is written into system prompts, generated Office files and a
 * small HTML page, so it is kept to one short line with no markup
 * characters: nothing that needs escaping can reach those places.
 */
export const DEFAULT_BRAND_NAME = "Mike";

export function resolveBrandName(raw: string | undefined): string {
  const name = (raw ?? "")
    .replace(/[<>&"'`\\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40)
    .trim();
  return name || DEFAULT_BRAND_NAME;
}

/** Read when called, so it sees the environment after dotenv has loaded. */
export function brandName(): string {
  return resolveBrandName(process.env.BRAND_NAME);
}

const PERSONA_OPENING = `You are ${DEFAULT_BRAND_NAME},`;

/**
 * A system prompt that opens "You are Mike," with the assistant introduced
 * by this deployment's name instead. Prompts are written with the default
 * name so their text, and the tests that pin it, stay the same upstream.
 */
export function withBrandPersona(prompt: string): string {
  const name = brandName();
  if (name === DEFAULT_BRAND_NAME || !prompt.startsWith(PERSONA_OPENING)) {
    return prompt;
  }
  return `You are ${name},${prompt.slice(PERSONA_OPENING.length)}`;
}
