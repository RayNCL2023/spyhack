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
    /** The desk's own checks against live DNS and certificate logs, not the message's claims. */
    verification?: Verification;
    /** Text aimed at AI readers rather than the person: hidden instructions, invisible characters. */
    injection?: Injection;
};

/** One authentication mechanism: what the message claimed, and what the desk found when it checked. */
export type AuthCheck = {
    mech: "SPF" | "DKIM" | "DMARC";
    claimed: string | null;
    verified: string;
    /** Whether the claim and the desk's own check agree; null when nothing was claimed. */
    agrees: boolean | null;
    detail: string;
};

export type SenderPolicy = { domain: string; dmarc: string | null };

/** Currently valid certificates for a link domain in the public Certificate Transparency logs. */
export type CertRecord = { domain: string; valid: number | null; newestDays: number | null; oldestDays: number | null };

export type Verification = {
    auth: AuthCheck[];
    senderPolicy?: SenderPolicy;
    certificates: CertRecord[];
    checkedAt: string;
};

export type Injection = {
    /** Text hidden from the reader with CSS or markup tricks. */
    hidden: string[];
    /** Lines that address an AI system or try to dictate a verdict. */
    instructions: string[];
    /** Count of zero-width and bidirectional control characters. */
    invisible: number;
};

export type AgentId = "kestrel" | "magpie" | "curator" | "redcell";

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
