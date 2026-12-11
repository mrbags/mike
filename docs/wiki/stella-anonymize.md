# Redacting client details

## What it does

When **Redact client details** is on, Cochrane replaces names and other
identifying details with placeholders before anything is sent to the AI
model, then puts the real details back in the answer you see. The model reads
"[PERSON_k3x9_1] signed the lease with [ORGANIZATION_k3x9_2]" instead of the
real names; you read the real names.

It covers everything Cochrane sends to the model: your messages, the documents
and pages it reads, earlier messages in the chat, tabular reviews, playbook
reviews and chat titles.

| Replaced with a placeholder | Left as written |
| --- | --- |
| People's names, organizations, street addresses and cities | Dates |
| Email addresses, phone numbers | Dollar amounts |
| Social Security, tax ID, passport, bank account and card numbers | US states and countries |
| Case and docket numbers, other ID and registration numbers | Everything else in the text |

Detection runs on Cochrane's own server; nothing is sent to an outside service
to find the details. It is built on the open-source stella anonymize library.

## How to use it

1. Open **Settings → Features**.
2. Under **Privacy**, switch on **Redact client details**.
3. Chat, review and draft as usual. Answers show the real names; there is
   nothing else to do.
4. To check that it is on, look at the switch. It is your own setting and
   stays on in every workspace you use, Personal or the firm's.

## Tips and limits

- **It is a safeguard, not a guarantee.** No detector catches every name. A
  nickname, a misspelling or a name that looks like an ordinary word can slip
  through. Keep following the firm's confidentiality rules (NC RPC 1.6) about
  what goes into any AI tool.
- **Only the AI model sees placeholders.** When the model uses one of
  Cochrane's tools (searching your documents, web search, a connector, the
  EDGAR lookup), Cochrane puts the real names back before the tool runs, so
  the search works. That also means those services receive the names, as they
  would with redaction off. Search through a model provider's own built-in web
  search goes out with placeholders and may find nothing.
- **Some answers get vaguer.** The model cannot use what it already knows
  about a public company or person it cannot see by name. Turn redaction off
  for research about public entities.
- **Placeholders can show through.** If the model invents a placeholder that
  was never assigned, you will see it as written, for example
  "[PERSON_k3x9_7]". Ask Cochrane to restate the answer with names.
- **Possessives may be included.** "John Smith's" can be replaced as a whole,
  so a placeholder sometimes stands for the name with its "'s".
- If the redaction step itself fails, Cochrane stops and tells you instead of
  sending the original text.

## Related

- [Settings](settings.md)
- [Assistant chat](assistant-chat.md)
- [SEC EDGAR company lookup](edgar-lookup.md)
