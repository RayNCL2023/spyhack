import type { AgentId } from "./types";

export type AgentMeta = {
    id: AgentId;
    codename: string;
    discipline: string;
    method: string;
    portrait: string;
    /** Runs after the others and reads their verdicts. */
    final?: boolean;
    /** Weight in the desk score. */
    weight: number;
};

export const AGENTS: AgentMeta[] = [
    {
        id: "kestrel",
        codename: "KESTREL",
        discipline: "SIGNALS",
        method: "Sender authentication, domains, links, registry records",
        portrait: "/agents/kestrel.png",
        weight: 1.2,
    },
    {
        id: "magpie",
        codename: "MAGPIE",
        discipline: "LINGUIST",
        method: "Wording only: pressure, pretext, impersonation tells",
        portrait: "/agents/magpie.png",
        weight: 1,
    },
    {
        id: "curator",
        codename: "CURATOR",
        discipline: "ARCHIVIST",
        method: "Checks claims against open sources and known scams",
        portrait: "/agents/curator.png",
        weight: 1,
    },
    {
        id: "redcell",
        codename: "RED CELL",
        discipline: "DEVIL'S ADVOCATE",
        method: "Reads the desk's verdicts and argues the other side",
        portrait: "/agents/redcell.png",
        final: true,
        weight: 0.6,
    },
];

export const AGENT_BY_ID = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<
    AgentId,
    AgentMeta
>;
