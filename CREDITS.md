# Open-source credits

Mike is built with the work of open-source maintainers and contributors. Thank
you for making these projects available and for the care that goes into them.

This page highlights the projects behind Mike's document tools, applications,
infrastructure, and development workflow, including optional local integrations.

## Documents and spreadsheets

| Project | How Mike uses it |
| --- | --- |
| [LibreOffice](https://www.libreoffice.org/) | Server-side conversion of legacy `.doc` and `.ppt` files to PDF, and their text extraction. |
| [PDF.js](https://github.com/mozilla/pdf.js) | PDF viewing in the browser and PDF text extraction on the backend through `pdfjs-dist`. |
| [@cantoo/pdf-lib](https://github.com/cantoo-scribe/pdf-lib) | Assembling exhibit binders: copying, numbering, indexing and linking PDF pages (MIT). |
| [bundlebuild](https://github.com/kevanwee/bundlebuild) | The exhibit binder follows its approach: check the files, then number, stamp and index them. Reimplemented in TypeScript, no code copied (MIT). |
| [EigenPal DOCX Editor](https://github.com/eigenpal/docx-editor) | Browser-based Word document viewing and editing through `@docx-editor.dev/core`, `@docx-editor.dev/react`, and the packaged fonts. The backend runs the same core headlessly to record the assistant's document edits as tracked changes. |
| [EigenPal PPTX Editor](https://github.com/eigenpal/pptx-editor) | Browser-based PowerPoint viewing through `@pptx-editor.dev/core` and `@pptx-editor.dev/react`. |
| [Mammoth](https://github.com/mwilliamson/mammoth.js) | Extracting content from Word documents. |
| [docx](https://github.com/dolanmiu/docx) | Creating Word documents. |
| [FortuneSheet](https://github.com/ruilisi/fortune-sheet) | Interactive spreadsheet viewing and editing. |
| [LuckyExcel](https://github.com/dream-num/Luckyexcel) | Importing Excel workbooks into the spreadsheet viewer. |
| [SheetJS Community Edition](https://git.sheetjs.com/sheetjs/sheetjs) | Reading and processing spreadsheet data on the backend. |
| [ExcelJS](https://github.com/exceljs/exceljs) | Building Excel workbook exports. |
| [JSZip](https://github.com/Stuk/jszip) | Reading and writing ZIP-based document packages. |
| [fast-xml-parser](https://github.com/NaturalIntelligence/fast-xml-parser) | Parsing document XML. |
| [OpenAgreements](https://github.com/open-agreements/open-agreements) | Preset contract-review playbooks adapted from its reviewer checklists by Steven Obiajulu, J.D. (non-compete, including the North Carolina overlay; employment offer letter; and CIIAA), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Sources, license, and changes are recorded in `scripts/preset-playbooks/openagreements/`. |
| [Defuddle](https://github.com/kepano/defuddle) | Extracting the main content of web pages the assistant reads. |
| [linkedom](https://github.com/WebReflection/linkedom) | Parsing web pages on the backend. |

## Application and interface

| Project | How Mike uses it |
| --- | --- |
| [Node.js](https://nodejs.org/) | JavaScript runtime for the backend and application tooling. |
| [TypeScript](https://www.typescriptlang.org/) | Typed application code across the web app, backend, and Word add-in. |
| [React](https://react.dev/) | User interfaces for the web app and Word add-in. |
| [Next.js](https://nextjs.org/) | Web application framework. |
| [Express](https://expressjs.com/) | Backend HTTP API. |
| [Tailwind CSS](https://tailwindcss.com/) | Shared styling and design tokens. |
| [shadcn/ui](https://ui.shadcn.com/) and [Radix Primitives](https://www.radix-ui.com/primitives) | Reusable interface components and accessible interactions. |
| [Lucide](https://lucide.dev/) | Interface icons. |
| [Lobe Icons](https://github.com/lobehub/lobe-icons) | Provider logos vendored from `@lobehub/icons-static-svg` 1.95.1 (MIT); license in `frontend/public/icons/providers/`. Brand marks belong to their respective owners. |
| [Tiptap](https://github.com/ueberdosis/tiptap) and [ProseMirror](https://prosemirror.net/) | Rich-text editing in the web app and Word add-in. |
| [react-markdown](https://github.com/remarkjs/react-markdown), [remark](https://github.com/remarkjs/remark), and [rehype](https://github.com/rehypejs/rehype) | Rendering Markdown, tables, and formatted assistant responses. |
| [Marked](https://github.com/markedjs/marked) | Markdown parsing. |
| [KaTeX](https://katex.org/) | Mathematical notation. |
| [DOMPurify](https://github.com/cure53/DOMPurify) | Sanitizing HTML content. |
| [Recharts](https://recharts.org/) | Charts and data visualization. |

## AI, data, and infrastructure

| Project | How Mike uses it |
| --- | --- |
| [Pi](https://github.com/earendil-works/pi) | Desktop model streaming and recovery of local chat writes. |
| [AI SDK](https://github.com/vercel/ai) | Language-model integrations, streaming, and tool calls. |
| [Pi](https://github.com/earendil-works/pi) (`pi-schema`, `pi-codemode`) and [quickjs-wasi](https://github.com/vercel-labs/quickjs-wasi) | Checking tool-call arguments against their schemas, and the sandbox that runs `run_script`. |
| [Model Context Protocol TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) | Connections to MCP tools and servers. |
| [stella anonymize](https://github.com/stella/anonymize) | Local detection and placeholder replacement of names and identifiers before text is sent to a model, through `@stll/anonymize` (Apache-2.0). |
| [stella](https://github.com/stella/stella) | The SEC EDGAR company lookup in `backend/src/lib/edgar.ts` is adapted from stella's business-registries EDGAR client (Apache-2.0). |
| [Doctor](https://github.com/freelawproject/doctor) and [X-Ray](https://github.com/freelawproject/x-ray) | Free Law Project's document service, run unmodified as an optional container for OCR and failed-redaction checks (BSD-2-Clause; X-Ray uses PyMuPDF, AGPL-3.0). |
| [eyecite](https://github.com/freelawproject/eyecite) and [reporters-db](https://github.com/freelawproject/reporters-db) | The case-citation finder in `backend/src/lib/caseCitations.ts` is modelled on eyecite, and `backend/src/lib/reporterAbbreviations.ts` is generated from reporters-db (BSD-2-Clause; license text below). |
| [oblig-register](https://github.com/kevanwee/oblig-register) | The contract obligations register in `backend/src/modules/obligations/` adapts its obligation model, date-resolution order and extraction rules (MIT, Copyright (c) 2026 kevanwee; license text below). It was rewritten in TypeScript with US federal holidays in place of the Singapore calendar. |
| [Corpus Open](https://github.com/teakesdev/corpus-open) | The table and rules in `backend/src/lib/impossibleCitations.ts`, which flag case citations that cannot exist, are adapted from its citation screen, and the record quote check in `backend/src/modules/chat/engine/recordQuotes.ts` follows its idea (Apache-2.0). |
| [LQ.AI](https://github.com/LegalQuants/lq-ai) | The rules for matching quotes to scanned text despite text-recognition misreads, in `normalizeWithMap`, come from its citation engine (Apache-2.0). |
| [Descrybe Legal Research Workflows](https://github.com/descrybe-com/descrybe-legal-research-workflows) | The Legal Research Pack in `backend/skills/assistant-workflows/legal-research-pack/` adapts Descrybe's `authority-finder` and `citation-quote-auditor` workflows (Apache-2.0, Copyright 2026 Descrybe). The workflows were rewritten to run on CourtListener, DingDuff and the optional Descrybe Legal Engine connector, the adverse sweep defaults to filing mode and adds a Rule 3.3 disclosure check, and the quote check never retries with a shortened quote. |
| [Clio MCP](https://github.com/oktopeak/clio-mcp) | Oktopeak's Clio tools (MIT), run unmodified from `@oktopeak/clio-mcp` inside the optional container in `docker/clio-mcp/`. |
| [Ollama](https://github.com/ollama/ollama) | Optional local language-model inference. |
| [Zod](https://github.com/colinhacks/zod) | Runtime schema validation. |
| [PostgreSQL](https://www.postgresql.org/) | Persistent application data. |
| [Supabase](https://github.com/supabase/supabase) and [Supabase Auth](https://github.com/supabase/auth) | Database tooling, authentication, and client libraries. |
| [PostgREST](https://github.com/PostgREST/postgrest) | REST access to PostgreSQL in the local stack. |
| [Redis](https://github.com/redis/redis), [BullMQ](https://github.com/taskforcesh/bullmq), and [ioredis](https://github.com/redis/ioredis) | Background queues and their Redis transport. |
| [RustFS](https://github.com/rustfs/rustfs) | S3-compatible object storage in the local stack. |
| [AWS SDK for JavaScript](https://github.com/aws/aws-sdk-js-v3) | Access to S3-compatible document storage. |
| [NGINX](https://github.com/nginx/nginx) | Gateway routing in the local stack. |
| [Mailpit](https://github.com/axllent/mailpit) | Capturing email during local development. |
| [Sentry JavaScript SDKs](https://github.com/getsentry/sentry-javascript) | Error reporting across the backend, web app, and Word add-in. |
| [Undici](https://github.com/nodejs/undici) | Backend HTTP requests. |

## Workflow content

| Project | How Mike uses it |
| --- | --- |
| [claude-for-legal](https://github.com/anthropics/claude-for-legal) | The Pre-Trial Motions Pack, Trial Prep Pack and first-pass privilege review in `backend/skills/` are adapted from its `litigation-legal` skills (Apache-2.0). |
| [CaseMark skills](https://github.com/CaseMark/skills) | The case assessment memo and pre-suit demand letter workflows are adapted from its `case-intake-initial-fact-memo` and `demand-letter` skills (Apache-2.0). |
| [LegalQuants lq-plugin-oss](https://github.com/LegalQuants/lq-plugin-oss) | The client status letter and opposing counsel letter workflows are adapted from its `client-update` and `correspondence` litigation skills (Apache-2.0). |
| [iolta-three-way-trust-recon](https://github.com/shihaowei49-cloud/iolta-three-way-trust-recon) | The trust account reconciliation in `backend/src/lib/trustReconciliation.ts` and its tests are ported from commit `7aa42aa` (MIT; license text below), with the North Carolina positive-balance total added. |
| [claude-legal-skill](https://github.com/evolsb/claude-legal-skill) | The CUAD contract risk review workflow is adapted from its `contract-review` skill (MIT; notice in `backend/skills/README.md`). |

## Development and testing

| Project | How Mike uses it |
| --- | --- |
| [Vitest](https://vitest.dev/) | Unit and integration tests. |
| [Testing Library](https://testing-library.com/) and [jsdom](https://github.com/jsdom/jsdom) | Component and browser-DOM tests. |
| [Playwright](https://playwright.dev/) | Browser end-to-end tests. |
| [axe-core](https://github.com/dequelabs/axe-core) | Automated accessibility checks. |
| [SuperTest](https://github.com/ladjs/supertest) | HTTP API integration tests. |
| [Stryker](https://stryker-mutator.io/) | Mutation testing. |
| [Ladle](https://ladle.dev/) | Component catalog and isolated UI previews. |
| [ESLint](https://eslint.org/) and [Prettier](https://prettier.io/) | Code quality and formatting tools. |
| [Vite](https://vite.dev/), [webpack](https://webpack.js.org/), and [PostCSS](https://postcss.org/) | Development servers, bundling, and CSS processing. |
| [OpenNext](https://opennext.js.org/) | Cloudflare deployment support for the web app. |
| [Office Add-in tooling](https://github.com/OfficeDev/Office-Addin-Scripts) | Local development and debugging for the Word add-in. |

## Dependency details

We also thank the authors of the many supporting and transitive dependencies
that these projects rely on. This is a curated acknowledgment, rather than a
complete dependency inventory. Direct dependencies are recorded in the
[root](package.json), [frontend](frontend/package.json),
[backend](backend/package.json), and [Word add-in](word-addin/package.json)
package manifests; their lockfiles record resolved JavaScript dependencies.
The [Compose stack](docker-compose.yml) and application Dockerfiles also record
system and service dependencies.

Each third-party project retains its own license and copyright notices. Refer
to the license and notice files distributed with the versions in use. Please
keep this page current when adding or replacing a significant dependency.

## License texts

### reporters-db and eyecite

```text
BSD 2-Clause License

Copyright (c) 2020, Free Law Project
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

reporters-db carries the same terms, Copyright (c) 2014, Free Law Project.

### oblig-register

```text
MIT License

Copyright (c) 2026 kevanwee

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### iolta-three-way-trust-recon

```text
MIT License

Copyright (c) 2026 shihaowei49-cloud contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
