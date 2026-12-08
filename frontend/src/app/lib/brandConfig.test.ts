import { describe, expect, it } from "vitest";
import { resolveBrand } from "./brandConfig";

describe("resolveBrand", () => {
    it("is Mike with its own icon when nothing is configured", () => {
        expect(resolveBrand({})).toEqual({
            name: "Mike",
            logoUrl: null,
            homeUrl: null,
        });
        expect(resolveBrand({ name: "   " }).name).toBe("Mike");
    });

    it("uses a configured name on one line", () => {
        expect(resolveBrand({ name: "  Cochrane\n Legal " }).name).toBe(
            "Cochrane Legal",
        );
        expect(resolveBrand({ name: "x".repeat(60) }).name).toHaveLength(40);
    });

    it("accepts http(s) URLs and site paths only", () => {
        expect(resolveBrand({ logoUrl: "/brand/logo.png" }).logoUrl).toBe(
            "/brand/logo.png",
        );
        expect(
            resolveBrand({ homeUrl: "https://cochrane.phineas.cloud" }).homeUrl,
        ).toBe("https://cochrane.phineas.cloud/");
        expect(resolveBrand({ logoUrl: "javascript:alert(1)" }).logoUrl).toBe(
            null,
        );
        expect(resolveBrand({ logoUrl: "//evil.example/x.png" }).logoUrl).toBe(
            null,
        );
        expect(resolveBrand({ homeUrl: "not a url" }).homeUrl).toBe(null);
    });
});
