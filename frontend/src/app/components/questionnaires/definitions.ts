import type { PresetQuestionnaire, Question, Questionnaire } from "./questionnaire";
import { AUTHORED_QUESTIONNAIRES } from "./authored";

// Each `find` is placeholder text exactly as it reads in the bundled General
// Legal DOCX (curly apostrophes included). questionnaires.test.ts fills every
// template and checks that no highlighted placeholder is left behind.

const ENTITY_TYPES: Question["options"] = [
  { value: "corporation", label: "Corporation" },
  { value: "llc", label: "Limited liability company", text: "limited liability company" },
  { value: "partnership", label: "Partnership", text: "partnership" },
  { value: "sole", label: "Sole proprietorship", text: "sole proprietorship" },
];

const mutualNda: PresetQuestionnaire = {
  kind: "preset",
  category: "Business",
  id: "mutual-nda",
  presetId: "General Legal/Mutual Non-Disclosure Agreement (NDA).docx",
  title: "Mutual Non-Disclosure Agreement",
  summary:
    "Both sides agree to keep each other's information confidential while exploring a business relationship.",
  outputName: "Mutual NDA",
  filenameAnswer: "otherName",
  steps: [
    {
      id: "company",
      title: "Your company",
      description:
        "This template assumes your company is a Delaware corporation. Tell your lawyer if it isn't.",
      questions: [
        {
          id: "companyName",
          label: "Your company's legal name",
          help: "As registered, for example Acme, Inc.",
          type: "text",
          required: true,
        },
        {
          id: "companyAddress",
          label: "Your company's business address",
          type: "text",
          required: true,
        },
      ],
    },
    {
      id: "other",
      title: "The other party",
      description: "The person or business you will share information with.",
      questions: [
        { id: "otherName", label: "Their legal name", type: "text", required: true },
        {
          id: "otherState",
          label: "State where they are organized",
          help: "For example Delaware or California.",
          type: "text",
          required: true,
        },
        {
          id: "otherEntityType",
          label: "What kind of entity they are",
          type: "choice",
          required: true,
          options: ENTITY_TYPES,
        },
        { id: "otherAddress", label: "Their business address", type: "text", required: true },
      ],
    },
  ],
  fields: [
    { find: "[Company]", value: "{{companyName}}" },
    { find: "[Company address]", value: "{{companyAddress}}" },
    { find: "[Other Signatory]", value: "{{otherName}}" },
    { find: "[State]", value: "{{otherState}}" },
    { find: "[entity type]", value: "{{otherEntityType}}" },
    { find: "[Other Signatory address]", value: "{{otherAddress}}" },
  ],
};

const oneWayNda: PresetQuestionnaire = {
  kind: "preset",
  category: "Business",
  id: "one-way-nda",
  presetId: "General Legal/One-Way Non-Disclosure Agreement (NDA).docx",
  title: "One-Way Non-Disclosure Agreement",
  summary:
    "The other party agrees to keep your company's information confidential. Only your information is protected.",
  outputName: "One-Way NDA",
  filenameAnswer: "recipientName",
  steps: [
    {
      id: "company",
      title: "Your company",
      description: "Your company is the one sharing confidential information.",
      questions: [
        {
          id: "companyName",
          label: "Your company's legal name",
          help: "As registered, for example Acme, Inc.",
          type: "text",
          required: true,
        },
        {
          id: "companyState",
          label: "State where your company is organized",
          type: "text",
          required: true,
        },
        {
          id: "companyEntityType",
          label: "What kind of entity your company is",
          type: "choice",
          required: true,
          options: ENTITY_TYPES,
        },
        {
          id: "companyAddress",
          label: "Your company's business address",
          type: "text",
          required: true,
        },
      ],
    },
    {
      id: "recipient",
      title: "The recipient",
      description: "The person or business that will receive your information.",
      questions: [
        { id: "recipientName", label: "Their legal name", type: "text", required: true },
        {
          id: "recipientState",
          label: "State where they are organized",
          type: "text",
          required: true,
        },
        {
          id: "recipientEntityType",
          label: "What kind of entity they are",
          type: "choice",
          required: true,
          options: ENTITY_TYPES,
        },
        {
          id: "recipientAddress",
          label: "Their business address",
          type: "text",
          required: true,
        },
      ],
    },
  ],
  fields: [
    { find: "[Company]", value: "{{companyName}}" },
    { find: "[State]", after: " [entity type] with a place", value: "{{companyState}}" },
    { find: "[entity type]", after: " with a place", value: "{{companyEntityType}}" },
    { find: "[Company address]", value: "{{companyAddress}}" },
    { find: "[Recipient]", value: "{{recipientName}}" },
    { find: "[State]", after: " [entity type] having a place", value: "{{recipientState}}" },
    { find: "[entity type]", after: " having a place", value: "{{recipientEntityType}}" },
    { find: "[Recipient address]", value: "{{recipientAddress}}" },
  ],
};

