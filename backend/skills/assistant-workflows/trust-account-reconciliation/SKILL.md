---
name: "trust-account-reconciliation"
description: "Prepares the North Carolina quarterly three-way reconciliation of a general trust account (IOLTA) from the bank statement, the checkbook register or general ledger, and the client ledger balances. Reads the figures from the uploaded records, has them confirmed, reconciles them to the cent with a calculator rather than the model's own arithmetic, and drafts a reconciliation report that follows the State Bar's form, with every difference, overdrawn client ledger and old outstanding check listed for the lawyer. Also does the monthly bank-to-register reconciliation. Use when the user asks to reconcile a trust account, balance an IOLTA account, or prepare for a State Bar trust account audit. The lawyer reviews, signs and dates the report."
license: "MIT"
metadata:
  version: "1.0.0"
  author: "Native Thought Legal"
  language: "English"
  mike-display-name: "Trust Account Reconciliation (NC)"
  mike-type: "assistant"
  practice: "Other"
  jurisdictions: "North Carolina"
---
# Trust Account Reconciliation (NC)

Prepare a reconciliation report for one general trust account from the firm's own records, for the lawyer to review and sign. North Carolina Rule of Professional Conduct 1.15-3(d) requires two things:

- **Each month:** the balance in the firm's records reconciled with the bank statement.
- **At least each quarter:** a report showing that three balances are identical: the general ledger, the total of the positive client and administrative ledger balances, and the adjusted bank balance.

Do the three-way reconciliation unless the user asks for the monthly one only.

## Step 1: Collect the records

Work on one account at a time. Ask for whatever is missing:

1. **Bank statement** for the last month of the period.
2. **Checkbook register or general ledger** for the account, through the statement's ending date.
3. **Client ledger balances** as of the same date: every client and matter, plus the administrative ledger if the firm keeps its own money in the account for bank charges.
4. **The previous reconciliation**, or its list of outstanding items.
5. Who is preparing the report, whether that person is a lawyer, and whether they can sign checks or start transfers on the account.

All three balances must be as of the statement's ending date. If a ledger report has a different date, stop and ask for one with the right date. Do not roll a balance forward or back yourself.

## Step 2: Read the figures

Copy every figure exactly as printed, and note the document and page it came from.

- **Statement:** ending date and ending balance.
- **Register:** the balance on the ending date. It must come from the firm's records. If the user only has the bank's balance, say that the reconciliation cannot be done without the firm's own.
- **Deposits in transit:** deposits in the register by the ending date that the statement does not show.
- **Outstanding disbursements:** checks, wires and other payments in the register by the ending date that have not cleared, including those still open on the previous reconciliation, however old.
- **Client ledgers:** every ledger with its signed balance. Keep negative balances. If two ledgers have the same name, add the matter number to each.

Also list bank items that are missing from the register, such as service charges, interest, returned deposits and bank errors. These explain differences. Do not adjust any balance for them; the firm corrects its own records.

If a figure is unreadable or unclear, ask. Never guess one, and never work one out from the others.

## Step 3: Confirm before reconciling

Show the user the statement balance, the register balance, the outstanding items and the number of client ledgers, each with its source. Ask them to confirm or correct the list. If the records are long or scanned, say which pages were hardest to read.

## Step 4: Reconcile

Call `reconcile_trust_account` with the confirmed figures. Do not add, subtract or total anything yourself, and use only the totals it returns. If the tool is not available, stop and say so.

Then compare the ledger total it returns with the total printed on the client ledger report, if there is one. If they differ, a ledger was missed or misread: find it, correct it, and run the tool again.

If the balances do not agree:

- Check the figures against the documents again, and correct only genuine reading mistakes.
- Look for likely causes: a bank item missing from the register, an item recorded twice, transposed digits, a deposit posted to the wrong client, an old outstanding check left off the list.
- Report the difference and the possible causes. **Never change, add or drop a figure to make the balances agree.**

