/**
 * A tiny, logic-light template language for authored legal documents.
 *
 *   {{name}}                     an answer
 *   {{#if name}}…{{/if}}         kept when the answer is not blank
 *   {{#if name = value}}…{{/if}} kept when the answer equals `value`
 *   {{#if name != value}}…{{else}}…{{/if}}
 *
 * Conditions may nest. Anything else is copied through unchanged.
 */

type Condition = { id: string; op: "present" | "=" | "!="; value: string };

type Node =
  | { kind: "text"; text: string }
  | { kind: "value"; id: string }
  | { kind: "if"; condition: Condition; then: Node[]; otherwise: Node[] };

export interface TemplateScope {
  /** The raw answer, used by conditions. Blank is "". */
  raw(id: string): string;
  /** The answer as it should read in the document. */
  display(id: string): string;
}

const TAG = /\{\{\s*([#/]?)([^{}]*?)\s*\}\}/g;
const IDENT = /^[A-Za-z][A-Za-z0-9_]*$/;

function parseCondition(source: string): Condition {
  const match = /^([A-Za-z][A-Za-z0-9_]*)\s*(?:(!?=)\s*(.+))?$/.exec(source.trim());
  if (!match) throw new Error(`Invalid condition "${source}"`);
  const [, id, op, value] = match;
  return op ? { id, op: op as "=" | "!=", value: value.trim() } : { id, op: "present", value: "" };
}

/** Parses a template, throwing on unbalanced or malformed tags. */
export function parseTemplate(template: string): Node[] {
  const root: Node[] = [];
  const stack: Array<{ node: Extract<Node, { kind: "if" }>; inElse: boolean }> = [];
  const target = () => {
    const top = stack.at(-1);
    if (!top) return root;
    return top.inElse ? top.node.otherwise : top.node.then;
  };
  let last = 0;
  for (const match of template.matchAll(TAG)) {
    if (match.index > last) target().push({ kind: "text", text: template.slice(last, match.index) });
    last = match.index + match[0].length;
    const [, sigil, body] = match;
    const words = body.trim();
    if (sigil === "#") {
      if (!words.startsWith("if ")) throw new Error(`Unknown block "{{#${words}}}"`);
      const node: Extract<Node, { kind: "if" }> = {
        kind: "if",
        condition: parseCondition(words.slice(3)),
        then: [],
        otherwise: [],
      };
      target().push(node);
      stack.push({ node, inElse: false });
    } else if (sigil === "/") {
      if (words !== "if" || stack.length === 0) throw new Error(`Unexpected "{{/${words}}}"`);
      stack.pop();
    } else if (words === "else") {
      const top = stack.at(-1);
      if (!top || top.inElse) throw new Error('Unexpected "{{else}}"');
      top.inElse = true;
    } else if (IDENT.test(words)) {
      target().push({ kind: "value", id: words });
    } else {
      throw new Error(`Invalid placeholder "{{${words}}}"`);
    }
  }
  if (stack.length > 0) throw new Error("A {{#if}} block is not closed");
  if (last < template.length) target().push({ kind: "text", text: template.slice(last) });
  return root;
}

function holds(condition: Condition, scope: TemplateScope): boolean {
  const value = scope.raw(condition.id).trim();
  if (condition.op === "present") return value !== "";
  return condition.op === "=" ? value === condition.value : value !== condition.value;
}

function renderNodes(nodes: Node[], scope: TemplateScope): string {
  return nodes
    .map((node) => {
      if (node.kind === "text") return node.text;
      if (node.kind === "value") return scope.display(node.id);
      return renderNodes(holds(node.condition, scope) ? node.then : node.otherwise, scope);
    })
    .join("");
}

/** Every answer id a template reads, in conditions or placeholders. */
export function templateReferences(template: string): Set<string> {
  const ids = new Set<string>();
  const visit = (nodes: Node[]) => {
    for (const node of nodes) {
      if (node.kind === "value") ids.add(node.id);
      if (node.kind === "if") {
        ids.add(node.condition.id);
        visit(node.then);
        visit(node.otherwise);
      }
    }
  };
  visit(parseTemplate(template));
  return ids;
}

/**
 * Renders a template. Lines left empty by a false condition collapse, so a
 * block can sit on its own lines without leaving gaps in the document.
 */
export function renderTemplate(template: string, scope: TemplateScope): string {
  return renderNodes(parseTemplate(template), scope)
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
