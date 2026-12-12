import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { claude, FALLBACK, MODEL } from "./claude";
import { PROJECT } from "./project";
import { YARDSTICK, type AgentEvent, type Verdict } from "./types";

export type AgentSpec = {
    codename: string;
    effort: "low" | "medium" | "high";
    webSearch?: boolean;
    /** Role-specific instructions. The verdict format is appended by the runner. */
    brief: string;
    /** The evidence this agent is allowed to see. */
    evidence: string;
};

const VerdictSchema = z.object({
    assessment: z.enum(["FORGERY", "AUTHENTIC", "INCONCLUSIVE"]),
    yardstick: z.enum(YARDSTICK.map((y) => y.term) as [string, ...string[]]),
    confidence: z.enum(["LOW", "MEDIUM", "HIGH"]),
    evidence: z.array(z.string()).max(6),
    spoken: z.string(),
});

const TERMS = YARDSTICK.map((y) => `"${y.term}" (${y.lo}-${y.hi}%)`).join(", ");

function systemPrompt(spec: AgentSpec) {
    return `You are ${spec.codename}, one of several independent analysts at a claim-checking bureau. ${PROJECT.mission} Your work is shown live on screen and read by the person who brought the claim in.

${spec.brief}

Rules:
- Judge only from the evidence you are given. Other analysts cover other evidence; do not speculate about what they will find.
- If your evidence cannot settle the question, say so and lower your confidence instead of guessing.
- Report your findings in 4 to 8 log lines: what the evidence shows, not a record of your thinking. Each line starts with "> ", is under 110 characters, and cites something concrete. Clipped field-report style, plain English, no markdown.
- Then write exactly one verdict block and nothing after it:
<verdict>{"assessment":"FORGERY|AUTHENTIC|INCONCLUSIVE","yardstick":"<term>","confidence":"LOW|MEDIUM|HIGH","evidence":["<short point>", "..."],"spoken":"<one sentence, max 22 words, said aloud in character>"}</verdict>
- "assessment": FORGERY means the claim is ${PROJECT.hostile}; AUTHENTIC means it is true and genuine; INCONCLUSIVE means the record cannot settle it.
- "yardstick" is the probability that the claim is ${PROJECT.hostile}, using exactly one of the UK intelligence probability terms: ${TERMS}.
- "confidence" is how much you trust your own evidence base, separate from the probability.
- "evidence" holds 2 to 5 short points, strongest first.
- "spoken" is said aloud by you, in character as an American Cold War intelligence officer: laconic, plain words, dry wit allowed. No jargon, no brackets, no stage directions.`;
}

/** Holds back a trailing partial "<verdict" so it never flashes on screen. */
function visiblePart(text: string) {
    const cut = text.indexOf("<verdict");
    if (cut >= 0) {
        return text.slice(0, cut);
    }
    for (let k = Math.min(8, text.length); k > 0; k--) {
        if ("<verdict".startsWith(text.slice(-k))) {
            return text.slice(0, -k);
        }
    }
    return text;
}

const upper = (value: unknown) => String(value ?? "").trim().toUpperCase();

/** Maps near-misses such as "Highly likely (80-90%)" or "PROBABLY" onto the exact yardstick term. */
function nearestTerm(value: unknown) {
    const written = upper(value).replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
    if (YARDSTICK.some((y) => y.term === written)) {
        return written;
    }
    if (/^PROBAB/.test(written)) {
        return "LIKELY";
    }
    const byLength = [...YARDSTICK].sort((a, b) => b.term.length - a.term.length);
    return byLength.find((y) => written.includes(y.term))?.term ?? written;
}

/** Reads the last verdict block, forgiving small slips in casing, terms and list length. */
function parseVerdict(text: string): Verdict {
    const fallback: Verdict = {
        assessment: "INCONCLUSIVE",
        yardstick: "REALISTIC POSSIBILITY",
        confidence: "LOW",
        evidence: ["Analyst report could not be read."],
        spoken: "Report garbled in transmission. Treat my assessment as void.",
    };
    const start = text.lastIndexOf("<verdict");
    const block = start >= 0 ? text.slice(start) : text;
    const open = block.indexOf("{");
    const close = block.lastIndexOf("}");
    if (open < 0 || close < open) {
        console.error("[verdict] no block in:", text.slice(-400));
        return fallback;
    }
    try {
        const raw = JSON.parse(block.slice(open, close + 1)) as Record<string, unknown>;
        const evidence = Array.isArray(raw.evidence) ? raw.evidence.map(String).slice(0, 6) : [];
        const parsed = VerdictSchema.safeParse({
            assessment: upper(raw.assessment),
            yardstick: nearestTerm(raw.yardstick),
            confidence: upper(raw.confidence),
            evidence,
            // A missing spoken line would leave the analyst silent: read the strongest point instead.
            spoken: String(raw.spoken ?? "").trim() || evidence[0] || "",
        });
        if (parsed.success) {
            return parsed.data as Verdict;
        }
        console.error("[verdict] schema:", parsed.error.message, JSON.stringify(raw));
    } catch (error) {
        console.error("[verdict] json:", error, block.slice(0, 600));
    }
    return fallback;
}

