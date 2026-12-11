// Facade for the intake module: client intake with conflict checks.
//
//   intake.submissions.ts  the intake lifecycle (people, conflicts, story,
//                          accept or decline)
//   intake.summary.ts      the AI summary and client acknowledgment
//   intake.parties.ts      a matter's parties, which conflict checks read
//   intake.conflicts.ts    the workspace-wide conflict search
//   intake.guards.ts       emergency screening, sensitive-data removal and
//                          the no-legal-advice guard (pure)
//   intake.matching.ts     fuzzy name matching (pure)

export {
    acceptIntake,
    clearConflict,
    createIntake,
    declineIntake,
    getIntake,
    listIntakes,
    rerunConflictCheck,
    screenIntakeText,
    submitStory,
    updateIntakeParties,
} from "./intake.submissions";
export { summarizeIntake } from "./intake.summary";
export {
    addMatterParty,
    listMatterParties,
    removeMatterParty,
} from "./intake.parties";
