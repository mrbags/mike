# Deadline calendaring

## What it does

Record the event that starts a clock in a matter, such as service of the
complaint, and Cochrane works out the deadlines that event sets under the
court rules. It counts days the way the rules do (weekends, court holidays,
extra days for mail service), shows the rule behind each date, and flags
dates that need a closer look. Once a person verifies a deadline, it can be
put on their Google Calendar.

Supported rule sets: federal civil, North Carolina civil (superior and
district court), South Carolina, Wisconsin and Florida.

## How to use it

1. Open the matter under **Projects** and click the **Deadlines** tab.
2. Click **Add event**.
3. Choose the rule set (court), the triggering event (for example "Complaint
   served on the defendant"), its date, and how it was served.
4. Check the preview under **Deadlines this event sets**, then click
   **Add deadlines**.
5. Open each deadline to see how the date was computed, the rule citation and
   a confidence level. Read the rule, then click **Mark verified**. Use
   **Dismiss** for a deadline that does not apply, or change the date with a
   reason (for example, the court granted an extension).
6. Click **Sync to Google Calendar** to add verified deadlines to your
   calendar. Each event is all-day with reminders 7 days and 1 day before.
7. If the triggering event's date changes, edit the event and choose
   **Save and recompute**. Any verified deadline whose date moves goes back to
   **Needs review** and comes off your calendar until you verify it again.

## Tips and limits

- Only verified deadlines go on a calendar. Every computed date is a lead
  until a person checks it against the rule.
- Local rules, standing orders and judge-specific scheduling orders are not
  included. Add those yourself.
- **Low** and **Medium** confidence deadlines depend on facts or recent
  amendments; read the rule before verifying.
- When it is unclear whether the court is closed on a holiday, Cochrane uses
  the earlier date and explains why.
- Google Calendar must be connected with edit permission. If it is not, the
  Deadlines tab links to **Settings → Connectors**.

## Related

- [Projects (matters)](projects.md)
- [Connectors](connectors.md)
- [Pre-trial motions](pre-trial-motions.md)
