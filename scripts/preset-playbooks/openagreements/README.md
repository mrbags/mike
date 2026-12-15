# OpenAgreements reviewer checklists

These files are unmodified copies of reviewer checklists published by
[OpenAgreements](https://openagreements.org), taken from
[open-agreements/open-agreements](https://github.com/open-agreements/open-agreements)
at commit `2834dfedd2e8409cd35ccac3fe00c77763d2b7f8` (retrieved 2026-12-14),
`checklists/` directory.

| File | Upstream checklist |
| --- | --- |
| `non-compete/us/north-carolina.json` | [North Carolina Non-Compete Agreement Reviewer Checklist](https://openagreements.org/checklists/non-compete/us/north-carolina) |
| `non-compete/us.json` | [Non-Compete Agreement Reviewer Checklist](https://openagreements.org/checklists/non-compete/us) |
| `employment-offer-letter/us.json` | [Employment Offer Letter Reviewer Checklist](https://openagreements.org/checklists/employment-offer-letter/us) |
| `invention-assignment/us.json` | [CIIAA Reviewer Checklist](https://openagreements.org/checklists/invention-assignment/us) |

## License

The checklist content is licensed under the Creative Commons Attribution 4.0
International Public License (CC BY 4.0); the full text is in `LICENSE` and the
upstream notice in `NOTICE`. The checklists are by Steven Obiajulu, J.D., and
published by openagreements.org (OM Innovation AI Inc., "UseJunior"). Quoted
source excerpts and linked materials belong to their owners.

`scripts/build-preset-playbooks.mjs` adapts these files into the preset
playbooks in `frontend/src/app/components/playbooks/presetPlaybooks.json`. The
adaptation converts each checklist item into a playbook rule and moves its
jurisdiction notes and cited authorities into the rule's guidance. Each preset's
description carries the attribution, license link, and a note of these changes.
The adaptation is not endorsed by OpenAgreements.

The checklists are legal information, not legal advice. Verify each cited
authority before relying on it.

To update, copy the new upstream files over these ones, update the commit above
and `UPSTREAM` in the generator, then run
`node scripts/build-preset-playbooks.mjs` and commit both together.
