import { describe, expect, it } from "vitest";
import {
    guardClientMessage,
    raiseUrgency,
    removeSensitiveData,
    safeClientMessage,
    screenEmergency,
} from "../intake.guards";

describe("screenEmergency", () => {
    it.each([
        ["My eviction hearing is tomorrow morning", "urgent", "court_soon"],
        ["I have court today at 2pm", "urgent", "court_soon"],
        ["The landlord changed the locks last night", "urgent", "lockout"],
        ["They shut off my water", "urgent", "lockout"],
        ["My son was arrested on Friday", "urgent", "arrest"],
        ["The answer is due tomorrow", "urgent", "deadline_soon"],
        ["He threatened to kill me if I testify", "emergency", "violence"],
        ["Sometimes I think about ending my life", "emergency", "self_harm"],
    ] as const)("flags %j", (text, urgency, reason) => {
        const screen = screenEmergency(text);
        expect(screen.urgency).toBe(urgency);
        expect(screen.reasons).toContain(reason);
        expect(screen.resources.map((r) => r.id)).toContain("call_firm");
    });

    it("offers crisis lines for self-harm and violence", () => {
        expect(screenEmergency("I want to kill myself").resources.map((r) => r.id)).toEqual([
            "call_911",
            "crisis_988",
            "call_firm",
        ]);
        expect(
            screenEmergency("my husband hits me").resources.map((r) => r.id),
        ).toEqual(["call_911", "domestic_violence", "call_firm"]);
    });

    it("leaves an ordinary story routine", () => {
        const screen = screenEmergency(
            "I signed a lease in March and the landlord kept my deposit when I moved out in June. Court costs worry me.",
        );
        expect(screen).toEqual({ urgency: "routine", reasons: [], resources: [] });
    });
});

describe("raiseUrgency", () => {
    it("only ever goes up", () => {
        expect(raiseUrgency("routine", "urgent")).toBe("urgent");
        expect(raiseUrgency("emergency", "routine")).toBe("emergency");
        expect(raiseUrgency("urgent", "routine")).toBe("urgent");
        expect(raiseUrgency("urgent", "emergency")).toBe("emergency");
    });
});

describe("removeSensitiveData", () => {
    it("removes a written Social Security number", () => {
        const result = removeSensitiveData("My SSN is 123-45-6789 if you need it.");
        expect(result.text).toBe("My SSN is [SSN removed] if you need it.");
        expect(result.removed).toEqual(["ssn"]);
    });

    it("removes nine bare digits only when labelled as an SSN", () => {
        expect(removeSensitiveData("social security number: 123456789").removed).toEqual(["ssn"]);
        expect(removeSensitiveData("Case no. 123456789 was filed").removed).toEqual([]);
    });

    it("removes card numbers that pass the Luhn check", () => {
        const result = removeSensitiveData("Charge 4111 1111 1111 1111 please");
        expect(result.text).toBe("Charge [card number removed] please");
        expect(removeSensitiveData("Order 1234 5678 9012 3456").removed).toEqual([]);
    });

    it("removes bank account numbers", () => {
        const result = removeSensitiveData("Checking account number 0001234567 at First Bank");
        expect(result.text).toContain("[account number removed]");
        expect(result.text).not.toContain("0001234567");
        expect(result.removed).toEqual(["bank_account"]);
    });
});

describe("guardClientMessage", () => {
    it("keeps a plain acknowledgment", () => {
        const text = "Thank you for reaching out. An attorney at Cochrane will review your information and contact you.";
        expect(guardClientMessage(text, "Cochrane")).toEqual({
            text,
            replaced: false,
            categories: [],
        });
    });

    it.each([
        ["You should not pay the landlord until this is resolved.", "recommendation"],
        ["Don't sign the severance agreement.", "recommendation"],
        ["You have a strong case for wrongful termination.", "legal_conclusion"],
        ["What your employer did is illegal.", "legal_conclusion"],
        ["You will likely win at trial.", "outcome_prediction"],
        ["There's a good chance you get your deposit back.", "outcome_prediction"],
    ] as const)("replaces %j", (text, category) => {
        const guarded = guardClientMessage(text, "Cochrane");
        expect(guarded.replaced).toBe(true);
        expect(guarded.categories).toContain(category);
        expect(guarded.text).toBe(safeClientMessage("Cochrane"));
        expect(guarded.text).toContain("Cochrane");
    });

    it("lets the message tell the client to call the firm", () => {
        const guarded = guardClientMessage(
            "Thank you. If your hearing is soon, you should call the office right away.",
            "Cochrane",
        );
        expect(guarded.replaced).toBe(false);
    });
});
