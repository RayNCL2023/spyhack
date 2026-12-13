import type { StageSpec } from "./stageRunner";
import {
    AnalysisSchema,
    BriefingSchema,
    ChallengeSchema,
    CollectionSchema,
    type Analysis,
    type Challenge,
    type Requirement,
    type Source,
    type StageId,
} from "./types";
import type { z } from "zod";

export type StagePayload = {
    requirement: Requirement;
    sources?: Source[];
    analysis?: Analysis;
    challenge?: Challenge;
};

function direction(r: Requirement) {
    return `INTELLIGENCE REQUIREMENT
Key question: ${r.question}
${r.context ? `Context from the requester: ${r.context}` : ""}`;
}

function register(sources: Source[]) {
    return sources
        .filter((s) => s.included !== false)
        .map(
            (s) =>
                `${s.id} [${s.reliability}${s.credibility}] ${s.title} (${s.publisher}${s.date ? `, ${s.date}` : ""})${s.analystAdded ? " [added by the analyst]" : ""}\n   ${s.summary}`,
        )
        .join("\n");
}

const SOURCE_SHAPE = `{"sources":[{"id":"S1","title":"","url":"","publisher":"","date":"","summary":"","reliability":"A-F","credibility":"1-6","gradeReason":""}],"gaps":[""]}`;

function collect(p: StagePayload): StageSpec<z.ZodType> {
    return {
        codename: "HARVEST",
        effort: "medium",
        webSearch: true,
        brief: `Stage: COLLECTION. Gather open-source material that bears on the key question. Search 3 to 6 times with focused queries, deliberately seeking sources on different sides of the question and of different types (official, news, research, fact-checks). Return 5 to 8 sources. Grade each with the Admiralty system: reliability A-F is about the source's track record, credibility 1-6 is about this specific piece of information (1 only if confirmed by another independent source in your set). Only list sources you actually found; copy URLs exactly.`,
        input: direction(p.requirement),
        schema: CollectionSchema,
        shape: SOURCE_SHAPE,
    };
}

function analyse(p: StagePayload): StageSpec<z.ZodType> {
    return {
        codename: "LEDGER",
        effort: "high",
        brief: `Stage: ANALYSIS, using Analysis of Competing Hypotheses. Write 3 or 4 mutually exclusive hypotheses that answer the key question, including at least one the requester probably hasn't considered. Score every included source against every hypothesis: CC very consistent, C consistent, N neutral or not applicable, I inconsistent, II very inconsistent. Weigh by grade: an A1 source counts far more than an E5. The leading hypothesis is the one with the least evidence AGAINST it, not the most for it. Name the diagnostic evidence: the items that actually separate the hypotheses. Give one key judgement with a yardstick term and a separate confidence.`,
        input: `${direction(p.requirement)}

SOURCE REGISTER (graded, as processed by the analyst):
${register(p.sources ?? [])}`,
        schema: AnalysisSchema,
        shape: `{"hypotheses":[{"id":"H1","text":""}],"matrix":[{"source":"S1","marks":[{"hypothesis":"H1","mark":"CC|C|N|I|II"}]}],"leading":"H1","judgement":"","yardstick":"<term>","confidence":"LOW|MEDIUM|HIGH","diagnostic":[""]}`,
    };
}

function challenge(p: StagePayload): StageSpec<z.ZodType> {
    const a = p.analysis;
    return {
        codename: "RED CELL",
        effort: "medium",
        brief: `Stage: ANALYSIS, red-team review. Try to break the analyst's conclusion. Look for: sources graded too generously, circular reporting (several sources repeating one origin), missing hypotheses, evidence that is consistent with every hypothesis and so proves nothing, and mirror-imaging. Be specific and cite source ids. Then say plainly whether the leading hypothesis survives and what the confidence should be.`,
        input: `${direction(p.requirement)}

SOURCE REGISTER:
${register(p.sources ?? [])}

ANALYST'S HYPOTHESES:
${a?.hypotheses.map((h) => `${h.id}: ${h.text}`).join("\n")}

ANALYST'S MATRIX:
${a?.matrix.map((r) => `${r.source}: ${r.marks.map((m) => `${m.hypothesis}=${m.mark}`).join(" ")}`).join("\n")}

ANALYST'S JUDGEMENT: ${a?.judgement} (${a?.yardstick}, ${a?.confidence} confidence; leading ${a?.leading})`,
        schema: ChallengeSchema,
        shape: `{"challenges":[""],"alternative":"","stands":true,"adjustedConfidence":"LOW|MEDIUM|HIGH"}`,
    };
}

function brief(p: StagePayload): StageSpec<z.ZodType> {
    const a = p.analysis;
    const c = p.challenge;
    return {
        codename: "HERALD",
        effort: "medium",
        brief: `Stage: DISSEMINATION. Write a short intelligence briefing for a busy non-specialist decision-maker. Lead with the bottom line. Give 2 to 4 key judgements, each with a yardstick term and confidence; where the red cell's challenge holds, reflect it honestly (lower confidence, note the alternative). Cite source ids in the basis. List the intelligence gaps and the collection that would change the picture. Plain English, no jargon beyond the yardstick terms. Also write a 60-90 word spoken version for the handler to read aloud.`,
        input: `${direction(p.requirement)}

SOURCE REGISTER:
${register(p.sources ?? [])}

ANALYSIS: leading ${a?.leading}. ${a?.hypotheses.map((h) => `${h.id}: ${h.text}`).join(" | ")}
JUDGEMENT: ${a?.judgement} (${a?.yardstick}, ${a?.confidence})
DIAGNOSTIC EVIDENCE: ${a?.diagnostic.join("; ")}

RED CELL: ${c ? `${c.stands ? "Judgement stands" : "Judgement does NOT stand"}; confidence should be ${c.adjustedConfidence}. Challenges: ${c.challenges.join(" | ")}. Alternative: ${c.alternative}` : "(no review)"}`,
        schema: BriefingSchema,
        shape: `{"title":"","bluf":"","keyJudgements":[{"text":"","yardstick":"<term>","confidence":"LOW|MEDIUM|HIGH"}],"basis":"","gaps":[""],"nextSteps":[""],"spoken":""}`,
    };
}

export function buildStage(stage: StageId, payload: StagePayload) {
    switch (stage) {
        case "collect":
            return collect(payload);
        case "analyse":
            return analyse(payload);
        case "challenge":
            return challenge(payload);
        case "brief":
            return brief(payload);
    }
}
