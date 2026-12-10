# Subagents

## What it does

For a large task, the Assistant can hand self-contained parts to subagents
that work at the same time, for example reviewing several long documents,
researching case law, or making a set of edits. Each subagent reports back
and the Assistant writes the final answer. Up to 8 can run for one answer.

## How to use it

There is nothing to switch on. Cochrane decides when a task is worth
splitting. You can encourage it:

1. In an Assistant or project chat, describe a task with clearly separate
   parts, for example "Review each of these five leases for assignment and
   change-of-control terms, then summarize the differences."
2. Review the result. Any edits subagents made appear as the usual
   accept/reject cards. See [Reviewing Cochrane's edits](reviewing-edits.md).

## Tips and limits

- Subagents use more of the model budget than answering directly.
- A subagent has only your access and the chat's tools; it cannot ask you
  questions.
- Not used in tabular review, workflows or the Word add-in.

## Related

- [Assistant chat](assistant-chat.md)
- [Legal research](legal-research.md)
