import { AGENT_BY_ID } from "./agentsMeta";
import { YARDSTICK, type AgentId, type Verdict, type YardstickTerm } from "./types";

export function bandMid(term: YardstickTerm) {
    const band = YARDSTICK.find((y) => y.term === term) ?? YARDSTICK[3];
    return (band.lo + band.hi) / 2;
}

export function termFor(score: number): YardstickTerm {
    let best: (typeof YARDSTICK)[number] = YARDSTICK[0];
    for (const band of YARDSTICK) {
        if (Math.abs((band.lo + band.hi) / 2 - score) < Math.abs((best.lo + best.hi) / 2 - score)) {
            best = band;
        }
    }
    return best.term;
}

const CONFIDENCE_WEIGHT = { LOW: 0.5, MEDIUM: 0.8, HIGH: 1 } as const;

/** Weighted desk score (0-100 probability the intercept is hostile) and how far apart the analysts are. */
export function deskScore(verdicts: Partial<Record<AgentId, Verdict>>) {
    const entries = Object.entries(verdicts) as [AgentId, Verdict][];
    if (!entries.length) {
        return null;
    }

    let total = 0;
    let weights = 0;
    const scores: number[] = [];

    for (const [id, v] of entries) {
        const weight = AGENT_BY_ID[id].weight * CONFIDENCE_WEIGHT[v.confidence];
        const score = bandMid(v.yardstick);
        scores.push(score);
        total += score * weight;
        weights += weight;
    }

    const score = Math.round(total / weights);
    const spread = Math.max(...scores) - Math.min(...scores);

    return { score, term: termFor(score), dissent: spread >= 45 };
}

/** The desk's leaning, for spotting when the analyst overrules it. */
export function deskLeaning(score: number) {
    if (score >= 55) {
        return "FORGERY" as const;
    }
    if (score <= 35) {
        return "AUTHENTIC" as const;
    }
    return "UNDECIDED" as const;
}
