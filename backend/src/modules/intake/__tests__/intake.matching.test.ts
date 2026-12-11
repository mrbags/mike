import { describe, expect, it } from "vitest";
import { matchName, normalizeName } from "../intake.matching";

describe("normalizeName", () => {
    it("ignores case, punctuation, order and entity suffixes", () => {
        expect(normalizeName("Smith, John Jr.")).toBe("john smith");
        expect(normalizeName("The Acme Holdings, LLC")).toBe("acme");
        expect(normalizeName("José Núñez")).toBe("jose nunez");
        expect(normalizeName("Smith & Sons, Inc.")).toBe("smith sons");
    });
});

describe("matchName", () => {
    it("matches the same name written differently", () => {
        expect(matchName("John Smith", "SMITH, JOHN")?.kind).toBe("exact");
        expect(matchName("Acme LLC", "Acme, Inc.")?.kind).toBe("exact");
    });

    it("matches a name inside a longer one", () => {
        expect(matchName("John Smith", "John Robert Smith")?.kind).toBe("contains");
    });

    it("matches a misspelling", () => {
        const match = matchName("Jonathon Smyth", "Jonathan Smith");
        expect(match?.kind).toBe("similar");
    });

    it("does not match different people", () => {
        expect(matchName("John Smith", "Jane Doe")).toBeNull();
        expect(matchName("Mary Johnson", "Mark Jensen")).toBeNull();
    });

    it("does not treat one shared word as a match", () => {
        expect(matchName("Smith", "John Smith")).toBeNull();
        expect(matchName("Wells Fargo Bank", "Wells Landscaping")).toBeNull();
    });
});
