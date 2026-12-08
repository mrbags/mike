import { describe, expect, it } from "vitest";
import { resolveBrand } from "./brandConfig";

describe("resolveBrand", () => {
    it("is Mike with its own icon when nothing is configured", () => {
        expect(resolveBrand({})).toEqual({
            name: "Mike",
            logoUrl: null,
            homeUrl: null,
            siteUrl: "https://app.mikeoss.com",
            termsUrl: "https://mikeoss.com/terms",
            privacyUrl: "https://mikeoss.com/privacy",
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

    it("links a renamed deployment's own policies, or none", () => {
        expect(resolveBrand({ name: "Cochrane" })).toMatchObject({
            termsUrl: null,
            privacyUrl: null,
        });
        expect(
            resolveBrand({
                name: "Cochrane",
                termsUrl: "https://cochrane.example/terms",
                privacyUrl: "/privacy",
            }),
        ).toMatchObject({
            termsUrl: "https://cochrane.example/terms",
            privacyUrl: "/privacy",
        });
    });

    it("points link previews and the logo at a renamed deployment, never Mike's", () => {
        expect(resolveBrand({ name: "Cochrane" })).toMatchObject({
            siteUrl: null,
            homeUrl: "/",
        });
        expect(
            resolveBrand({
                name: "Cochrane",
                siteUrl: "https://cochrane.phineas.cloud/some/path",
            }),
        ).toMatchObject({
            siteUrl: "https://cochrane.phineas.cloud",
            homeUrl: "https://cochrane.phineas.cloud",
        });
        expect(
            resolveBrand({ siteUrl: "http://localhost:3000" }).siteUrl,
        ).toBe("http://localhost:3000");
        expect(resolveBrand({ siteUrl: "javascript:alert(1)" }).siteUrl).toBe(
            "https://app.mikeoss.com",
        );
        expect(
            resolveBrand({ name: "Cochrane", siteUrl: "not a url" }).siteUrl,
        ).toBe(null);
    });
});
