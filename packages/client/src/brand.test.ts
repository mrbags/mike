import { afterEach, describe, expect, it } from "vitest";
import { brandName, configureBrandName, resolveBrandName } from "./brand";
import { buildSupportMailto, describeError, networkMessage } from "./userError";

afterEach(() => configureBrandName(undefined));

describe("brand name", () => {
    it("is Mike until configured", () => {
        expect(brandName()).toBe("Mike");
        expect(resolveBrandName("   ")).toBe("Mike");
    });

    it("names the app in shared sentences once configured", () => {
        configureBrandName(" Cochrane ");
        expect(brandName()).toBe("Cochrane");
        expect(networkMessage()).toBe(
            "Cochrane couldn't reach the server. Check your connection and try again.",
        );
        expect(describeError({ status: 503 }).message).toContain("Cochrane");
        const mailto = decodeURIComponent(
            buildSupportMailto({
                title: "Failed",
                message: "m",
                kind: "server",
                status: 500,
                code: null,
                requestId: null,
            }),
        );
        expect(mailto).toContain("Cochrane support: Failed");
        expect(mailto).not.toContain("Mike");
    });
});
