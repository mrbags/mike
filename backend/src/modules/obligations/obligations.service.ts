// Facade for the obligations module: a register of what a signed contract
// requires, by whom and by when. Reading a contract with AI lives in
// obligations.reading.ts, the registers in obligations.registers.ts, the date
// arithmetic in obligations.resolve.ts and the calendar file in
// obligations.ics.ts.

export {
    handleObligationsRead,
    markObligationsReadFailed,
    readContract,
} from "./obligations.reading";
export {
    deleteRegister,
    exportObligationsCalendar,
    getMatterObligations,
    updateObligation,
    updateRegister,
} from "./obligations.registers";
