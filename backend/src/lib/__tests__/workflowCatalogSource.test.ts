import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  prepareWorkflowCatalog,
  removePreparedWorkflowCatalog,
  validateWorkflowCatalogDocument,
} from "../workflowCatalogSource";

const COMMIT = "a".repeat(40);

function skill(options: {
  key: string;
  title: string;
  type: "assistant" | "tabular";
}) {
  return `---
name: "${options.key}"
description: "Test workflow"
license: "MIT"
metadata:
  version: "1.0.0"
  author: "Open Legal Products"
  language: "English"
  mike-display-name: "${options.title}"
  mike-type: "${options.type}"
  mike-availability: "system"
  practice: "General Transactions"
  jurisdictions: "General"
---
Run the test workflow.
`;
}

async function archive(options: { duplicate?: boolean } = {}) {
  const zip = new JSZip();
  const root = "mike-workflows-test/";
  for (const [key, title] of [
    ["compare-documents", "Compare Documents"],
    ["extract-key-terms", "Extract Key Terms"],
    ["draft-from-template", "Draft From Template"],
  ] as const) {
    zip.file(
      `${root}assistant-workflows/${key}/SKILL.md`,
      skill({ key, title, type: "assistant" }),
    );
  }
  zip.file(
    `${root}assistant-workflows/proofread/SKILL.md`,
    skill({ key: "proofread", title: "Proofread", type: "assistant" }),
  );
  zip.file(
    `${root}assistant-workflows/proofread/assets/template.docx`,
    Buffer.from("test template"),
  );
  const requiredTabular = "commercial-agreement-tabular-review";
  zip.file(
    `${root}tabular-review-workflows/${requiredTabular}/SKILL.md`,
    skill({
      key: requiredTabular,
      title: "Commercial Agreement Review",
      type: "tabular",
    }),
  );
  zip.file(
    `${root}tabular-review-workflows/${requiredTabular}/table-columns.yaml`,
    `columns:
  - index: 0
    name: "Issue"
    prompt: "Identify the issue"
`,
  );
  zip.file(
    `${root}tabular-review-workflows/${options.duplicate ? "proofread" : "test-table"}/SKILL.md`,
    skill({
      key: options.duplicate ? "proofread" : "test-table",
      title: "Test Table",
      type: "tabular",
    }),
  );
  zip.file(
    `${root}tabular-review-workflows/${options.duplicate ? "proofread" : "test-table"}/table-columns.yaml`,
    `columns:
  - index: 0
    name: "Issue"
    prompt: "Identify the issue"
`,
  );
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
}