const offerLetter: PresetQuestionnaire = {
  kind: "preset",
  category: "Employment",
  id: "employee-offer-letter-ca",
  presetId:
    "General Legal/Employee Offer Letter (California Exempt Employees Only).docx",
  title: "Employee Offer Letter (California exempt)",
  summary:
    "An offer letter for a salaried, exempt employee who will work in California.",
  outputName: "Offer Letter",
  filenameAnswer: "employeeName",
  steps: [
    {
      id: "company",
      title: "Your company",
      questions: [
        { id: "companyName", label: "Your company's legal name", type: "text", required: true },
        {
          id: "signerName",
          label: "Who will sign the letter",
          help: "The full name of the person signing for the company.",
          type: "text",
          required: true,
        },
        { id: "signerTitle", label: "Their job title", type: "text", required: true },
        { id: "letterDate", label: "Date of the letter", type: "date", required: true },
      ],
    },
    {
      id: "candidate",
      title: "The new employee",
      questions: [
        { id: "employeeName", label: "Full name", type: "text", required: true },
        {
          id: "firstName",
          label: "First name, as you'd greet them",
          type: "text",
          required: true,
        },
        { id: "addressLine1", label: "Street address", type: "text", required: true },
        {
          id: "addressLine2",
          label: "City, state and ZIP code",
          type: "text",
          required: true,
        },
        { id: "employeeEmail", label: "Email address", type: "email", required: true },
      ],
    },
    {
      id: "role",
      title: "The role",
      questions: [
        { id: "position", label: "Job title", type: "text", required: true },
        {
          id: "duties",
          label: "Main responsibilities",
          help: "A short phrase that completes \"Your primary responsibilities will include…\"",
          type: "longText",
          required: true,
        },
        { id: "manager", label: "Who they will report to", type: "text", required: true },
        {
          id: "workLocation",
          label: "Where they will usually work",
          type: "choice",
          required: true,
          options: [
            {
              value: "office",
              label: "At the company's office",
              text: "the Company’s office at {{officeAddress}}",
            },
            { value: "remote", label: "From home (remote)", text: "your home office (remote)" },
          ],
        },
        {
          id: "officeAddress",
          label: "Office address",
          type: "text",
          required: true,
          showIf: { question: "workLocation", equals: ["office"] },
        },
        {
          id: "workCity",
          label: "City in California",
          help: "This letter is only for employees working in California.",
          type: "text",
          required: true,
        },
      ],
    },
    {
      id: "pay",
      title: "Pay and timing",
      questions: [
        {
          id: "salary",
          label: "Annual base salary (USD)",
          help: "Exempt employees in California must meet the state's minimum salary.",
          type: "money",
          required: true,
        },
        {
          id: "payFrequency",
          label: "How often they are paid",
          type: "choice",
          required: true,
          options: [
            { value: "monthly", label: "Once a month", text: "monthly" },
            { value: "semimonthly", label: "Twice a month", text: "semimonthly" },
            { value: "biweekly", label: "Every two weeks", text: "biweekly" },
          ],
        },
        {
          id: "acceptBy",
          label: "Date the offer must be accepted by",
          type: "date",
          required: true,
        },
        { id: "startDate", label: "Expected start date", type: "date", required: true },
      ],
    },
  ],
  fields: [
    { find: "[Company Name]", value: "{{companyName}}" },
    { find: "[Date]", value: "{{letterDate}}" },
    { find: "[Employee Name]", value: "{{employeeName}}" },
    { find: "[Address]", occurrence: 1, value: "{{addressLine1}}" },
    { find: "[Address]", occurrence: 2, value: "{{addressLine2}}" },
    { find: "[First Name]", value: "{{firstName}}" },
    { find: "[position]", value: "{{position}}" },
    { find: "[duties]", value: "{{duties}}" },
    { find: "[manager]", value: "{{manager}}" },
    {
      find: "[the Company’s office at [location]/your home office (remote)]",
      value: "{{workLocation}}",
    },
    { find: "[city, California]", value: "{{workCity}}, California" },
    { find: "[annual salary]", value: "{{salary}}" },
    { find: "[once per month / semimonthly / every two weeks]", value: "{{payFrequency}}" },
    { find: "_________________", before: "no later than ", value: "{{acceptBy}}" },
    { find: "_________________", before: "start date will be ", value: "{{startDate}}" },
    { find: "[Name], [Title]", value: "{{signerName}}, {{signerTitle}}" },
    { find: "[Email Address]", value: "{{employeeEmail}}" },
  ],
};

