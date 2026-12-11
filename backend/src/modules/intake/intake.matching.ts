// Fuzzy name matching for conflict checks. Pure functions.
//
// A name is normalized (case, accents, punctuation, "The", business-entity
// suffixes such as "LLC" or "Inc.") and its words sorted, so "Smith, John",
// "john smith" and "JOHN SMITH JR." compare equal. Two names then match when
// they are equal after that, when one's words are all in the other's (a
// middle name, an extra word in a company name), or when their Jaro-Winkler
// similarity is high enough to catch a misspelling.

const ENTITY_SUFFIXES = new Set([
    "inc",
    "incorporated",
    "llc",
    "pllc",
    "llp",
    "lp",
    "ltd",
    "limited",
    "corp",
    "corporation",
    "co",
    "company",
    "pa",
    "pc",
    "plc",
    "na",
    "group",
    "holdings",
]);
const NAME_SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv", "esq", "md", "phd"]);
const STOP_WORDS = new Set(["the", "and", "of", "a", "an"]);

/** Words of a name, normalized and sorted. Empty when nothing is left. */
export function nameTokens(name: string): string[] {
    const words = name
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter(Boolean);
    const kept = words.filter(
        (word) =>
            !STOP_WORDS.has(word) &&
            !ENTITY_SUFFIXES.has(word) &&
            !NAME_SUFFIXES.has(word),
    );
    // A name that is only suffixes ("The Company") keeps its words.
    return (kept.length > 0 ? kept : words).sort();
}

export function normalizeName(name: string): string {
    return nameTokens(name).join(" ");
}

export function jaroWinkler(a: string, b: string): number {
    if (a === b) return 1;
    if (!a || !b) return 0;
    const window = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
    const aMatched = new Array<boolean>(a.length).fill(false);
    const bMatched = new Array<boolean>(b.length).fill(false);
    let matches = 0;
    for (let i = 0; i < a.length; i++) {
        const start = Math.max(0, i - window);
        const end = Math.min(i + window + 1, b.length);
        for (let j = start; j < end; j++) {
            if (bMatched[j] || a[i] !== b[j]) continue;
            aMatched[i] = true;
            bMatched[j] = true;
            matches++;
            break;
        }
    }
    if (matches === 0) return 0;
    let transpositions = 0;
    let k = 0;
    for (let i = 0; i < a.length; i++) {
        if (!aMatched[i]) continue;
        while (!bMatched[k]) k++;
        if (a[i] !== b[k]) transpositions++;
        k++;
    }
    const m = matches;
    const jaro = (m / a.length + m / b.length + (m - transpositions / 2) / m) / 3;
    let prefix = 0;
    while (prefix < 4 && prefix < a.length && prefix < b.length && a[prefix] === b[prefix])
        prefix++;
    return jaro + prefix * 0.1 * (1 - jaro);
}

export type NameMatchKind = "exact" | "contains" | "similar";

export type NameMatch = { kind: NameMatchKind; score: number };

export const SIMILARITY_THRESHOLD = 0.92;

/**
 * How `candidate` matches `query`, or null. Both are raw names; pass the
 * pre-normalized form of a stored name as `candidateNormalized` to skip
 * normalizing it again.
 */
export function matchName(
    query: string,
    candidate: string,
    candidateNormalized?: string,
): NameMatch | null {
    const q = nameTokens(query);
    const c = candidateNormalized
        ? candidateNormalized.split(" ").filter(Boolean)
        : nameTokens(candidate);
    if (q.length === 0 || c.length === 0) return null;
    const qs = q.join(" ");
    const cs = c.join(" ");
    if (qs === cs) return { kind: "exact", score: 1 };
    const [shorter, longer] = q.length <= c.length ? [q, c] : [c, q];
    // A one-word name ("Smith") would match half the matter list; it needs
    // the full comparison below instead.
    if (shorter.length >= 2 && shorter.every((word) => longer.includes(word)))
        return { kind: "contains", score: 0.95 };
    const score = jaroWinkler(qs, cs);
    if (score >= SIMILARITY_THRESHOLD) return { kind: "similar", score };
    return null;
}
