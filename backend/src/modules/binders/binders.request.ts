// Validates what the binder form sends. Everything a user can fix in the form
// is refused here, with a sentence that says what to change.
import type { ExhibitBinderExhibit, ExhibitBinderStampPosition } from "@mike/contracts";
import { parsePageSelection } from "../../lib/exhibitBinder";
import { failure, ok, type ServiceFailure, type ServiceResult } from "../../lib/serviceResult";
import { isUuid } from "../../lib/uuid";

export const MAX_EXHIBITS = 200;
const MAX_START_PAGE = 99_999;

const STAMP_POSITIONS: readonly ExhibitBinderStampPosition[] = [
    "bottom-right",
    "bottom-center",
    "top-right",
];

export type ParsedExhibit = Required<ExhibitBinderExhibit>;

export type ParsedBinderRequest = {
    title: string;
    court: string | null;
    caseCaption: string | null;
    caseNumber: string | null;
    stampPrefix: string | null;
    stampPosition: ExhibitBinderStampPosition;
    startPage: number;
    exhibitSheets: boolean;
    exhibits: ParsedExhibit[];
};

class InvalidField extends Error {
    constructor(readonly result: ServiceFailure) {
        super("invalid binder field");
    }
}

function invalid(detail: string): never {
    throw new InvalidField(failure("validation", detail));
}

function optionalText(value: unknown, name: string, max: number): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string") invalid(`${name} must be text.`);
    const text = value.replace(/\s+/g, " ").trim();
    if (text.length > max) invalid(`${name} can be at most ${max} characters.`);
    return text || null;
}

function requiredText(value: unknown, name: string, max: number): string {
    return optionalText(value, name, max) ?? invalid(`${name} is required.`);
}

function parseExhibit(value: unknown, index: number): ParsedExhibit {
    const row = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    const label = requiredText(row.label, `The label of exhibit ${index + 1}`, 12);
    if (typeof row.documentId !== "string" || !isUuid(row.documentId))
        invalid(`Exhibit ${label} has no document.`);
    const pages = optionalText(row.pages, `The pages of exhibit ${label}`, 100);
    if (pages !== null && parsePageSelection(pages) === null)
        invalid(`Exhibit ${label}: write the pages like 1-3, 7.`);
    return {
        documentId: row.documentId,
        label,
        title: requiredText(row.title, `The description of exhibit ${label}`, 300),
        date: optionalText(row.date, `The date of exhibit ${label}`, 40),
        pages,
    };
}

export function parseBinderRequest(
    body: Record<string, unknown>,
): ServiceResult<ParsedBinderRequest> {
    try {
        if (!Array.isArray(body.exhibits) || body.exhibits.length === 0)
            invalid("Add at least one exhibit.");
        if (body.exhibits.length > MAX_EXHIBITS)
            invalid(`A binder can hold at most ${MAX_EXHIBITS} exhibits. Split it into volumes.`);
        const exhibits = body.exhibits.map(parseExhibit);
        const labels = new Set<string>();
        for (const { label } of exhibits) {
            const key = label.toLowerCase();
            if (labels.has(key)) invalid(`Two exhibits are labeled ${label}. Give each its own label.`);
            labels.add(key);
        }
        const stampPosition = (body.stampPosition ?? "bottom-right") as ExhibitBinderStampPosition;
        if (!STAMP_POSITIONS.includes(stampPosition)) invalid("Choose where the page numbers go.");
        const startPage = body.startPage ?? 1;
        if (
            typeof startPage !== "number" || !Number.isInteger(startPage) ||
            startPage < 1 || startPage > MAX_START_PAGE
        )
            invalid(`The first page number must be between 1 and ${MAX_START_PAGE}.`);
        return ok({
            title: requiredText(body.title, "The binder title", 200),
            court: optionalText(body.court, "The court", 200),
            caseCaption: optionalText(body.caseCaption, "The case name", 300),
            caseNumber: optionalText(body.caseNumber, "The case number", 100),
            stampPrefix: optionalText(body.stampPrefix, "The page number prefix", 20),
            stampPosition,
            startPage,
            exhibitSheets: body.exhibitSheets !== false,
            exhibits,
        });
    } catch (error) {
        if (error instanceof InvalidField) return error.result;
        throw error;
    }
}
