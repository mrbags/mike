# Legal Research Pack

## What it does

The **Legal Research Pack** has two skills for checking a position before
it goes to a court or a client.

| Skill | Command | What it does |
| --- | --- | --- |
| Adverse Authority Sweep | `/adverse-authority-sweep` | Searches on purpose for the cases against a proposition, sorts what it finds into supporting, limiting, distinguishing and adverse authority with each case's weight in your forum, and lists any directly adverse controlling authority you may have to disclose under Rule of Professional Conduct 3.3(a)(2) |
| Citation and Quote Audit | `/citation-quote-audit` | Checks every case citation and quoted passage in a draft (yours or the other side's) against the opinion, word for word, checks passages quoted from your exhibits, depositions and filings against the document and page cited, says whether the words come from the majority, a concurrence or a dissent, and separately checks whether each case supports the sentence it is cited for |

Both skills use whichever research sources are switched on in your
workspace, say which ones they used, and keep anything they could not check
visibly marked as unchecked.

## How to use it

1. Turn on the research sources you have under **Settings → Connectors**:
   CourtListener, DingDuff, and Descrybe Legal Engine. See
   [Legal research](legal-research.md). The more sources are on, the more
   thorough the sweep can be.
2. Go to **Skills → Add-ons**, open the **Legal Research Pack**, and
   **Import** both skills.
3. In a project or Assistant chat, type the command.
   - For a sweep, give the proposition, the court, and our side, for example
     "`/adverse-authority-sweep` A landlord's breach of the implied warranty of
     habitability is a defense to summary ejectment for nonpayment. Wake
     County District Court, we represent the tenant."
   - For an audit, attach or name the draft, for example
     "`/citation-quote-audit` the opposition brief in this matter."
4. Read the report. In a sweep, start with **Possible disclosure under Rule
   3.3(a)(2)** and **Adverse authority**. In an audit, start with
   **High-priority issues** and the count of unchecked quotes.

The motion skills in the [Pre-Trial Motions Pack](pre-trial-motions.md)
offer both checks when a draft is finished.

For a document, Cochrane first lists every full case citation in it by pattern,
so the audit covers all of them. The draft itself stays on Cochrane's server
for that step.

## How quotes are checked

Cochrane fetches the case from CourtListener and compares the quote as the
draft has it, without shortening or correcting it. Each quote gets one result:

| Result | Meaning |
| --- | --- |
| Exact | The words are in the opinion. Only spacing and curly-versus-straight quotation marks may differ. |
| Exact with omissions or alterations | Every quoted piece is in the opinion, in order, but the draft uses an ellipsis or brackets. Read what was left out or changed. |
| Wording differs | The passage is there with different words, capitals or punctuation. The report shows the court's words. |
| Not found | The words are not in the opinion text Cochrane could read. |
| Unchecked | Cochrane could not read the opinion text. This is never treated as verified. |

Quotes from the **record** (an exhibit, a deposition, a contract, a filing) are
checked the same way against the document in your project, and Cochrane also
checks the page:

| Page result | Meaning |
| --- | --- |
| On the cited page | The words are there. |
| On the printed page | The cite matches the number printed on the page, though the PDF counts it differently. |
| Wrong page | The words are in the document, but on the page shown. |
| No pages | A Word file has no fixed pages, so only the words were checked. |

You can also ask for this on its own, without the skill: "Check the quotes in
this motion against the exhibits." The documents quoted from must be in the
project or attached.

Cochrane also flags **citations that cannot exist**, such as a volume of F.3d
past 999, before looking anything up. It covers the federal reporters and the
regional ones such as S.E.2d, but not N.C. or N.C. App.

Words found only in a dissent or concurrence are flagged. Some older cases are
held on CourtListener as one combined text that can include separate opinions,
and the report says so when that happens.

## Tips and limits

- Page numbers are the PDF's own, counted from the first page. Transcripts and
  Bates-stamped sets often number differently, so look at the page before you
  change a cite.
- Quotes in a scan are matched despite common text-recognition mistakes, and
  the report says so. Compare those with the page image.
- When a quote runs over a page break, the report shows any lines it skipped
  there. Confirm they are only a header, footer or footnote.
- Block quotes without quotation marks are easy to miss. Point them out.
- This is research support, not legal advice. Read every case before relying
  on it.
- The sweep can only search with the sources that are on. CourtListener in
  Cochrane confirms and reads cases but does not search by topic, so for a
  full sweep turn on Descrybe Legal Engine or DingDuff, or run the listed
  searches in Westlaw or Lexis yourself. The report says when the search was
  thin.
- A citator screen (DingDuff or Descrybe) is a screen, not a full citator
  review.
- Whether a case must be disclosed under Rule 3.3 is your judgment. The sweep
  only makes sure it is not missed.
- Searches and quotes go to the outside services you have switched on. Leave
  client names and confidential facts out of research questions.

## Related

- [Legal research](legal-research.md)
- [Pre-trial motions](pre-trial-motions.md)
- [Skills](skills.md)
