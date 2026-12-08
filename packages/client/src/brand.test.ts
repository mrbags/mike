import { afterEach, describe, expect, it } from "vitest";
import {
    brandName,
    configureBrandName,
    configureSupportEmail,
    resolveBrandName,
    supportEmail,
} from "./brand";
import { buildSupportMailto, describeError, networkMessage } from "./userError";

afterEach(() => {
    configureBrandName(undefined);
    configureSupportEmail(undefined);
});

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

describe("support email", () => {
    const error = {
        title: "Failed",
        message: "m",
        kind: "server" as const,
        status: 500,
        code: null,
        requestId: null,
    };

    it("is the default until a valid address is configured", () => {
        expect(supportEmail()).toBe("support@mikeoss.com");
        configureSupportEmail("not an address");
        expect(supportEmail()).toBe("support@mikeoss.com");
        configureSupportEmail("a@b.com?cc=x@y.com");
        expect(supportEmail()).toBe("support@mikeoss.com");
        for (const bad of ["a@b", "a@b..com", "@b.com", "a@b@c.com", "!@!." + "!.".repeat(5000)]) {
            configureSupportEmail(bad);
            expect(supportEmail()).toBe("support@mikeoss.com");
        }
    });

    it("sends support drafts to the configured address", () => {
        configureSupportEmail(" help@cochrane.example ");
        expect(supportEmail()).toBe("help@cochrane.example");
        expect(buildSupportMailto(error)).toMatch(
            /^mailto:help@cochrane\.example\?/,
        );
    });
});
