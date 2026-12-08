import type { AuthoredQuestionnaire } from "./questionnaire";

// North Carolina residential landlord-tenant documents (G.S. Chapter 42).
// Original text written for Mike; a lawyer should review it before use.

export const residentialLeaseNc: AuthoredQuestionnaire = {
  kind: "authored",
  id: "residential-lease-nc",
  jurisdiction: "North Carolina",
  category: "Real estate",
  title: "Residential Lease (North Carolina)",
  summary: "Rent a house or apartment in North Carolina for a fixed term or month to month.",
  outputName: "Residential Lease",
  filenameAnswer: "propertyAddress",
  steps: [
    {
      id: "parties",
      title: "Landlord and tenants",
      questions: [
        { id: "landlordName", label: "Landlord's full legal name", type: "text", required: true },
        {
          id: "landlordAddress",
          label: "Landlord's address for notices and rent",
          type: "text",
          required: true,
        },
        {
          id: "tenantNames",
          label: "Every adult tenant's full name",
          help: "Separate names with commas. Everyone listed is responsible for the whole rent.",
          type: "text",
          required: true,
        },
        {
          id: "otherOccupants",
          label: "Other people who will live there",
          help: "For example children. Leave blank if none.",
          type: "text",
        },
      ],
    },
    {
      id: "property",
      title: "The property",
      questions: [
        {
          id: "propertyAddress",
          label: "Property address, including unit number",
          type: "text",
          required: true,
        },
        { id: "propertyCounty", label: "County", type: "text", required: true },
        {
          id: "furnishings",
          label: "Appliances and furniture included",
          help: "For example refrigerator, stove, washer and dryer. Leave blank if none.",
          type: "text",
        },
        {
          id: "builtBefore1978",
          label: "Was the home built before 1978?",
          help: "Federal law requires a lead-based paint disclosure and pamphlet for older homes.",
          type: "choice",
          required: true,
          options: [
            { value: "yes", label: "Yes, or not sure" },
            { value: "no", label: "No, built in 1978 or later" },
          ],
        },
      ],
    },
    {
      id: "term",
      title: "Lease term",
      questions: [
        {
          id: "termType",
          label: "How long is the lease?",
          type: "choice",
          required: true,
          options: [
            { value: "fixed", label: "A fixed term, such as one year" },
            { value: "monthly", label: "Month to month" },
          ],
        },
        { id: "startDate", label: "Start date", type: "date", required: true },
        {
          id: "endDate",
          label: "End date",
          type: "date",
          required: true,
          showIf: { question: "termType", equals: ["fixed"] },
        },
      ],
    },
    {
      id: "money",
      title: "Rent and deposit",
      questions: [
        { id: "rent", label: "Monthly rent (USD)", type: "money", required: true },
        {
          id: "dueDay",
          label: "Day of the month rent is due",
          help: "For example 1 for the first of the month.",
          type: "number",
          required: true,
        },
        {
          id: "paymentInstructions",
          label: "How tenants should pay",
          help: "For example: by check mailed to the landlord's address, or through an online portal.",
          type: "text",
          required: true,
        },
        {
          id: "lateFee",
          label: "Charge a late fee?",
          help: "North Carolina allows up to the greater of $15 or 5% of the rent, once rent is 5 days late (G.S. 42-46).",
          type: "choice",
          required: true,
          options: [
            { value: "yes", label: "Yes, the maximum the law allows" },
            { value: "no", label: "No late fee" },
          ],
        },
        {
          id: "deposit",
          label: "Security deposit (USD)",
          help: "Leave blank for no deposit. The cap is 1½ months' rent for month to month and 2 months' rent for longer terms (G.S. 42-51).",
          type: "money",
        },
        {
          id: "depositBank",
          label: "Name of the bank holding the deposit",
          help: "Deposits must be kept in a trust account at a federally insured bank, and tenants told which one (G.S. 42-50).",
          type: "text",
          required: true,
          showIf: { question: "deposit", answered: true },
        },
        {
          id: "depositBankAddress",
          label: "That bank's address",
          type: "text",
          required: true,
          showIf: { question: "deposit", answered: true },
        },
      ],
    },
    {
      id: "rules",
      title: "Utilities and house rules",
      questions: [
        {
          id: "tenantUtilities",
          label: "Utilities the tenants pay",
          help: "For example electricity, gas, internet. Write \"none\" if the landlord pays all.",
          type: "text",
          required: true,
        },
        {
          id: "landlordUtilities",
          label: "Utilities the landlord pays",
          help: "Write \"none\" if the tenants pay all.",
          type: "text",
          required: true,
        },
        {
          id: "pets",
          label: "Are pets allowed?",
          type: "choice",
          required: true,
          options: [
            { value: "no", label: "No pets (service and support animals are still allowed)" },
            { value: "yes", label: "Yes, as described" },
          ],
        },
        {
          id: "petDetails",
          label: "Which pets, and any pet fee",
          help: "For example: one cat; nonrefundable pet fee of $200.",
          type: "text",
          required: true,
          showIf: { question: "pets", equals: ["yes"] },
        },
        {
          id: "smoking",
          label: "Is smoking allowed inside?",
          type: "choice",
          required: true,
          options: [
            { value: "no", label: "No" },
            { value: "yes", label: "Yes" },
          ],
        },
      ],
    },
  ],
  template: `# RESIDENTIAL LEASE AGREEMENT
State of North Carolina, County of {{propertyCounty}}

This Residential Lease Agreement (this "**Lease**") is between **{{landlordName}}** ("**Landlord**") and **{{tenantNames}}** (together, "**Tenant**"). Each person named as Tenant is jointly and severally responsible for every obligation of Tenant under this Lease.

## 1. Premises

Landlord leases to Tenant the residence at **{{propertyAddress}}**, {{propertyCounty}} County, North Carolina (the "**Premises**"){{#if furnishings}}, together with the following items: {{furnishings}}{{/if}}. Only Tenant{{#if otherOccupants}} and the following occupants: {{otherOccupants}}{{/if}} may live at the Premises without Landlord's written consent.

## 2. Term

{{#if termType = fixed}}
The Lease begins on {{startDate}} and ends on {{endDate}}. If Tenant stays after the end date with Landlord's consent and no new lease is signed, the tenancy continues from month to month on the same terms, and either party may end it under Section 3.
{{else}}
The Lease begins on {{startDate}} and continues from month to month until ended under Section 3.
{{/if}}

## 3. Ending a Month-to-Month Tenancy

A month-to-month tenancy may be ended by either party by written notice given at least seven (7) days before the end of a monthly rental period, as provided in G.S. 42-14. The tenancy then ends on the last day of that period.

## 4. Rent

Tenant will pay rent of **\${{rent}}** per month, in advance, on or before day {{dueDay}} of each month, {{paymentInstructions}}. Rent for any partial month is prorated by day.

{{#if lateFee = yes}}
## 5. Late Fee

If any rent payment is five (5) or more calendar days late, Tenant will pay a late fee equal to the greater of $15.00 or five percent (5%) of the monthly rent, as allowed by G.S. 42-46. A late fee may be charged only once for each late payment and will not be deducted from a later rent payment so as to cause that payment to be late.

{{/if}}
## {{#if lateFee = yes}}6{{else}}5{{/if}}. Security Deposit

{{#if deposit}}
Tenant has paid a security deposit of **\${{deposit}}**. Landlord will hold it in a trust account at {{depositBank}}, {{depositBankAddress}}, a federally insured depository institution, as required by G.S. 42-50. Landlord may apply the deposit only as allowed by the Tenant Security Deposit Act (G.S. 42-50 to 42-56), including for unpaid rent, damage beyond normal wear and tear, and other amounts the Act permits. Within thirty (30) days after the tenancy ends and Tenant returns possession, Landlord will return the deposit, with a written itemized statement of any deductions, to Tenant's forwarding address, or will provide an interim accounting and a final accounting within sixty (60) days, as G.S. 42-52 allows. Tenant should give Landlord a forwarding address in writing.
{{else}}
Tenant has not paid a security deposit.
{{/if}}

## {{#if lateFee = yes}}7{{else}}6{{/if}}. Utilities

Tenant pays for: {{tenantUtilities}}. Landlord pays for: {{landlordUtilities}}.

## {{#if lateFee = yes}}8{{else}}7{{/if}}. Landlord's Duties

Landlord will keep the Premises fit and habitable and meet the other duties G.S. 42-42 places on landlords, including complying with building and housing codes, keeping common areas safe, keeping electrical, plumbing, heating and other supplied facilities and appliances in good working order, and providing working smoke alarms and, where required, carbon monoxide alarms. Tenant should report needed repairs to Landlord in writing, except in an emergency.

## {{#if lateFee = yes}}9{{else}}8{{/if}}. Tenant's Duties

Tenant will meet the duties G.S. 42-43 places on tenants, including keeping the Premises clean and safe, disposing of trash properly, keeping plumbing fixtures clean, not damaging the Premises, testing smoke and carbon monoxide alarms and replacing their batteries, and paying for damage caused by Tenant, household members or guests, other than normal wear and tear. Tenant will use the Premises only as a private residence and will obey all laws.

## {{#if lateFee = yes}}10{{else}}9{{/if}}. Pets and Smoking

{{#if pets = yes}}
Tenant may keep the following pets on the terms stated: {{petDetails}}. Tenant is responsible for any damage they cause.
{{else}}
No pets may be kept at the Premises without Landlord's written consent. This does not limit any right to a service or assistance animal under fair housing laws.
{{/if}}
{{#if smoking = no}}
Smoking of any kind is not allowed inside the Premises.
{{else}}
Smoking is allowed, and Tenant is responsible for any resulting damage beyond normal wear and tear.
{{/if}}

## {{#if lateFee = yes}}11{{else}}10{{/if}}. Access

Landlord may enter the Premises at reasonable times, after giving Tenant reasonable notice (at least 24 hours when practical), to inspect, make repairs, or show the Premises. Landlord may enter at any time without notice in an emergency.

## {{#if lateFee = yes}}12{{else}}11{{/if}}. Assignment and Subletting

Tenant may not assign this Lease or sublet any part of the Premises without Landlord's written consent.

## {{#if lateFee = yes}}13{{else}}12{{/if}}. Early Termination Rights

Tenant may have the right to end this Lease early under North Carolina law, including G.S. 42-45 (certain military service members and their dependents) and G.S. 42-45.1 (victims of domestic violence, sexual assault or stalking), and under the federal Servicemembers Civil Relief Act. Those rights cannot be waived.

## {{#if lateFee = yes}}14{{else}}13{{/if}}. Default and Eviction

If Tenant fails to pay rent when due and does not pay within ten (10) days after Landlord demands it, or materially breaches this Lease, Landlord may end Tenant's right to possession and seek possession through a summary ejectment action in court. Landlord will not use self-help to remove Tenant, such as changing the locks or removing Tenant's belongings, as G.S. 42-25.6 forbids. Any fees for a court action are limited to those G.S. 42-46 permits.

{{#if builtBefore1978 = yes}}
## {{#if lateFee = yes}}15{{else}}14{{/if}}. Lead-Based Paint

The Premises were or may have been built before 1978. Landlord will give Tenant the federally required *Disclosure of Information on Lead-Based Paint and/or Lead-Based Paint Hazards* and the EPA pamphlet *Protect Your Family From Lead in Your Home* before Tenant signs, and both parties will sign the disclosure, which is attached to this Lease.

{{/if}}
## General

Notices must be in writing and delivered by hand, by mail to the address of the party receiving it (for Tenant, the Premises), or by any other method the parties agree to in writing. This Lease is governed by the laws of the State of North Carolina. It is the entire agreement of the parties, may be changed only in a writing signed by both, and is not affected if any one provision is held unenforceable. Any provision that conflicts with Chapter 42 of the North Carolina General Statutes is replaced by the statute's requirement.

**LANDLORD**

Signature: ______________________________
Name: {{landlordName}}
Date: ____________________

**TENANT**

Signature: ______________________________
Name: ______________________________
Date: ____________________

Signature: ______________________________
Name: ______________________________
Date: ____________________`,
};

