# Privileged projects

A project's owner can mark it privileged under **Edit details**. From then on
its work only runs on:

- models that run locally: Ollama on the deployment's own machine or network
  (not an Ollama `cloud` model), or a
  [configured model](configured-models.md) with `"location": "local"`;
- providers its workspace has approved as holding a zero-retention agreement.
  A configured model with `"location": "cloud"` is approved on its own.

Approvals are in **Settings → Model Preferences → Privileged Projects**. In an
organization, its owners and admins set them for everyone; in Personal, each
person sets their own. Nothing is approved to start with. An approval records
what the person says about their agreement with the provider. Mike cannot check
it.

Marking a project, unmarking it and changing the approvals are written to the
audit log.

## Where it is enforced

`backend/src/lib/llm/matterPrivilege.ts` holds the rule.
`streamChatWithTools` and `completeText` in `backend/src/lib/llm/index.ts`,
which every model call goes through, check it before anything is sent. Each
caller has to say which projects, documents, reviews and conversations its
prompt draws on (`UsageContext.matter`), so a new caller cannot leave it out.
If the answer cannot be read, the call is refused. The model pickers hide what
the project may not use, but the server decides.

Chats, tabular reviews, playbook reviews, Word chats, subagents, chat titles
and memory are covered. A conversation in a privileged project is not used for
a person's own memory.

## What it does not cover

- Web search, CourtListener and connectors still work, and send what the
  assistant asks them for to those services.
- A document open in Word belongs to no project that Mike can see. Word chats
  are checked by the documents attached to them.
- Work done before the project was marked is not recalled from the provider
  that did it.
