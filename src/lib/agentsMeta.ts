import type { AgentId } from "./types";

export type AgentMeta = {
    id: AgentId;
    codename: string;
    discipline: string;
    method: string;
    portrait: string;
    /** Runs after the others and reads their verdicts. */
    final?: boolean;
    /** Weight in the bureau score. */
    weight: number;
};

export const AGENTS: AgentMeta[] = [
    {
        id: "lantern",
        codename: "LANTERN",
        discipline: "FACT-CHECKER",
        method: "Tests the core claim against reliable sources on the open web",
        portrait: "/agents/lantern.png",
        weight: 1.2,
    },
    {
        id: "echo",
        codename: "ECHO",
        discipline: "PROPAGANDA ANALYST",
        method: "Wording only: manipulation techniques, emotional hooks, fallacies",
        portrait: "/agents/echo.png",
        weight: 0.9,
    },
    {
        id: "tracer",
        codename: "TRACER",
        discipline: "PROVENANCE",
        method: "Who said it first, who is speaking, signs of doctoring or AI voice",
        portrait: "/agents/tracer.png",
        weight: 1,
    },
    {
        id: "redcell",
        codename: "RED CELL",
        discipline: "DEVIL'S ADVOCATE",
        method: "Reads the bureau's verdicts and argues the other side",
        portrait: "/agents/redcell.png",
        final: true,
        weight: 0.6,
    },
];

export const AGENT_BY_ID = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<
    AgentId,
    AgentMeta
>;
