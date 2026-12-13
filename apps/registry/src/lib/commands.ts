import { CYCLE, type CycleKey } from "@/lib/officers";

/** What a spoken instruction asks the station to do. */
export type Command =
    | { do: "question"; text: string; go: boolean }
    | { do: "context"; text: string }
    | { do: "example"; index: number }
    | { do: "collect" }
    | { do: "analyse" }
    | { do: "brief" }
    | { do: "read" }
    | { do: "approve" }
    | { do: "restart" }
    | { do: "view"; key: CycleKey }
    | { do: "sound"; on: boolean }
    | { do: "unknown" };

const norm = (s: string) =>
    s
        .toLowerCase()
        .replace(/[^a-z0-9' ]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

/** "are scams rising" → "Are scams rising?" */
const tidy = (q: string) => {
    const t = q.trim().replace(/[\s,.;:-]+$/, "");
    return `${t.charAt(0).toUpperCase()}${t.slice(1)}${/[?!]$/.test(t) ? "" : "?"}`;
};

const ORDINALS: Record<string, number> = { one: 0, first: 0, "1": 0, two: 1, second: 1, "2": 1, three: 2, third: 2, "3": 2 };
const GO = /[\s,.;-]*(?:(?:and\s+|then\s+)?(?:task collection|start collection|begin collection)|(?:and|then)\s+go)[\s.!]*$/i;

/**
 * Turns what the station chief said into an action. On the direction stage, anything that
 * isn't a command is taken as the key question, so it can simply be dictated.
 */
export function parseCommand(said: string, onDirection: boolean): Command {
    const text = said.trim();
    const n = norm(text);
    const count = n.split(" ").length;

    const question = text.match(/^\s*(?:the\s+)?(?:key\s+)?question(?:\s+is)?\s*[:,.-]?\s+(.+)$/i);
    if (question) {
        const go = GO.test(question[1]);
        return { do: "question", text: tidy(question[1].replace(GO, "")), go };
    }
    const context = text.match(/^\s*(?:the\s+)?(?:context|decision|the decision is|this decides|it decides)(?:\s+is)?\s*[:,.-]?\s+(.+)$/i);
    if (context) {
        return { do: "context", text: context[1].trim() };
    }

    if (count <= 7) {
        if (/\b(unmute|sound on)\b/.test(n)) {
            return { do: "sound", on: true };
        }
        if (/\b(mute|silence|quiet|sound off)\b/.test(n)) {
            return { do: "sound", on: false };
        }
        if (/new requirement|start over|restart|reset|clean slate/.test(n)) {
            return { do: "restart" };
        }
        const example = n.match(/\bexample\s+(one|two|three|first|second|third|[123])\b|\b(first|second|third)\s+example\b/);
        if (example) {
            return { do: "example", index: ORDINALS[example[1] ?? example[2]] };
        }
        if (/^(task collection|start collection|begin collection|collect|go|begin|start)\b/.test(n)) {
            return { do: "collect" };
        }
        if (/\b(run|re ?run|start|begin)\s+(the\s+)?analysis\b|^analy[sz]e\b/.test(n)) {
            return { do: "analyse" };
        }
        if (/\b(approve|release|sign off|authori[sz]e)\b/.test(n)) {
            return { do: "approve" };
        }
        if (/\b(read|play)\b.*\b(brief|briefing|aloud|out)\b/.test(n)) {
            return { do: "read" };
        }
        if (/\b(brief|briefing|disseminate|write it up|draft)\b/.test(n)) {
            return { do: "brief" };
        }
        const stage = CYCLE.find((c) => n.includes(c.key)) ?? (/\bsources?\b|\bregister\b/.test(n) ? CYCLE[2] : undefined);
        if (stage && /\b(show|open|go to|back to|view|stage)\b/.test(n)) {
            return { do: "view", key: stage.key };
        }
    }

    if (onDirection && count >= 5) {
        const go = GO.test(text);
        return { do: "question", text: tidy(text.replace(GO, "")), go };
    }

    return { do: "unknown" };
}
