import type { AgentId } from "./types";

export type Officer = { id: AgentId; codename: string; role: string; portrait: string };

export const OFFICERS: Record<AgentId, Officer> = {
    harvest: { id: "harvest", codename: "HARVEST", role: "Collection officer: searches open sources and grades them", portrait: "/agents/harvest.png" },
    ledger: { id: "ledger", codename: "LEDGER", role: "Analyst: weighs competing hypotheses against the evidence", portrait: "/agents/ledger.png" },
    redcell: { id: "redcell", codename: "RED CELL", role: "Red team: tries to break the analyst's conclusion", portrait: "/agents/redcell.png" },
    herald: { id: "herald", codename: "HERALD", role: "Briefer: writes and reads the briefing", portrait: "/agents/herald.png" },
};

/** The intelligence cycle, in order. */
export const CYCLE = [
    { key: "direction", name: "Direction", does: "Set the question" },
    { key: "collection", name: "Collection", does: "Gather open sources" },
    { key: "processing", name: "Processing", does: "Grade and select sources" },
    { key: "analysis", name: "Analysis", does: "Test competing hypotheses" },
    { key: "dissemination", name: "Dissemination", does: "Brief the decision-maker" },
] as const;

export type CycleKey = (typeof CYCLE)[number]["key"];

export const SAMPLE_REQUIREMENTS = [
    {
        question: "Did NATO's Able Archer 83 exercise bring the world close to nuclear war?",
        context: "Cold War history: we want a judgement grounded in declassified evidence, not folklore.",
    },
    {
        question: "Are 'Hi Mum' family-impersonation scams still growing in the UK?",
        context: "Deciding whether to run a warning campaign for students this term.",
    },
    {
        question: "Is QR-code phishing ('quishing') at UK car parks a growing threat?",
        context: "A council is deciding whether to remove QR codes from parking signs.",
    },
];