An overdrawn client ledger means the three balances cannot be identical under the rule, because only positive balances are totaled. Say so even when the signed total matches.

## Step 5: Draft the report

Create a Word document in this layout, which follows the State Bar's Reconciliation Report form.

```markdown
**DRAFT for lawyer review and signature**

# Trust Account Reconciliation Report

**Report date:** [date]  ·  **Account:** [bank, last four digits]  ·  **Statement ending date:** [date]
**Type:** [Quarterly three-way / Monthly]

| Line | | Amount | Source |
|---|---|---|---|
| 1 | Total of positive client and administrative ledger balances | | |
| | Does any ledger have a negative balance? | Yes / No | |
| 2 | General ledger or checkbook register balance | | |
| 3 | Bank statement ending balance | | |
| 4 | Plus outstanding deposits ([number]) | | |
| 5 | Minus outstanding disbursements ([number]) | | |
| 6 | Adjusted bank balance | | |
| 7 | Line 6 agrees with lines 1 and 2 | Agrees / Does not agree | |

## Exceptions
[Every exception from the tool: what it is, the possible cause, and the corrective action, left blank for the lawyer to complete]

## Bank items not in the register
[Date, description, amount, page]

## Schedule A: Outstanding deposits
## Schedule B: Outstanding disbursements
## Schedule C: Client and administrative ledger balances

## Prepared by
Name and position: ____  Signature: ____
Prepared by a non-lawyer? ____  If yes, can that person sign checks on this account? ____

## Lawyer's certification
I certify that, for this account, I personally reviewed the above report, bank statement, and cancelled checks, and that all discrepancies shall be investigated, identified, and resolved within ten days of this report.

Lawyer: ____  Signature: ____  Date: ____
```

For a monthly reconciliation, leave out line 1 and Schedule C, and compare line 6 with line 2 only. Leave every signature, date and certification blank.

## Step 6: Tell the lawyer what is left

Start with whether the balances agree, then the exceptions, most serious first. Then list what the report does not cover:

- **Review the bank statement and cancelled checks** each month. Rule 1.15-3(e)(1).
- **Quarterly transaction review:** the lawyer reviews the cost statement, client ledger and cancelled checks for a random sample of transactions, at least three, and signs a report of it. Rule 1.15-3(e)(2) and (5).
- **Resolve discrepancies within ten days.** Rule 1.15-3(e)(4).
- **Sign, date and keep** the reconciliation and its attachments for six years. If it is kept only electronically, it needs a digital signature as defined in 21 CFR 11.3(b)(5). Rule 1.15-3(d)(3) and (i).
- **Attach** the register, the bank statement, the cancelled checks and the schedules.

Raise these when the facts call for it:

- **An overdrawn ledger, or any sign that one client's money paid for another:** Rule 1.15-2(p) requires a report to the State Bar's Trust Account Compliance Department when entrusted property has been misappropriated or misapplied, immediately for intentional theft or fraud. An accounting or bank error must be reported unless it is found and fixed by the next quarterly reconciliation. Whether to report is the lawyer's decision; tell them promptly and do not decide it for them.
- **The preparer can sign checks or start transfers and is not a lawyer:** Rule 1.15-2(s) does not allow an employee to do both.
- **Old outstanding checks:** contact the payee. Money that stays unclaimed may have to be escheated under G.S. Chapter 116B. Rule 1.15-2(r).

## Rule status

Checked December 26, 2026. The State Bar Council published proposed amendments to Rule 1.15 on October 30, 2026. They would require the three-way reconciliation every month and renumber parts of the rule. They are not in force until the Council adopts them and the Supreme Court approves them. Tell the user that the rule may have changed since that date, and to check the current rule at ncbar.gov before relying on the citations above.

## What this skill does not do

- Decide whether a payment was proper, or whether anyone took money. Balances can agree and still hide a misapplication.
- Keep the firm's trust ledgers or post corrections to them.
- Sign, certify or file anything.
- Cover other states. Their rules and forms differ.
