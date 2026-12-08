import type { AuthoredQuestionnaire } from "./questionnaire";
import { evictionNoticeNc, residentialLeaseNc } from "./housingNc";

// Original document text written for Mike. Templates use the language in
// `lib/templateRender.ts` and the Markdown subset in `lib/markdownDocx.ts`.
// They are starting points for a lawyer to review, not legal advice.

// Daz's practice is in North Carolina: documents that depend on state law
// are written for it. Other states get their own variants later.
const NC = "North Carolina";

const billOfSale: AuthoredQuestionnaire = {
  kind: "authored",
  id: "bill-of-sale",
  jurisdiction: NC,
  category: "Personal property",
  title: "Bill of Sale",
  summary: "Records the sale of a vehicle or other personal property from a seller to a buyer.",
  outputName: "Bill of Sale",
  filenameAnswer: "buyerName",
  steps: [
    {
      id: "parties",
      title: "Seller and buyer",
      questions: [
        { id: "sellerName", label: "Seller's full legal name", type: "text", required: true },
        { id: "sellerAddress", label: "Seller's address", type: "text", required: true },
        { id: "buyerName", label: "Buyer's full legal name", type: "text", required: true },
        { id: "buyerAddress", label: "Buyer's address", type: "text", required: true },
      ],
    },
    {
      id: "item",
      title: "What is being sold",
      questions: [
        {
          id: "itemType",
          label: "What kind of property is it?",
          type: "choice",
          required: true,
          options: [
            { value: "vehicle", label: "A motor vehicle" },
            { value: "other", label: "Something else (furniture, equipment, a boat, etc.)" },
          ],
        },
        {
          id: "vehicleYear",
          label: "Vehicle year",
          type: "year",
          required: true,
          showIf: { question: "itemType", equals: ["vehicle"] },
        },
        {
          id: "vehicleMake",
          label: "Make",
          placeholder: "For example Toyota",
          type: "text",
          required: true,
          showIf: { question: "itemType", equals: ["vehicle"] },
        },
        {
          id: "vehicleModel",
          label: "Model",
          placeholder: "For example Camry",
          type: "text",
          required: true,
          showIf: { question: "itemType", equals: ["vehicle"] },
        },
        {
          id: "vehicleVin",
          label: "Vehicle identification number (VIN)",
          help: "17 characters, usually on the dashboard or driver's door frame.",
          type: "text",
          required: true,
          showIf: { question: "itemType", equals: ["vehicle"] },
        },
        {
          id: "odometer",
          label: "Odometer reading (miles)",
          type: "number",
          required: true,
          showIf: { question: "itemType", equals: ["vehicle"] },
        },
        {
          id: "odometerStatus",
          label: "Is the odometer reading accurate?",
          type: "choice",
          required: true,
          showIf: { question: "itemType", equals: ["vehicle"] },
          options: [
            {
              value: "actual",
              label: "Yes, it shows the actual mileage",
              text: "reflects the actual mileage of the vehicle to the best of Seller's knowledge",
            },
            {
              value: "exceeds",
              label: "The mileage is higher than the odometer can show",
              text: "reflects mileage in excess of the odometer's mechanical limits",
            },
            {
              value: "not_actual",
              label: "No, it is not the actual mileage",
              text: "is NOT the actual mileage of the vehicle (warning: odometer discrepancy)",
            },
          ],
        },
        {
          id: "itemDescription",
          label: "Describe the property",
          help: "Include anything that identifies it, such as a serial number, color or size.",
          type: "longText",
          required: true,
          showIf: { question: "itemType", equals: ["other"] },
        },
        {
          id: "includedItems",
          label: "Anything else included in the sale",
          help: "For example keys, accessories or a trailer. Leave blank if nothing.",
          type: "text",
        },
      ],
    },
    {
      id: "terms",
      title: "Price and terms",
      questions: [
        { id: "price", label: "Sale price (USD)", type: "money", required: true },
        {
          id: "paymentMethod",
          label: "How is the buyer paying?",
          type: "choice",
          required: true,
          options: [
            { value: "cash", label: "Cash", text: "cash" },
            { value: "check", label: "Check or cashier's check", text: "check" },
            { value: "transfer", label: "Bank or electronic transfer", text: "bank or electronic transfer" },
            { value: "other", label: "Something else", text: "{{paymentOther}}" },
          ],
        },
        {
          id: "paymentOther",
          label: "Describe the payment",
          type: "text",
          required: true,
          showIf: { question: "paymentMethod", equals: ["other"] },
        },
        { id: "saleDate", label: "Date of sale", type: "date", required: true },
        {
          id: "condition",
          label: "Is the property sold as is?",
          type: "choice",
          required: true,
          options: [
            { value: "as_is", label: "Yes, as is, with no warranties" },
            { value: "warranted", label: "No, the seller gives a limited warranty" },
          ],
        },
        {
          id: "warrantyDays",
          label: "How many days does the seller's warranty last?",
          type: "number",
          required: true,
          showIf: { question: "condition", equals: ["warranted"] },
        },
        {
          id: "knownDefects",
          label: "Known defects the buyer has been told about",
          help: "Leave blank if none.",
          type: "longText",
        },
      ],
    },
  ],
  template: `# BILL OF SALE

This Bill of Sale is made on {{saleDate}} by **{{sellerName}}**, of {{sellerAddress}} ("**Seller**"), in favor of **{{buyerName}}**, of {{buyerAddress}} ("**Buyer**").

## 1. Sale

For the price of **\${{price}}**, paid by Buyer to Seller by {{paymentMethod}}, the receipt and sufficiency of which Seller acknowledges, Seller sells and transfers to Buyer all of Seller's right, title and interest in the following property (the "**Property**"):

{{#if itemType = vehicle}}
- Year: {{vehicleYear}}
- Make: {{vehicleMake}}
- Model: {{vehicleModel}}
- Vehicle identification number: {{vehicleVin}}
- Odometer reading: {{odometer}} miles
{{else}}
{{itemDescription}}
{{/if}}
{{#if includedItems}}

The sale also includes: {{includedItems}}.
{{/if}}

## 2. Title

Seller states that Seller is the lawful owner of the Property, that the Property is free of all liens and encumbrances, and that Seller has the right to sell it. Seller will defend Buyer's title to the Property against the claims of any other person.

{{#if itemType = vehicle}}
## 3. Odometer Disclosure

Seller states that the odometer reading above {{odometerStatus}}. Federal law (and some state laws) requires the seller to state the mileage when ownership of a motor vehicle is transferred. Failing to do so, or making a false statement, may result in fines or imprisonment.

{{/if}}
## {{#if itemType = vehicle}}4{{else}}3{{/if}}. Condition

{{#if condition = as_is}}
Buyer has had the opportunity to inspect the Property. The Property is sold **"AS IS, WHERE IS,"** with all faults. Seller makes no warranty of any kind, express or implied, including any warranty of merchantability or fitness for a particular purpose, except the statements about title in Section 2.
{{else}}
Seller warrants that the Property will be free of material defects for {{warrantyDays}} days after the date of sale. Seller will repair the defect or refund the purchase price, at Seller's option, if Buyer notifies Seller in writing of a material defect within that period. Except for this limited warranty and the statements about title in Section 2, Seller makes no other warranty, express or implied.
{{/if}}
{{#if knownDefects}}

Seller has told Buyer about the following known defects, and Buyer accepts the Property with them: {{knownDefects}}
{{/if}}

## {{#if itemType = vehicle}}5{{else}}4{{/if}}. General

This Bill of Sale is governed by the laws of the State of North Carolina. It is the entire agreement between Seller and Buyer about the sale of the Property and binds and benefits their heirs, successors and assigns.

**SELLER**

Signature: ______________________________
Name: {{sellerName}}
Date: ____________________

**BUYER**

Signature: ______________________________
Name: {{buyerName}}
Date: ____________________

{{#if itemType = vehicle}}
**NOTARY ACKNOWLEDGMENT** *(if required by your state's motor vehicle agency)*

State of ____________________ )
County of ____________________ )

On ____________________, before me personally appeared {{sellerName}}, known to me or proved on the basis of satisfactory evidence to be the person who signed this instrument, and acknowledged signing it.

Notary Public: ______________________________
My commission expires: ____________________
{{/if}}`,
};

