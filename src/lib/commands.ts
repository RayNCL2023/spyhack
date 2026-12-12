import type { AnalystDecision } from "@/lib/types";

/** What a spoken instruction asks the desk to do. */
export type Command<Agent extends string> =
    | { do: "analyse"; text: string }
    | { do: "sample"; index: number }
    | { do: "decide"; decision: AnalystDecision; reason?: string }
    | { do: "report"; agent: Agent }
    | { do: "reset" }
    | { do: "record" }
    | { do: "cases" }
    | { do: "close" }
    | { do: "sound"; on: boolean }
    | { do: "unknown" };

export type Vocabulary<Agent extends string> = {
    agents: [RegExp, Agent][];
    samples: { label: string; hint: string }[];
    /** Extra words that pick out a sample, by sample label. */
    aliases?: Record<string, string[]>;
    hostile: RegExp;
    clean: RegExp;
};

const STOP = new Set(["with", "that", "this", "from", "real", "inside", "email", "message", "sample", "about", "your", "the", "one"]);
const LOAD = /\b(load|open|run|play|try|show|give|bring|pull|use|do)\b/;
const ANALYSE =
    /^\s*(?:please\s+)?(?:check|analy[sz]e|scan|examine|investigate|fact[- ]?check|verify|assess)(?:\s+(?:this|the following|my))?(?:\s+(?:message|email|text|sms|claim|post|one))?(?:\s+for me)?\s*[:,.-]?\s+(?:it\s+(?:says|reads)\s*[:,.-]?\s*)?/i;

const norm = (s: string) =>
    s
        .toLowerCase()
        .replace(/[^a-z0-9' ]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

const words = (s: string) => norm(s).split(" ").filter((w) => w.length >= 3 && !STOP.has(w));

/** Turns what the analyst said into a desk action. Dictated messages longer than a command are analysed. */
export function parseCommand<Agent extends string>(said: string, vocab: Vocabulary<Agent>): Command<Agent> {
    const text = said.trim();
    const n = norm(text);
    const count = n.split(" ").length;

    const lead = text.match(ANALYSE);
    if (lead && text.length - lead[0].length >= 12) {
        return { do: "analyse", text: text.slice(lead[0].length).trim() };
    }

    // "Forgery, because they changed the bank details": a decision with its reason, however long.
    const split = text.match(/^(.*?)\s*,?\s*\bbecause\b\s*(.+)$/i);
    if (split && norm(split[1]).split(" ").length <= 6) {
        const head = norm(split[1]);
        const reason = split[2].trim();
        if (/\b(refer|referred|escalate|too close|not sure|unsure|send it up)\b/.test(head)) {
            return { do: "decide", decision: "REFERRED", reason };
        }
        if (vocab.hostile.test(head)) {
            return { do: "decide", decision: "FORGERY", reason };
        }
        if (vocab.clean.test(head)) {
            return { do: "decide", decision: "AUTHENTIC", reason };
        }
    }

    if (count <= 9) {
        if (/^(close|dismiss|cancel|never mind|go back|back|exit|hide)\b/.test(n)) {
            return { do: "close" };
        }
        if (/\b(unmute|sound on|voices on|speak up)\b/.test(n)) {
            return { do: "sound", on: true };
        }
        if (/\b(mute|silence|quiet|shut up|sound off|voices off)\b/.test(n)) {
            return { do: "sound", on: false };
        }
        if (/track record|scoreboard|how accurate|accuracy|score card|scorecard/.test(n)) {
            return { do: "record" };
        }
        if (/case ?files?|filed cases|case log|the archive/.test(n)) {
            return { do: "cases" };
        }
        if (/new intercept|new claim|next (one|message|claim)|clear (the )?desk|reset|start over|wipe|clean slate/.test(n)) {
            return { do: "reset" };
        }

        const agent = vocab.agents.find(([re]) => re.test(n));
        if (agent) {
            return { do: "report", agent: agent[1] };
        }

        const heard = new Set(words(text));
        let best = -1;
        let bestHits = 0;
        vocab.samples.forEach((s, i) => {
            const pool = [...words(`${s.label} ${s.hint}`), ...(vocab.aliases?.[s.label] ?? [])];
            const hits = pool.filter((w) => heard.has(w) || n.includes(` ${w}`)).length;
            if (hits > bestHits) {
                best = i;
                bestHits = hits;
            }
        });
        const loading = LOAD.test(n) || /\bsample\b|\bexample\b|\btraining\b/.test(n);
        if (best >= 0 && (loading || bestHits >= 2)) {
            return { do: "sample", index: best };
        }

        if (/\b(refer|referred|escalate|too close|not sure|unsure|send it up)\b/.test(n)) {
            return { do: "decide", decision: "REFERRED" };
        }
        if (vocab.hostile.test(n)) {
            return { do: "decide", decision: "FORGERY" };
        }
        if (vocab.clean.test(n)) {
            return { do: "decide", decision: "AUTHENTIC" };
        }
        if (best >= 0) {
            return { do: "sample", index: best };
        }
    }

    if (count >= 10) {
        return { do: "analyse", text };
    }

    return { do: "unknown" };
}

/**
 * "Kestrel, why do you say authentic?" → the analyst being spoken to and the question.
 * Only when the name opens the sentence and a real question follows, so "Kestrel's report" stays a command.
 */
export function addressee<Agent extends string>(said: string, agents: [RegExp, Agent][]): { agent: Agent; question: string } | null {
    const text = said.trim();
    // The name must open the sentence (after an optional "hey" or "okay"): "show me Kestrel's report" is a command.
    const opening = norm(text).replace(/^(hey|ok|okay|right|so|listen) /, "");
    const hit = agents.find(([re]) => new RegExp(`^(?:${re.source})`).test(opening));
    if (!hit) {
        return null;
    }
    const rest = text.replace(/^\s*(?:(?:hey|ok|okay|right|so|listen)[\s,]+)?\S+(?:\s+(?:cell|sell|cel))?[\s,.:;!?-]*/i, "").trim();
    if (rest.split(/\s+/).length < 3 || /^'?s\b/i.test(rest)) {
        return null;
    }
    return { agent: hit[1], question: text };
}
