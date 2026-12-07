// Facade for the deadlines module: court-rule deadline calendaring for a
// matter. Triggering events and their computed deadlines live in
// deadlines.matters.ts; Google Calendar sync in deadlines.calendar.ts; the
// rule engine itself in lib/deadlines.

export {
    createTrigger,
    deleteTrigger,
    getMatterDeadlines,
    listRuleSets,
    previewDeadlines,
    updateDeadline,
    updateTrigger,
} from "./deadlines.matters";
export { syncDeadlines, unsyncDeadline } from "./deadlines.calendar";