const advisorAgreement: PresetQuestionnaire = {
  kind: "preset",
  category: "Business",
  id: "advisor-agreement",
  presetId: "General Legal/Advisor Agreement.docx",
  title: "Advisor Agreement",
  summary:
    "Engage an advisor in exchange for a stock option grant, with IP assignment and confidentiality.",
  outputName: "Advisor Agreement",
  filenameAnswer: "companyName",
  steps: [
    {
      id: "company",
      title: "Your company",
      questions: [
        { id: "companyName", label: "Your company's legal name", type: "text", required: true },
        { id: "addressLine1", label: "Street address", type: "text", required: true },
        {
          id: "addressLine2",
          label: "City, state and ZIP code",
          type: "text",
          required: true,
        },
        { id: "effectiveDate", label: "Date the agreement starts", type: "date", required: true },
      ],
    },
    {
      id: "services",
      title: "The advisor's services",
      questions: [
        {
          id: "services",
          label: "What the advisor will do",
          help: "Completes \"including by…\", for example: advising on go-to-market strategy",
          type: "longText",
          required: true,
        },
        {
          id: "serviceDates",
          label: "When they will do it",
          help: "Completes \"on…\", for example: dates mutually agreed, about two hours a month",
          type: "text",
          required: true,
        },
        {
          id: "restrictedField",
          label: "Your company's field",
          help: "While the agreement is in effect, the advisor can't help competitors in this field.",
          type: "text",
          required: true,
        },
      ],
    },
    {
      id: "equity",
      title: "Equity",
      description: "The stock option grant still needs approval from your board.",
      questions: [
        { id: "optionShares", label: "Number of option shares", type: "number", required: true },
        {
          id: "vestingYears",
          label: "Vesting period in years",
          help: "Two years is common for advisors.",
          type: "number",
          required: true,
        },
        {
          id: "vestingMonths",
          label: "Number of monthly vesting installments",
          help: "Usually 12 for each year of vesting, for example 24 for two years.",
          type: "number",
          required: true,
        },
      ],
    },
  ],
  fields: [
    { find: "[Company Name]", value: "{{companyName}}" },
    { find: "________________", before: "as of ", value: "{{effectiveDate}}" },
    { find: "[(describe services)]", value: "{{services}}" },
    { find: "[(provide dates of services)]", value: "{{serviceDates}}" },
    { find: "___________", before: "the field of ", value: "{{restrictedField}}" },
    { find: "[__]", value: "{{optionShares}}" },
    { find: "_____", before: "include a ", value: "{{vestingYears}}" },
    { find: "_____", before: "series of ", value: "{{vestingMonths}}" },
    { find: "[Address]", occurrence: 1, value: "{{addressLine1}}" },
    { find: "[Address]", occurrence: 2, value: "{{addressLine2}}" },
  ],
};

export const QUESTIONNAIRES: readonly Questionnaire[] = [
  mutualNda,
  oneWayNda,
  offerLetter,
  advisorAgreement,
  ...AUTHORED_QUESTIONNAIRES,
];

export function questionnaireById(id: string): Questionnaire | undefined {
  return QUESTIONNAIRES.find((questionnaire) => questionnaire.id === id);
}

export function questionnaireForPreset(presetId: string): PresetQuestionnaire | undefined {
  return QUESTIONNAIRES.find(
    (questionnaire): questionnaire is PresetQuestionnaire =>
      questionnaire.kind === "preset" && questionnaire.presetId === presetId,
  );
}