const promissoryNote: AuthoredQuestionnaire = {
  kind: "authored",
  id: "promissory-note",
  jurisdiction: NC,
  category: "Finance",
  title: "Promissory Note",
  summary: "A written promise to repay a loan, with interest, in one payment or in installments.",
  outputName: "Promissory Note",
  filenameAnswer: "borrowerName",
  steps: [
    {
      id: "parties",
      title: "Borrower and lender",
      questions: [
        { id: "borrowerName", label: "Borrower's full legal name", type: "text", required: true },
        { id: "borrowerAddress", label: "Borrower's address", type: "text", required: true },
        { id: "lenderName", label: "Lender's full legal name", type: "text", required: true },
        { id: "lenderAddress", label: "Lender's address", type: "text", required: true },
      ],
    },
    {
      id: "loan",
      title: "The loan",
      questions: [
        { id: "principal", label: "Amount borrowed (USD)", type: "money", required: true },
        { id: "noteDate", label: "Date of the note", type: "date", required: true },
        {
          id: "interestRate",
          label: "Yearly interest rate (%)",
          placeholder: "For example 6.5",
          help: "Enter 0 for an interest-free loan. For loans of $25,000 or less, North Carolina generally caps interest at 16% a year (G.S. 24-1.1).",
          type: "decimal",
          required: true,
        },
        {
          id: "repayment",
          label: "How will the loan be repaid?",
          type: "choice",
          required: true,
          options: [
            { value: "lump_sum", label: "All at once, on a set date" },
            { value: "installments", label: "In monthly payments" },
          ],
        },
        {
          id: "installmentAmount",
          label: "Monthly payment (USD)",
          type: "money",
          required: true,
          showIf: { question: "repayment", equals: ["installments"] },
        },
        {
          id: "firstPaymentDate",
          label: "Date of the first monthly payment",
          type: "date",
          required: true,
          showIf: { question: "repayment", equals: ["installments"] },
        },
        {
          id: "maturityDate",
          label: "Date everything must be repaid by",
          help: "Any balance still owed is due on this date.",
          type: "date",
          required: true,
        },
      ],
    },
    {
      id: "terms",
      title: "Late payments and default",
      questions: [
        {
          id: "lateFee",
          label: "Charge a late fee on overdue payments?",
          help: "North Carolina allows up to 4% of the overdue payment, once it is 15 days late (G.S. 24-10.1).",
          type: "choice",
          required: true,
          options: [
            { value: "yes", label: "Yes, 4% of the overdue payment" },
            { value: "no", label: "No late fee" },
          ],
        },
        {
          id: "graceDays",
          label: "Days a payment can be late before it is a default",
          help: "Fifteen days is common. It should be at least as long as the late-charge period.",
          type: "number",
          required: true,
        },
      ],
    },
  ],
  template: `# PROMISSORY NOTE

**Principal amount:** \${{principal}}
**Date:** {{noteDate}}

For value received, **{{borrowerName}}**, of {{borrowerAddress}} ("**Borrower**"), promises to pay to the order of **{{lenderName}}**, of {{lenderAddress}} ("**Lender**"), the principal sum of **\${{principal}}**, together with interest as set out below.

## 1. Interest

{{#if interestRate = 0}}
This loan does not bear interest, except as provided in Section 5 after a default.
{{else}}
Interest accrues on the unpaid principal from the date of this Note at the rate of {{interestRate}} percent per year, calculated on the basis of a 365-day year for the actual number of days elapsed. If this rate exceeds the highest rate allowed by law, the rate is reduced to that highest lawful rate.
{{/if}}

## 2. Repayment

{{#if repayment = installments}}
Borrower will pay this Note in monthly installments of **\${{installmentAmount}}**, beginning on {{firstPaymentDate}} and continuing on the same day of each month after that. Each payment is applied first to any late fees, then to accrued interest, and then to principal. All unpaid principal and interest is due on {{maturityDate}} (the "**Maturity Date**").
{{else}}
Borrower will pay all unpaid principal and accrued interest in one payment on {{maturityDate}} (the "**Maturity Date**").
{{/if}}

Payments will be made to Lender at the address above, or as Lender directs in writing, in lawful money of the United States.

## 3. Prepayment

Borrower may prepay all or part of this Note at any time without penalty. A prepayment is applied first to accrued interest and then to principal{{#if repayment = installments}}, and does not change the amount or due dates of later installments unless Lender agrees in writing{{/if}}.

{{#if lateFee = yes}}
## 4. Late Charge

If any payment is 15 days or more past due, Borrower will pay a late charge of four percent (4%) of the past-due payment, as allowed by G.S. 24-10.1. A late charge may be collected only once for each late payment.

{{/if}}
## {{#if lateFee = yes}}5{{else}}4{{/if}}. Default

Borrower is in default if (a) any payment is not made within {{graceDays}} days after it is due, or (b) Borrower becomes insolvent, makes an assignment for the benefit of creditors, or is the subject of a bankruptcy proceeding. On default, Lender may give Borrower written notice declaring the entire unpaid principal and accrued interest immediately due. After default, interest accrues on the unpaid balance at the rate stated in Section 1{{#if interestRate = 0}} (or, for this interest-free loan, at the legal rate of interest under G.S. 24-1){{/if}}, to the extent allowed by law. Borrower will pay Lender's reasonable costs of collection, including reasonable attorneys' fees, to the extent allowed by law.

## {{#if lateFee = yes}}6{{else}}5{{/if}}. General

Borrower waives presentment, demand, protest and notice of dishonor. Lender's delay or failure to exercise any right is not a waiver of that right. If any provision of this Note is unenforceable, the rest of it remains in effect. This Note is governed by the laws of the State of North Carolina. It may be changed only in a writing signed by Borrower and Lender.

**BORROWER**

Signature: ______________________________
Name: {{borrowerName}}
Date: ____________________

**LENDER**

Signature: ______________________________
Name: {{lenderName}}
Date: ____________________`,
};

export const AUTHORED_QUESTIONNAIRES: readonly AuthoredQuestionnaire[] = [
  billOfSale,
  promissoryNote,
  residentialLeaseNc,
  evictionNoticeNc,
];
