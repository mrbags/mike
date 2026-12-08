import { describe, expect, it } from "vitest";
import { parseTemplate, renderTemplate, templateReferences, type TemplateScope } from "./templateRender";

function scope(values: Record<string, string>): TemplateScope {
  return {
    raw: (id) => values[id] ?? "",
    display: (id) => (values[id] ? values[id].toUpperCase() : "[blank]"),
  };
}

describe("renderTemplate", () => {
  it("fills placeholders with display values", () => {
    expect(renderTemplate("Hello {{ name }}!", scope({ name: "ada" }))).toBe("Hello ADA!");
  });

  it("keeps or drops blocks by presence, equality and inequality", () => {
    const template =
      "{{#if pet}}pet {{pet}}{{else}}no pet{{/if}}; {{#if kind = cat}}cat{{/if}}{{#if kind != cat}}not cat{{/if}}";
    expect(renderTemplate(template, scope({ pet: "rex", kind: "cat" }))).toBe("pet REX; cat");
    expect(renderTemplate(template, scope({ kind: "dog" }))).toBe("no pet; not cat");
  });

  it("nests blocks and collapses the blank lines a false block leaves", () => {
    const template = "A\n\n{{#if x}}\nX{{#if y}} and Y{{/if}}\n{{/if}}\n\n\n\nB  ";
    expect(renderTemplate(template, scope({}))).toBe("A\n\nB");
    expect(renderTemplate(template, scope({ x: "1", y: "1" }))).toBe("A\n\nX and Y\n\nB");
  });

  it("copies text without tags unchanged", () => {
    expect(renderTemplate("plain", scope({}))).toBe("plain");
  });
});

describe("parseTemplate errors", () => {
  it.each([
    ["{{#each x}}{{/if}}", /Unknown block/],
    ["{{/if}}", /Unexpected/],
    ["{{#if x}}{{/each}}", /Unexpected/],
    ["{{else}}", /Unexpected/],
    ["{{#if x}}a{{else}}b{{else}}c{{/if}}", /Unexpected/],
    ["{{#if x}}open", /not closed/],
    ["{{#if 1x}}{{/if}}", /Invalid condition/],
    ["{{not valid}}", /Invalid placeholder/],
  ])("rejects %s", (template, error) => {
    expect(() => parseTemplate(template)).toThrow(error);
  });
});

describe("templateReferences", () => {
  it("lists ids from placeholders and conditions in both branches", () => {
    expect(
      [...templateReferences("{{a}} {{#if b = 1}}{{c}}{{else}}{{d}}{{/if}}")].sort(),
    ).toEqual(["a", "b", "c", "d"]);
  });
});
