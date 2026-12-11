# Client intake and conflict checks

> Waiting on review: this page describes the feature as built. It is not in
> the deployed app until the change is merged and deployed.

## What it does

Client intake takes a prospective client from first contact to a new matter,
in the order the ethics rules expect:

1. **Conflicts first.** You enter who is involved before anyone hears what
   happened. Cochrane checks every name against the parties of your firm's
   matters and against earlier intakes, including spelling variations
   ("Jonathon Smyth" finds "Jonathan Smith") and company suffixes ("Acme Inc."
   finds "Acme Holdings, LLC"). The client's story stays locked until the
   check is clear or an attorney clears it.
2. **Emergencies flagged at once.** As the story is typed, Cochrane looks for
   a court date today or tomorrow, a lockout or utility shut-off, an arrest,
   a deadline that is about to pass, threats of violence, or self-harm. It
   shows the firm's "call now" message and, where it fits, 911, the 988
   Suicide & Crisis Lifeline or the National Domestic Violence Hotline.
   Urgency can only go up: a later, calmer story never lowers it.
3. **No sensitive numbers.** Social Security, card and bank account numbers
   are removed from the story when it is saved.
4. **No legal advice to the client.** Cochrane drafts an attorney summary and
   a short message for the client. If the client message gives advice,
   assesses the case or predicts an outcome, it is replaced with a standard
   acknowledgment before anyone can send it.

These rules run in Cochrane's code, not only in the AI's instructions, so
they apply every time.

## How to use it

**Take an intake**

1. Click **Intake** in the sidebar, then the **+** (New intake) button.
2. Enter the prospective client's name, and their email, phone and type of
   matter if you have them.
3. Under **Everyone else involved**, add the other side and anyone else
   named, such as a landlord, employer, spouse or insurer. Choose **Other
   side** or **Other person involved** for each.
4. Click **Check for conflicts**. The intake opens with the result under
   **1. Conflict check**.
5. If it says **No conflicts found**, go on to **2. What happened**.

**If the check finds a possible conflict**

1. Stop. Don't take the client's story yet.
2. Read **Matches to review**. Each line shows which name matched, what it
   matched, and where (a matter, or an earlier intake). A matter you can't
   open is shown without its name; ask its owner.
3. If a name was wrong or missing, click **Edit people involved**, fix it and
   click **Save and check again**.
4. An attorney who decides the match is not a conflict writes the reason in
   **Attorney's reason the intake can go on** and clicks **Clear and
   continue**. The reason is kept on the intake.

**Take the story and summarize it**

1. Under **2. What happened**, type the client's account in their own words
   and click **Save story**. If a warning box appears while you type, act on
   it first: tell the client to call the firm now, or give them the crisis
   line shown.
2. Under **3. Summary for the attorney**, click **Summarize with AI**.
   Cochrane lists the facts, key dates, what the client wants and what is
   still missing, and drafts a **Message for the client**.
3. If the summary says the story names people or companies that were not
   conflict-checked, click **Add them and check again**.

**Decide**

1. Under **4. Decide**, click **Accept and open matter**. Cochrane creates a
   project in the same workspace and copies the intake's people into the
   matter's **Parties** tab, so future intakes are checked against them.
2. Or click **Decline**. The intake stays on the list as declined, and its
   names still count in future conflict checks.

**Keep a matter's parties current**

1. Open the matter under **Projects** and click the **Parties** tab.
2. Add each party's name and choose **Client**, **Other side** or **Other
   person involved**, then click **Add party**.
3. Add parties to matters that existed before intake, or conflict checks
   won't see them.

## Tips and limits

- The conflict check is only as good as the parties recorded on your
  matters. Matters opened before this feature have none until you add them.
- In a firm workspace, the check covers every matter and intake in that
  workspace, including ones you can't open. In Personal, it covers your own.
- A match is a lead, not a finding. An attorney decides whether it is a
  conflict; Cochrane does not.
- The intake is run by firm staff, with the client present or on the phone.
  There is not yet a link a client can fill in on their own.
- The AI summary uses your last-chosen Assistant model. Check it against the
  story before relying on it.
- Emergency screening looks for common phrases. It can miss a situation that
  is described another way, so read every story.
- Declining an intake does not send a letter. Send the prospective client a
  non-engagement letter yourself.

## Related

- [Projects (matters)](projects.md)
- [Client questionnaires](client-questionnaires.md)
- [SEC EDGAR company lookup](edgar-lookup.md)
