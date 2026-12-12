import type { AnalystDecision, Assessment } from "./types";

export const PROJECT = {
    name: "Verity",
    tagline: "Claim-checking bureau for disinformation, doctored posts and fake voice notes",
    store: "verity",
    subject: "claim",
    mission:
        "The bureau is styled after a Cold War listening station, but its job is real: helping an ordinary person decide whether something they saw or heard is true. Intercepts are claims: social media posts, forwarded messages, screenshots and voice notes.",
    hostile: "false, misleading or fabricated",
};

/** How each assessment reads in this project. */
export const ASSESSMENT_LABEL: Record<Assessment, string> = {
    FORGERY: "FALSE",
    AUTHENTIC: "TRUE",
    INCONCLUSIVE: "UNVERIFIED",
};

export const DECISION_LABEL: Record<AnalystDecision, string> = {
    FORGERY: "FALSE",
    AUTHENTIC: "VERIFIED",
    REFERRED: "UNVERIFIED",
};
