export type InterceptKind = "email" | "screenshot" | "voice" | "text" | "bridge";

export type InterceptChannel =
    | "EMAIL"
    | "SMS"
    | "WHATSAPP"
    | "INSTAGRAM"
    | "LINKEDIN"
    | "VOICE NOTE"
    | "OTHER";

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
    /** What the screenshot reader saw beyond the words: logos, badges, UI oddities. */
    visualNotes?: string[];
    /** Notes from the ingest stage, e.g. "headers unavailable". */
    notes: string[];
    /** Text aimed at AI readers rather than the person. */
    injection?: Injection;
};

/** Text aimed at AI readers rather than the person: hidden instructions, invisible characters. */
export type Injection = {
    hidden: string[];
    instructions: string[];
    invisible: number;
};

export type AgentId = "lantern" | "echo" | "tracer" | "redcell";

export type Assessment = "FORGERY" | "AUTHENTIC" | "INCONCLUSIVE";

export type Confidence = "LOW" | "MEDIUM" | "HIGH";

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

export type Verdict = {
    assessment: Assessment;
    /** Probability that the intercept is hostile (forged, phishing, scam), as a yardstick term. */
    yardstick: YardstickTerm;
    confidence: Confidence;
    evidence: string[];
    /** One short line the agent speaks aloud. */
    spoken: string;
};

/** One line of the agent stream, sent as NDJSON. */
export type AgentEvent =
    | { t: "log"; text: string }
    | { t: "verdict"; verdict: Verdict }
    | { t: "error"; message: string }
    | { t: "usage"; input: number; output: number; searches: number };

export type AnalystDecision = "FORGERY" | "AUTHENTIC" | "REFERRED";

export type CaseFile = {
    id: string;
    openedAt: string;
    intercept: Intercept;
    verdicts: Partial<Record<AgentId, Verdict>>;
    deskScore: number;
    decision: AnalystDecision;
    overruled: boolean;
    reason?: string;
};