export const evictionNoticeNc: AuthoredQuestionnaire = {
  kind: "authored",
  id: "eviction-notice-nc",
  jurisdiction: "North Carolina",
  category: "Real estate",
  title: "Eviction Notice (North Carolina)",
  summary:
    "Demand overdue rent, end a periodic tenancy, or give notice of a lease violation before going to court.",
  outputName: "Eviction Notice",
  filenameAnswer: "tenantNames",
  steps: [
    {
      id: "parties",
      title: "Landlord, tenant and property",
      questions: [
        { id: "landlordName", label: "Landlord's full legal name", type: "text", required: true },
        { id: "landlordAddress", label: "Landlord's address", type: "text", required: true },
        { id: "landlordPhone", label: "Landlord's phone number", type: "text", required: true },
        {
          id: "tenantNames",
          label: "Every tenant's full name",
          help: "Separate names with commas.",
          type: "text",
          required: true,
        },
        { id: "propertyAddress", label: "Rental property address", type: "text", required: true },
        { id: "noticeDate", label: "Date you will deliver the notice", type: "date", required: true },
      ],
    },
    {
      id: "reason",
      title: "Reason for the notice",
      questions: [
        {
          id: "reason",
          label: "Why are you giving this notice?",
          type: "choice",
          required: true,
          options: [
            { value: "rent", label: "Rent is overdue (10-day demand for rent)" },
            { value: "end_tenancy", label: "I want to end a periodic tenancy (no fault)" },
            { value: "breach", label: "The tenant broke a term of the lease" },
          ],
        },
        {
          id: "amountDue",
          label: "Total rent now overdue (USD)",
          type: "money",
          required: true,
          showIf: { question: "reason", equals: ["rent"] },
        },
        {
          id: "periodsDue",
          label: "Which rent periods are unpaid?",
          help: "For example: November and December 2026.",
          type: "text",
          required: true,
          showIf: { question: "reason", equals: ["rent"] },
        },
        {
          id: "tenancyType",
          label: "What kind of tenancy is it?",
          type: "choice",
          required: true,
          showIf: { question: "reason", equals: ["end_tenancy"] },
          options: [
            {
              value: "month",
              label: "Month to month (at least 7 days' notice)",
              text: "month-to-month tenancy, with at least seven (7) days' notice before the end of the current rental period",
            },
            {
              value: "week",
              label: "Week to week (at least 2 days' notice)",
              text: "week-to-week tenancy, with at least two (2) days' notice before the end of the current rental period",
            },
            {
              value: "year",
              label: "Year to year (at least 1 month's notice)",
              text: "year-to-year tenancy, with at least one (1) month's notice before the end of the current year of the tenancy",
            },
          ],
        },
        {
          id: "moveOutDate",
          label: "Date the tenancy ends",
          help: "It must be the last day of a rental period, and the notice must reach the tenant before the required notice period starts (G.S. 42-14).",
          type: "date",
          required: true,
          showIf: { question: "reason", equals: ["end_tenancy"] },
        },
        {
          id: "breachDescription",
          label: "What lease term was broken, and how?",
          help: "Be specific: the lease section, what happened, and when.",
          type: "longText",
          required: true,
          showIf: { question: "reason", equals: ["breach"] },
        },
        {
          id: "cureAllowed",
          label: "Can the tenant fix the problem to stay?",
          type: "choice",
          required: true,
          showIf: { question: "reason", equals: ["breach"] },
          options: [
            { value: "yes", label: "Yes, if fixed by a deadline" },
            { value: "no", label: "No, the lease is being ended" },
          ],
        },
        {
          id: "cureDeadline",
          label: "Deadline to fix it",
          type: "date",
          required: true,
          showIf: { question: "cureAllowed", equals: ["yes"] },
        },
        {
          id: "breachMoveOutDate",
          label: "Date the tenant must move out",
          help: "Use the notice period your lease requires. A lease must allow ending the term for breach.",
          type: "date",
          required: true,
          showIf: { question: "cureAllowed", equals: ["no"] },
        },
      ],
    },
    {
      id: "delivery",
      title: "Delivery",
      questions: [
        {
          id: "deliveryMethod",
          label: "How will you deliver the notice?",
          type: "choice",
          required: true,
          options: [
            { value: "hand", label: "Hand it to the tenant", text: "by hand delivery to the Tenant" },
            {
              value: "posted",
              label: "Post it at the home and mail a copy",
              text: "by posting a copy at the Premises and mailing a copy by first-class mail",
            },
            { value: "mail", label: "Mail it", text: "by first-class mail" },
          ],
        },
      ],
    },
  ],
  template: `# {{#if reason = rent}}DEMAND FOR PAYMENT OF RENT{{/if}}{{#if reason = end_tenancy}}NOTICE TO QUIT{{/if}}{{#if reason = breach}}NOTICE OF LEASE VIOLATION{{/if}}

**Date:** {{noticeDate}}

**To:** {{tenantNames}} ("**Tenant**")
**Premises:** {{propertyAddress}}

**From:** {{landlordName}} ("**Landlord**")
{{landlordAddress}}
{{landlordPhone}}

{{#if reason = rent}}
Landlord demands that Tenant pay all past-due rent for the Premises, in the amount of **\${{amountDue}}**, for the following period(s): {{periodsDue}}.

Under G.S. 42-3, if Tenant does not pay the full amount within **ten (10) days** after this demand, Tenant's lease will be forfeited, and Landlord may file a summary ejectment action in court to recover possession of the Premises and the rent owed, without further notice. Payment should be made to Landlord at the address above.
{{/if}}
{{#if reason = end_tenancy}}
Landlord gives Tenant notice that Tenant's {{tenancyType}} of the Premises will end on **{{moveOutDate}}**, as provided in G.S. 42-14. Tenant must vacate the Premises and return all keys to Landlord by that date. Rent is due through that date.

If Tenant does not vacate by that date, Landlord may file a summary ejectment action in court to recover possession of the Premises.
{{/if}}
{{#if reason = breach}}
Landlord gives Tenant notice that Tenant has violated the lease for the Premises as follows:

{{breachDescription}}

{{#if cureAllowed = yes}}
Tenant must correct this violation no later than **{{cureDeadline}}**. If it is not corrected by then, Landlord may end the lease as the lease allows and file a summary ejectment action in court to recover possession of the Premises.
{{else}}
Because of this violation, and as the lease allows, Landlord is ending Tenant's lease. Tenant must vacate the Premises and return all keys to Landlord by **{{breachMoveOutDate}}**. If Tenant does not vacate by that date, Landlord may file a summary ejectment action in court to recover possession of the Premises.
{{/if}}
{{/if}}

This notice does not by itself remove Tenant from the Premises. Only a court can order an eviction in North Carolina, and Landlord will not change the locks, shut off utilities or remove Tenant's belongings to force Tenant out (G.S. 42-25.6). Tenant may have defenses and may wish to contact a lawyer or Legal Aid of North Carolina.

Landlord: ______________________________
{{landlordName}}

## Certificate of Delivery

I delivered this notice to Tenant on ____________________, {{deliveryMethod}}.

Signature: ______________________________`,
};
