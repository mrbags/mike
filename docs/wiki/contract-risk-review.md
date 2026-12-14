# Contract Risk Review (CUAD)

> **Pending.** This workflow is in review and is not in Cochrane yet. This
> page describes how it will work once it is merged and deployed.

## What it does

**Contract Risk Review (CUAD)** reviews any commercial contract from your
client's side when there is no [playbook](playbooks.md) for it. It checks the
document first (blank fields, missing exhibits, draft or signed), scans for red
flags, then goes clause by clause through the 41 categories of the Contract
Understanding Atticus Dataset (CUAD) and related terms. It compares key terms
with common market positions, lists missing provisions with suggested
language, flags internal inconsistencies, and ends with a negotiation priority
list rating how negotiable each ask is.

It has extra checklists for NDAs, SaaS and master services agreements,
payment and merchant agreements, M&A agreements, and finder or broker
agreements, and North Carolina notes on non-competes, fee clauses
(§ 6-21.6), out-of-state forum clauses (§ 22B-3) and jury waivers (§ 22B-10).

## How to use it

1. Go to **Workflows → Add-ons**, find **Contract Risk Review (CUAD)**, and
   **Import** it.
2. In a chat or project chat, type `/cuad-contract-review` and attach the
   contract.
3. Tell Cochrane which party your client is, if the contract does not make it
   clear.
4. Review the report. Every risk quotes the contract section it comes from.
5. If you want the suggested redlines in the document, ask Cochrane to apply
   the approved ones as tracked changes, then [review the edits](reviewing-edits.md).

## Tips and limits

- If your firm has a playbook for this kind of contract, use the playbook
  review instead. This workflow uses general market benchmarks, not your
  firm's positions.
- Benchmarks are rules of thumb and vary by industry and deal size.
- North Carolina notes come from model knowledge and are tagged for
  verification.

## Related

- [Contract playbooks](playbooks.md)
- [Reviewing Cochrane's edits](reviewing-edits.md)
- [Workflows](workflows.md)
