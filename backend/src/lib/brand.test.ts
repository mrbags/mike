import { afterEach, describe, expect, it } from "vitest";
import { brandName, resolveBrandName, withBrandPersona } from "./brand";

describe("brand name", () => {
  const original = process.env.BRAND_NAME;
  afterEach(() => {
    if (original === undefined) delete process.env.BRAND_NAME;
    else process.env.BRAND_NAME = original;
  });

  it("defaults to Mike", () => {
    expect(resolveBrandName(undefined)).toBe("Mike");
    expect(resolveBrandName("  ")).toBe("Mike");
  });

  it("uses the configured name on one line without markup characters", () => {
    expect(resolveBrandName(" Cochrane ")).toBe("Cochrane");
    expect(resolveBrandName("Smith &\n Jones")).toBe("Smith Jones");
    expect(resolveBrandName("<script>")).toBe("script");
    expect(resolveBrandName("x".repeat(60))).toHaveLength(40);
  });

  it("reads BRAND_NAME from the environment", () => {
    process.env.BRAND_NAME = "Cochrane";
    expect(brandName()).toBe("Cochrane");
    delete process.env.BRAND_NAME;
    expect(brandName()).toBe("Mike");
  });
});

describe("withBrandPersona", () => {
  afterEach(() => {
    delete process.env.BRAND_NAME;
  });

  it("introduces the assistant by the configured name", () => {
    process.env.BRAND_NAME = "Cochrane";
    expect(withBrandPersona("You are Mike, an AI legal assistant.")).toBe(
      "You are Cochrane, an AI legal assistant.",
    );
  });

  it("leaves the prompt alone by default or when it opens differently", () => {
    const prompt = "You are Mike, an AI legal assistant.";
    expect(withBrandPersona(prompt)).toBe(prompt);
    process.env.BRAND_NAME = "Cochrane";
    expect(withBrandPersona("Mike is here.")).toBe("Mike is here.");
  });
});
