import { describe, expect, it } from "vitest";
import {
    describeHitSource,
    listSensitiveData,
    resourcesForReasons,
    storyUnlocked,
} from "./intake";

describe("intake display helpers", () => {
    it("offers crisis lines only for safety reasons", () => {
        expect(resourcesForReasons([]).map((r) => r.id)).toEqual([]);
        expect(resourcesForReasons(["court_soon"]).map((r) => r.id)).toEqual(["call_firm"]);
        expect(resourcesForReasons(["self_harm", "violence"]).map((r) => r.id)).toEqual([
            "call_911",
            "crisis_988",
            "domestic_violence",
            "call_firm",
        ]);
    });

    it("lists removed data in a sentence", () => {
        expect(listSensitiveData(["ssn"])).toBe("a Social Security number");
        expect(listSensitiveData(["ssn", "card_number", "bank_account"])).toBe(
            "a Social Security number, a card number and a bank account number",
        );
    });

    it("never names a matter the caller cannot open", () => {
        const base = {
            partyName: "Acme",
            partyRole: "adverse" as const,
            matchedName: "Acme LLC",
            matchKind: "exact" as const,
            score: 1,
        };
        expect(
            describeHitSource({
                ...base,
                source: { kind: "matter", role: "client", projectId: "p", projectName: null },
            }),
        ).toBe("client on a matter you can't open (ask its owner)");
        expect(
            describeHitSource({
                ...base,
                source: { kind: "matter", role: "adverse", projectId: "p", projectName: "Doe v. Roe" },
            }),
        ).toBe('other side on the matter "Doe v. Roe"');
    });

    it("unlocks the story only after a clear or cleared check", () => {
        expect(storyUnlocked("not_run")).toBe(false);
        expect(storyUnlocked("possible")).toBe(false);
        expect(storyUnlocked("clear")).toBe(true);
        expect(storyUnlocked("cleared")).toBe(true);
    });
});
