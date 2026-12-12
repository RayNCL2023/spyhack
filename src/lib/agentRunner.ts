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
- Write your working as 4 to 8 log lines. Each line starts with "> ", is under 110 characters, and cites something concrete. Clipped field-report style, plain English, no markdown.
- Then write exactly one verdict block and nothing after it:
<verdict>{"assessment":"FORGERY|AUTHENTIC|INCONCLUSIVE","yardstick":"<term>","confidence":"LOW|MEDIUM|HIGH","evidence":["<short point>", "..."],"spoken":"<one sentence, max 22 words, said aloud in character>"}</verdict>
- "assessment": FORGERY means the claim is ${PROJECT.hostile}; AUTHENTIC means it is true and genuine; INCONCLUSIVE means the record cannot settle it.
- "yardstick" is the probability that the claim is ${PROJECT.hostile}, using exactly one of the UK intelligence probability terms: ${TERMS}.
- "confidence" is how much you trust your own evidence base, separate from the probability.
- "evidence" holds 2 to 5 short points, strongest first.`;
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

function parseVerdict(text: string): Verdict {
    const match = text.match(/<verdict>([\s\S]*?)<\/verdict>/);
    const fallback: Verdict = {
        assessment: "INCONCLUSIVE",
        yardstick: "REALISTIC POSSIBILITY",
        confidence: "LOW",
        evidence: ["Analyst report could not be read."],
        spoken: "Report garbled in transmission. Treat my assessment as void.",
    };
    if (!match) {
        return fallback;
    }
    try {
        const parsed = VerdictSchema.safeParse(JSON.parse(match[1]));
        return parsed.success ? (parsed.data as Verdict) : fallback;
    } catch {
        return fallback;
    }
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
                    toolInputs.set(event.index, "");
                }
                if (event.content_block.type === "web_search_tool_result") {
                    const content = event.content_block.content;
                    const count = Array.isArray(content) ? content.length : 0;
                    emit({ t: "log", text: `\n> ARCHIVE RETURNED ${count} RECORD(S)\n` });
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
                    }
                }
            }

            if (event.type === "content_block_stop" && toolInputs.has(event.index)) {
                try {
                    const input = JSON.parse(toolInputs.get(event.index) || "{}") as { query?: string };
                    if (input.query) {
                        emit({ t: "log", text: `\n> QUERYING ARCHIVE: "${input.query}"\n` });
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
