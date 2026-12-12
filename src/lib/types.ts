import { z } from "zod";

/* ---------- Intake (shared with the ingest pipeline) ---------- */

export type InterceptKind = "email" | "screenshot" | "voice" | "text" | "bridge";

export type InterceptChannel = "EMAIL" | "SMS" | "WHATSAPP" | "INSTAGRAM" | "LINKEDIN" | "VOICE NOTE" | "OTHER";

export type InterceptLink = { text: string; href: string };

export type InterceptHeaders = {
    from?: string;
    replyTo?: string;
    returnPath?: string;
    authResults?: string;
    received?: string[];
};

export type Intercept = {
    id: string;
    kind: InterceptKind;
    channel: InterceptChannel;
    sender: { name?: string; address?: string };
    subject?: string;
    body: string;
    links: InterceptLink[];
    headers?: InterceptHeaders;
    sentAt?: string;
    visualNotes?: string[];
    notes: string[];
};

/* ---------- The UK probability yardstick ---------- */

export const YARDSTICK = [
    { term: "REMOTE CHANCE", lo: 0, hi: 5 },
    { term: "HIGHLY UNLIKELY", lo: 10, hi: 20 },
    { term: "UNLIKELY", lo: 25, hi: 35 },
    { term: "REALISTIC POSSIBILITY", lo: 40, hi: 50 },
    { term: "LIKELY", lo: 55, hi: 75 },
    { term: "HIGHLY LIKELY", lo: 80, hi: 90 },
    { term: "ALMOST CERTAIN", lo: 95, hi: 100 },
] as const;

export type YardstickTerm = (typeof YARDSTICK)[number]["term"];

const upper = (value: unknown) => (typeof value === "string" ? value.trim().toUpperCase() : value);

/** Maps near-misses such as "highly likely" or "Likely (55-75%)" onto the exact yardstick term. */
function nearestTerm(value: unknown) {
    if (typeof value !== "string") {
        return value;
    }
    const written = value.toUpperCase().replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
    if (/^PROBAB/.test(written)) {
        return "LIKELY";
    }
    const byLength = [...YARDSTICK].sort((a, b) => b.term.length - a.term.length);
    return YARDSTICK.find((y) => y.term === written)?.term ?? byLength.find((y) => written.includes(y.term))?.term ?? written;
}

const Term = z.preprocess(nearestTerm, z.enum(YARDSTICK.map((y) => y.term) as [YardstickTerm, ...YardstickTerm[]]));
const Confidence = z.preprocess(upper, z.enum(["LOW", "MEDIUM", "HIGH"]));

/* ---------- Officers ---------- */

/** One officer per stage of the cycle. */
export type AgentId = "harvest" | "ledger" | "redcell" | "herald";

/* ---------- Stage outputs (validated server-side) ---------- */

/** Admiralty (NATO) source grading. */
export const RELIABILITY = {
    A: "Completely reliable",
    B: "Usually reliable",
    C: "Fairly reliable",
    D: "Not usually reliable",
    E: "Unreliable",
    F: "Reliability cannot be judged",
} as const;

export const CREDIBILITY = {
    "1": "Confirmed by other sources",
    "2": "Probably true",
    "3": "Possibly true",
    "4": "Doubtful",
    "5": "Improbable",
    "6": "Truth cannot be judged",
} as const;

export const SourceSchema = z.object({
    id: z.string().describe("S1, S2, ..."),
    title: z.string(),
    url: z.string().describe("Source URL, or empty string for material without one"),
    publisher: z.string(),
    date: z.string().describe("Publication date if known, else empty string"),
    summary: z.string().describe("What this source says that bears on the question, 1-2 sentences"),
    reliability: z.preprocess(upper, z.enum(["A", "B", "C", "D", "E", "F"])),
    credibility: z.preprocess((v) => String(v).trim(), z.enum(["1", "2", "3", "4", "5", "6"])),
    gradeReason: z.string().describe("One short sentence justifying the grade"),
});
export type Source = z.infer<typeof SourceSchema> & { included?: boolean; analystAdded?: boolean };

export const CollectionSchema = z.object({
    sources: z.array(SourceSchema),
    gaps: z.array(z.string()).describe("What could not be found"),
});

export const ACH_MARKS = ["CC", "C", "N", "I", "II"] as const;
export type AchMark = (typeof ACH_MARKS)[number];

export const AnalysisSchema = z.object({
    hypotheses: z.array(z.object({ id: z.string().describe("H1, H2, ..."), text: z.string() })),
    matrix: z.array(
        z.object({
            source: z.string().describe("Source id, e.g. S1"),
            marks: z.array(z.object({ hypothesis: z.string(), mark: z.preprocess(upper, z.enum(ACH_MARKS)) })),
        }),
    ),
    leading: z.string().describe("Id of the hypothesis with the least evidence against it"),
    judgement: z.string().describe("One-sentence key judgement"),
    yardstick: Term,
    confidence: Confidence,
    diagnostic: z.array(z.string()).describe("The 1-3 pieces of evidence that most separate the hypotheses"),
});
export type Analysis = z.infer<typeof AnalysisSchema>;

export const ChallengeSchema = z.object({
    challenges: z.array(z.string()).describe("2-4 specific weaknesses in the analysis"),
    alternative: z.string().describe("The strongest alternative reading, one sentence"),
    stands: z.boolean().describe("Whether the leading hypothesis survives the challenge"),
    adjustedConfidence: Confidence,
});
export type Challenge = z.infer<typeof ChallengeSchema>;

export const BriefingSchema = z.object({
    title: z.string(),
    bluf: z.string().describe("Bottom line up front: 1-2 sentences"),
    keyJudgements: z.array(z.object({ text: z.string(), yardstick: Term, confidence: Confidence })),
    basis: z.string().describe("What the judgements rest on, citing source ids"),
    gaps: z.array(z.string()),
    nextSteps: z.array(z.string()).describe("Further collection that would change the picture"),
    spoken: z.string().describe("A 60-90 word spoken version of the briefing, read aloud by HERALD in the cadence of a 1950s American newsreel announcer. Plain words, no brackets or stage directions."),
});
export type Briefing = z.infer<typeof BriefingSchema>;

export type Requirement = { question: string; context: string };

export type StageId = "collect" | "analyse" | "challenge" | "brief";

export type StageEvent = { t: "log"; text: string } | { t: "result"; result: unknown } | { t: "error"; message: string };
