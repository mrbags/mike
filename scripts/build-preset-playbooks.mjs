// Convert the vendored OpenAgreements reviewer checklists into preset
// playbooks. Run after replacing a checklist in scripts/preset-playbooks/:
//   node scripts/build-preset-playbooks.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const sourceRoot = new URL("./preset-playbooks/openagreements/", import.meta.url);
const output = new URL(
  "../frontend/src/app/components/playbooks/presetPlaybooks.json",
  import.meta.url,
);

// The upstream commit the vendored files were copied from.
const UPSTREAM = {
  repository: "https://github.com/open-agreements/open-agreements",
  commit: "2834dfedd2e8409cd35ccac3fe00c77763d2b7f8",
  retrieved: "2026-12-14",
};
const LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";
const AUTHORS = { "steven-obiajulu": "Steven Obiajulu, J.D." };

const CHECKLISTS = [
  {
    id: "openagreements-non-compete-nc",
    file: "non-compete/us/north-carolina.json",
    documentTypes: ["Restrictive covenant agreement", "Non-compete agreement"],
    jurisdictions: ["North Carolina"],
    // Whole-agreement enforceability tests rather than clauses.
    agreementSections: ["north-carolina-statutory-gates"],
  },
  {
    id: "openagreements-non-compete-us",
    file: "non-compete/us.json",
    documentTypes: ["Restrictive covenant agreement", "Non-compete agreement"],
    jurisdictions: ["United States"],
  },
  {
    id: "openagreements-offer-letter-us",
    file: "employment-offer-letter/us.json",
    documentTypes: ["Employment offer letter"],
    jurisdictions: ["United States"],
  },
  {
    id: "openagreements-invention-assignment-us",
    file: "invention-assignment/us.json",
    documentTypes: [
      "Confidential information and invention assignment agreement",
    ],
    jurisdictions: ["United States"],
  },
];

// The checklist's RFC 2119 levels, in the words its own pages use.
const LEVELS = {
  MUST: { label: "Required", required: true, prohibits: false },
  SHOULD: { label: "Recommended", required: false, prohibits: false },
  MAY: { label: "Optional", required: false, prohibits: false },
  "MUST NOT": { label: "Prohibited", required: false, prohibits: true },
  "SHOULD NOT": { label: "Avoid", required: false, prohibits: true },
};

// Field limits from backend/src/modules/playbooks/playbooks.schemas.ts.
const MAX_TEXT = 20000;

function clip(text, max) {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

function authorityLines(sources) {
  return sources.map((source) => {
    const quote = source.verbatimQuote ? ` Quote: “${source.verbatimQuote}”` : "";
    const citation = (source.citation || source.title).replace(/\.$/, "");
    return `- ${citation} [${source.authorityType}]. ${source.proposition ?? ""}${quote} ${source.deepLink || source.url}`.trim();
  });
}

function guidanceFor(requirement, level) {
  const parts = [
    `Checklist level: ${level.label} (${requirement.requirementLevel}), item ${requirement.itemNumber}.`,
  ];
  if (requirement.variants.length) {
    parts.push(
      "Jurisdiction notes:",
      ...requirement.variants.map(
        (variant) =>
          `- ${variant.value} (${LEVELS[variant.requirementLevel]?.label ?? variant.requirementLevel}): ${variant.text}`,
      ),
    );
  }
  const authorities = authorityLines(requirement.sources);
  if (authorities.length) parts.push("Authorities (verify before relying):", ...authorities);
  parts.push(`Source checklist item: ${requirement.anchor} (CC BY 4.0).`);
  // Drop whole authority lines rather than cut a citation mid-way.
  let text = parts.join("\n");
  while (text.length > MAX_TEXT && parts.length > 2) {
    parts.splice(parts.length - 2, 1);
    text = parts.join("\n");
  }
  return clip(text, MAX_TEXT);
}

function ruleFor(requirement, scope) {
  const level = LEVELS[requirement.requirementLevel];
  if (!level) throw new Error(`Unknown level ${requirement.requirementLevel}`);
  const position = {
    name: `${level.label} by the checklist`,
    criteria: clip(requirement.requirementGuidance, MAX_TEXT),
    sampleClauses: [],
  };
  return {
    id: requirement.requirementId,
    name: clip(requirement.requirementLabel, 300),
    concept: clip(requirement.requirementGuidance, MAX_TEXT),
    scope,
    required: level.required,
    guidance: guidanceFor(requirement, level),
    standard: level.prohibits ? null : position,
    fallbacks: [],
    unacceptable: level.prohibits ? [position] : [],
    conditions: [],
    actions: [],
    sourceRefs: [],
  };
}

function presetFor(spec) {
  const raw = JSON.parse(readFileSync(new URL(spec.file, sourceRoot), "utf8"));
  const data = raw.data;
  const front = data.frontmatter;
  const authors = front.authors.map((slug) => AUTHORS[slug] ?? slug).join(", ");
  const attribution =
    `Adapted from “${front.title}” by ${authors}, OpenAgreements ` +
    `(${raw.canonical}), last reviewed ${front.lastReviewed}, licensed ` +
    `${front.license} (${LICENSE_URL}). Changes: checklist items were ` +
    `converted into playbook rules, and their jurisdiction notes and ` +
    `authorities moved into each rule's guidance. This is legal information ` +
    `to verify against the cited authorities, not legal advice, and it is not ` +
    `endorsed by OpenAgreements.`;
  if (front.license !== "CC BY 4.0")
    throw new Error(`${spec.file} is not CC BY 4.0; check its terms first.`);
  const topics = data.sections
    .map((section) => ({
      id: section.sectionId,
      name: clip(section.label, 300),
      rules: data.requirements
        .filter((requirement) => requirement.sectionId === section.sectionId)
        .map((requirement) =>
          ruleFor(
            requirement,
            spec.agreementSections?.includes(section.sectionId)
              ? "agreement"
              : "clause",
          ),
        ),
    }))
    .filter((topic) => topic.rules.length > 0);
  const ruleCount = topics.reduce((sum, topic) => sum + topic.rules.length, 0);
  const ids = topics.flatMap((topic) => [topic.id, ...topic.rules.map((rule) => rule.id)]);
  if (new Set(ids).size !== ids.length)
    throw new Error(`${spec.file}: duplicate topic or rule ids.`);
  if (ruleCount !== data.requirements.length)
    throw new Error(`${spec.file}: a requirement has no section.`);
  return {
    id: spec.id,
    title: front.title,
    coverage: front.coverage,
    lastReviewed: front.lastReviewed,
    ruleCount,
    source: {
      publisher: "OpenAgreements",
      authors,
      url: raw.canonical,
      license: front.license,
      licenseUrl: LICENSE_URL,
      file: spec.file,
    },
    content: {
      name: clip(front.title, 200),
      description: clip(`${front.description}\n\n${attribution}`, 2000),
      representedParty: "",
      documentTypes: spec.documentTypes,
      jurisdictions: spec.jurisdictions,
      rules: [],
      topics,
    },
  };
}

const catalog = { upstream: UPSTREAM, presets: CHECKLISTS.map(presetFor) };
writeFileSync(output, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(
  `Wrote ${catalog.presets.length} preset playbooks to ${fileURLToPath(output)}`,
);