type Emit = (event: AgentEvent) => void;

async function runOnce(spec: AgentSpec, emit: Emit, useSearch: boolean) {
    const tools: Anthropic.Beta.BetaToolUnion[] = useSearch
        ? [{ type: "web_search_20260318", name: "web_search", max_uses: 4 }]
        : [];

    const messages: Anthropic.Beta.BetaMessageParam[] = [
        { role: "user", content: spec.evidence },
    ];

    let fullText = "";
    let shown = 0;
    let lineStart = true;
    /** Writes a status line, opening a new line only if the model left one unfinished. */
    const say = (text: string) => {
        emit({ t: "log", text: `${lineStart ? "" : "\n"}${text}\n` });
        lineStart = true;
    };

    // pause_turn means a server tool loop paused: send the turn back to continue it.
    for (let round = 0; round < 4; round++) {
        const stream = claude().beta.messages.stream({
            model: MODEL,
            max_tokens: 16000,
            system: systemPrompt(spec),
            output_config: { effort: spec.effort },
            ...FALLBACK,
            ...(tools.length ? { tools } : {}),
            messages,
        });

        const toolInputs = new Map<number, string>();

        for await (const event of stream) {
            if (event.type === "content_block_start") {
                if (event.content_block.type === "server_tool_use") {
                    // The query may arrive whole here, or stream in as input_json_delta.
                    const query = (event.content_block.input as { query?: string } | undefined)?.query;
                    if (query) {
                        say(`> SEARCHING: "${query}"`);
                    } else {
                        toolInputs.set(event.index, "");
                    }
                }
                if (event.content_block.type === "web_search_tool_result") {
                    const content = event.content_block.content;
                    const count = Array.isArray(content) ? content.length : 0;
                    say(`> ARCHIVE RETURNED ${count} RECORD(S)`);
                }
            }

            if (event.type === "content_block_delta") {
                if (event.delta.type === "input_json_delta" && toolInputs.has(event.index)) {
                    toolInputs.set(event.index, toolInputs.get(event.index) + event.delta.partial_json);
                }
                if (event.delta.type === "text_delta") {
                    fullText += event.delta.text;
                    const visible = visiblePart(fullText);
                    if (visible.length > shown) {
                        emit({ t: "log", text: visible.slice(shown) });
                        shown = visible.length;
                        lineStart = visible.endsWith("\n");
                    }
                }
            }

            if (event.type === "content_block_stop" && toolInputs.has(event.index)) {
                try {
                    const input = JSON.parse(toolInputs.get(event.index) || "{}") as { query?: string };
                    if (input.query) {
                        say(`> SEARCHING: "${input.query}"`);
                    }
                } catch {
                    // Partial input: nothing to show.
                }
                toolInputs.delete(event.index);
            }
        }

        const final = await stream.finalMessage();

        if (final.stop_reason === "refusal") {
            emit({ t: "error", message: "Analyst declined this intercept." });
            return null;
        }
        if (final.stop_reason !== "pause_turn") {
            break;
        }
        messages.push({ role: "assistant", content: final.content });
    }

    return parseVerdict(fullText);
}

export function runAgent(spec: AgentSpec) {
    const encoder = new TextEncoder();

    return new ReadableStream<Uint8Array>({
        async start(controller) {
            const emit: Emit = (event) =>
                controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));

            try {
                let verdict: Verdict | null;
                try {
                    verdict = await runOnce(spec, emit, Boolean(spec.webSearch));
                } catch (error) {
                    // Web search may be disabled for the organisation: retry without it.
                    if (!spec.webSearch || !(error instanceof Anthropic.BadRequestError)) {
                        throw error;
                    }
                    emit({ t: "log", text: "> ARCHIVE LINE DOWN. WORKING FROM MEMORY.\n" });
                    verdict = await runOnce(spec, emit, false);
                }
                if (verdict) {
                    emit({ t: "verdict", verdict });
                }
            } catch (error) {
                const message =
                    error instanceof Anthropic.APIError
                        ? `Line failure ${error.status}: ${error.message}`
                        : error instanceof Error
                          ? error.message
                          : "Line failure.";
                emit({ t: "error", message });
            } finally {
                controller.close();
            }
        },
    });
}