function githubFetch(zipBytes: Buffer) {
  return vi.fn(async (url: string | URL | Request) => {
    const value =
      url instanceof Request ? url.url : url instanceof URL ? url.href : url;
    if (new URL(value).hostname === "api.github.com") {
      return new Response(JSON.stringify({ sha: COMMIT }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    // BodyInit wants an ArrayBuffer-backed view; Node's Buffer is typed over
    // ArrayBufferLike (it may sit on a SharedArrayBuffer), so hand Response a
    // plain Uint8Array over the same bytes.
    return new Response(new Uint8Array(zipBytes), {
      status: 200,
      headers: { "content-length": String(zipBytes.byteLength) },
    });
  }) as typeof fetch;
}

// The bundled backend/workflows overlay is opted into per test so the
// upstream-archive assertions stay independent of this repository's packs.
beforeEach(() => {
  vi.stubEnv("MIKE_LOCAL_WORKFLOWS_DIR", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GitHub workflow catalog preparation", () => {
  it("creates a validated temporary catalog and extracts assets", async () => {
    const temporaryRoot = await mkdtemp(
      path.join(tmpdir(), "catalog-source-test-"),
    );
    try {
      const prepared = await prepareWorkflowCatalog({
        temporaryRoot,
        fetchImpl: githubFetch(await archive()),
      });
      const document = validateWorkflowCatalogDocument(
        JSON.parse(await readFile(prepared.catalogPath, "utf8")) as unknown,
      );
      expect(document.source_commit).toBe(COMMIT);
      expect(document.workflows).toHaveLength(6);
      expect(
        document.workflows.find(
          (workflow) => workflow.workflow_key === "proofread",
        ),
      ).toMatchObject({
        distribution: "default",
        default_sort_order: 0,
        quick_action_name: "Proofread",
      });
      const asset = document.workflows.find(
        (workflow) => workflow.workflow_key === "proofread",
      )!.assets[0];
      expect(asset).toMatchObject({
        filename: "template.docx",
        file_type: "docx",
        size_bytes: 13,
      });
      await expect(readFile(asset.temporary_path, "utf8")).resolves.toBe(
        "test template",
      );

      await removePreparedWorkflowCatalog(prepared);
      await expect(readFile(prepared.catalogPath)).rejects.toMatchObject({
        code: "ENOENT",
      });
    } finally {
      await rm(temporaryRoot, { recursive: true, force: true });
    }
  });

  it("rejects duplicate workflow keys and cleans its temporary directory", async () => {
    const temporaryRoot = await mkdtemp(
      path.join(tmpdir(), "catalog-source-test-"),
    );
    try {
      await expect(
        prepareWorkflowCatalog({
          temporaryRoot,
          fetchImpl: githubFetch(await archive({ duplicate: true })),
        }),
      ).rejects.toThrow("duplicate key 'proofread'");
      await expect(readdir(temporaryRoot)).resolves.toEqual([]);
    } finally {
      await rm(temporaryRoot, { recursive: true, force: true });
    }
  });

  it("rejects oversized downloads before parsing and cleans up", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const value =
        url instanceof Request ? url.url : url instanceof URL ? url.href : url;
      if (new URL(value).hostname === "api.github.com") {
        return new Response(JSON.stringify({ sha: COMMIT }), { status: 200 });
      }
      return new Response("oversized", {
        status: 200,
        headers: { "content-length": String(11 * 1024 * 1024) },
      });
    }) as typeof fetch;
    const temporaryRoot = await mkdtemp(
      path.join(tmpdir(), "catalog-source-test-"),
    );
    try {
      await expect(
        prepareWorkflowCatalog({ temporaryRoot, fetchImpl }),
      ).rejects.toThrow("10 MB compressed limit");
      await expect(readdir(temporaryRoot)).resolves.toEqual([]);
    } finally {
      await rm(temporaryRoot, { recursive: true, force: true });
    }
  });
});

async function localPack(directory: string, packDirectory = "local-pack") {
  const pack = path.join(directory, "assistant-workflows", packDirectory);
  await mkdir(path.join(pack, "local-motion"), { recursive: true });
  await writeFile(
    path.join(pack, "pack.yaml"),
    `id: "local"
title: "Local Pack"
description: "Workflows maintained in this repository"
version: "1.0.0"
workflows:
  - "local-motion"
`,
  );
  await writeFile(
    path.join(pack, "local-motion", "SKILL.md"),
    skill({ key: "local-motion", title: "Local Motion", type: "assistant" }),
  );
  await writeFile(path.join(directory, "README.md"), "not a workflow");
  await writeFile(path.join(pack, ".DS_Store"), "ignored");
}

describe("local workflow overlay", () => {
  async function withTemporaryRoot<T>(run: (root: string) => Promise<T>) {
    const root = await mkdtemp(path.join(tmpdir(), "catalog-local-test-"));
    try {
      return await run(root);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }

  async function prepareDocument(
    temporaryRoot: string,
    localWorkflowsDirectory: string | null,
  ) {
    const prepared = await prepareWorkflowCatalog({
      temporaryRoot,
      localWorkflowsDirectory,
      fetchImpl: githubFetch(await archive()),
    });
    try {
      return validateWorkflowCatalogDocument(
        JSON.parse(await readFile(prepared.catalogPath, "utf8")) as unknown,
      );
    } finally {
      await removePreparedWorkflowCatalog(prepared);
    }
  }

  it("adds local workflows as add-ons alongside the upstream archive", async () => {
    await withTemporaryRoot(async (root) => {
      const local = path.join(root, "local");
      await localPack(local);
      const document = await prepareDocument(root, local);
      expect(document.source_commit).toBe(COMMIT);
      expect(document.workflows).toHaveLength(7);
      expect(
        document.workflows.find(
          (workflow) => workflow.workflow_key === "local-motion",
        ),
      ).toMatchObject({
        distribution: "addon",
        title: "Local Motion",
        pack_key: "assistant:local",
        pack_title: "Local Pack",
        quick_action_name: null,
      });
    });
  });

  it("refuses a local file that would replace an upstream one", async () => {
    await withTemporaryRoot(async (root) => {
      const local = path.join(root, "local");
      await mkdir(path.join(local, "assistant-workflows", "proofread"), {
        recursive: true,
      });
      await writeFile(
        path.join(local, "assistant-workflows", "proofread", "SKILL.md"),
        skill({ key: "proofread", title: "Proofread", type: "assistant" }),
      );
      await expect(prepareDocument(root, local)).rejects.toThrow(
        /collides with the upstream archive/,
      );
      expect(await readdir(root)).toEqual(["local"]);
    });
  });

  it("refuses a local workflow whose key duplicates an upstream one", async () => {
    await withTemporaryRoot(async (root) => {
      const local = path.join(root, "local");
      await mkdir(path.join(local, "assistant-workflows", "pack", "proofread"), {
        recursive: true,
      });
      await writeFile(
        path.join(local, "assistant-workflows", "pack", "pack.yaml"),
        `id: "dup"
title: "Dup"
description: "Dup"
version: "1.0.0"
workflows:
  - "proofread"
`,
      );
      await writeFile(
        path.join(local, "assistant-workflows", "pack", "proofread", "SKILL.md"),
        skill({ key: "proofread", title: "Proofread", type: "assistant" }),
      );
      await expect(prepareDocument(root, local)).rejects.toThrow(
        /duplicate key 'proofread'/,
      );
    });
  });

  it("fails when an explicitly configured directory is missing", async () => {
    await withTemporaryRoot(async (root) => {
      vi.stubEnv("MIKE_LOCAL_WORKFLOWS_DIR", path.join(root, "missing"));
      await expect(
        prepareWorkflowCatalog({
          temporaryRoot: root,
          fetchImpl: githubFetch(await archive()),
        }),
      ).rejects.toThrow(/local workflows directory does not exist/);
    });
  });

  it("can be disabled", async () => {
    await withTemporaryRoot(async (root) => {
      const document = await prepareDocument(root, null);
      expect(document.workflows).toHaveLength(6);
    });
  });

  it("parses the pre-trial motions pack bundled with the backend", async () => {
    await withTemporaryRoot(async (root) => {
      vi.unstubAllEnvs();
      delete process.env.MIKE_LOCAL_WORKFLOWS_DIR;
      const prepared = await prepareWorkflowCatalog({
        temporaryRoot: root,
        fetchImpl: githubFetch(await archive()),
      });
      try {
        const document = validateWorkflowCatalogDocument(
          JSON.parse(await readFile(prepared.catalogPath, "utf8")) as unknown,
        );
        const motions = document.workflows.filter(
          (workflow) => workflow.pack_key === "assistant:pre-trial-motions",
        );
        expect(motions.map((workflow) => workflow.workflow_key).sort()).toEqual([
          "motion-in-limine-draft",
          "motion-to-compel-draft",
          "motion-to-dismiss-draft",
          "summary-judgment-motion-draft",
        ]);
        for (const workflow of motions) {
          expect(workflow).toMatchObject({
            distribution: "addon",
            type: "assistant",
            practice: "Litigation",
            jurisdictions: ["United States (Federal)"],
          });
          expect(workflow.prompt_md).toContain("Draft only — not a filing");
          expect(workflow.prompt_md).toContain("[VERIFY");
          expect(workflow.prompt_md).toContain("/adverse-authority-sweep");
          expect(workflow.prompt_md).toContain("/citation-quote-audit");
        }
      } finally {
        await removePreparedWorkflowCatalog(prepared);
      }
    });
  });

  it("parses the legal research pack bundled with the backend", async () => {
    await withTemporaryRoot(async (root) => {
      vi.unstubAllEnvs();
      delete process.env.MIKE_LOCAL_WORKFLOWS_DIR;
      const prepared = await prepareWorkflowCatalog({
        temporaryRoot: root,
        fetchImpl: githubFetch(await archive()),
      });
      try {
        const document = validateWorkflowCatalogDocument(
          JSON.parse(await readFile(prepared.catalogPath, "utf8")) as unknown,
        );
        const research = document.workflows.filter(
          (workflow) => workflow.pack_key === "assistant:legal-research",
        );
        expect(
          research.map((workflow) => workflow.workflow_key).sort(),
        ).toEqual(["adverse-authority-sweep", "citation-quote-audit"]);
        for (const workflow of research) {
          expect(workflow).toMatchObject({
            distribution: "addon",
            type: "assistant",
            practice: "Litigation",
            pack_title: "Legal Research Pack",
            jurisdictions: ["United States (Federal)", "North Carolina"],
          });
          expect(workflow.prompt_md).toContain("Research current through");
          expect(workflow.prompt_md).toContain("not legal advice");
        }
        const byKey = new Map(
          research.map((workflow) => [workflow.workflow_key, workflow]),
        );
        expect(byKey.get("adverse-authority-sweep")?.prompt_md).toContain(
          "Possible disclosure under Rule 3.3(a)(2)",
        );
        const audit = byKey.get("citation-quote-audit")?.prompt_md ?? "";
        expect(audit).toContain("courtlistener_check_quote");
        expect(audit).toContain("never retry with a shorter piece");
      } finally {
        await removePreparedWorkflowCatalog(prepared);
      }
    });
  });

  it("parses the trial prep pack and privilege review bundled with the backend", async () => {
    await withTemporaryRoot(async (root) => {
      vi.unstubAllEnvs();
      delete process.env.MIKE_LOCAL_WORKFLOWS_DIR;
      const prepared = await prepareWorkflowCatalog({
        temporaryRoot: root,
        fetchImpl: githubFetch(await archive()),
      });
      try {
        const document = validateWorkflowCatalogDocument(
          JSON.parse(await readFile(prepared.catalogPath, "utf8")) as unknown,
        );
        const trialPrep = document.workflows.filter(
          (workflow) => workflow.pack_key === "assistant:trial-prep",
        );
        expect(
          trialPrep.map((workflow) => workflow.workflow_key).sort(),
        ).toEqual([
          "deposition-outline-draft",
          "element-proof-chart",
          "trial-chronology",
        ]);
        for (const workflow of trialPrep) {
          expect(workflow).toMatchObject({
            distribution: "addon",
            type: "assistant",
            practice: "Litigation",
            pack_title: "Trial Prep Pack",
            jurisdictions: ["United States (Federal)", "North Carolina"],
          });
          expect(workflow.prompt_md).toContain("Attorney work product");
          expect(workflow.prompt_md).toContain("[VERIFY");
        }

        const privilege = document.workflows.find(
          (workflow) => workflow.workflow_key === "privilege-review-first-pass",
        );
        expect(privilege).toMatchObject({
          distribution: "addon",
          type: "tabular",
          pack_key: null,
          title: "Privilege Review (First Pass)",
        });
        const columns = (privilege?.columns_config ?? []) as {
          index: number;
          name: string;
          format?: string;
          tags?: string[];
        }[];
        expect(columns.map((column) => column.index)).toEqual(
          columns.map((_, position) => position),
        );
        expect(
          columns.find((column) => column.name === "First-pass call")?.tags,
        ).toEqual([
          "Privileged",
          "Privileged - attorney to decide",
          "Recommend produce - attorney to confirm",
        ]);
      } finally {
        await removePreparedWorkflowCatalog(prepared);
      }
    });
  });

  it("parses the case opening pack and CUAD contract review bundled with the backend", async () => {
    await withTemporaryRoot(async (root) => {
      vi.unstubAllEnvs();
      delete process.env.MIKE_LOCAL_WORKFLOWS_DIR;
      const prepared = await prepareWorkflowCatalog({
        temporaryRoot: root,
        fetchImpl: githubFetch(await archive()),
      });
      try {
        const document = validateWorkflowCatalogDocument(
          JSON.parse(await readFile(prepared.catalogPath, "utf8")) as unknown,
        );
        const caseOpening = document.workflows.filter(
          (workflow) =>
            workflow.pack_key === "assistant:case-opening-correspondence",
        );
        expect(
          caseOpening.map((workflow) => workflow.workflow_key).sort(),
        ).toEqual([
          "case-assessment-memo",
          "client-status-letter",
          "opposing-counsel-letter",
          "pre-suit-demand-letter",
        ]);
        for (const workflow of caseOpening) {
          expect(workflow).toMatchObject({
            distribution: "addon",
            type: "assistant",
            practice: "Litigation",
            pack_title: "Case Opening & Correspondence Pack",
          });
          expect(workflow.jurisdictions).toContain("North Carolina");
          expect(workflow.prompt_md).toContain("[model knowledge — verify]");
          expect(workflow.prompt_md).toContain("## North Carolina notes");
        }

        const contractReview = document.workflows.find(
          (workflow) => workflow.workflow_key === "cuad-contract-review",
        );
        expect(contractReview).toMatchObject({
          distribution: "addon",
          type: "assistant",
          pack_key: null,
          title: "Contract Risk Review (CUAD)",
          practice: "Commercial",
        });
        expect(contractReview?.prompt_md).toContain("Christopher Sheehan");
      } finally {
        await removePreparedWorkflowCatalog(prepared);
      }
    });
  });
});
