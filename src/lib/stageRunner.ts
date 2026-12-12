import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { claude, FALLBACK, MODEL } from "./claude";
import type { StageEvent } from "./types";

export type StageSpec<T extends z.ZodType> = {
    codename: string;
    effort: "low" | "medium" | "high";
    webSearch?: boolean;
    brief: string;
    input: string;
    schema: T;
    /** Plain-text description of the JSON shape, shown to the model. */
    shape: string;
};

function systemPrompt(spec: StageSpec<z.ZodType>) {
    return `You are ${spec.codename}, an officer at an intelligence station styled after a Cold War registry. The work is real: helping a person answer a question through the intelligence cycle (direction, collection, processing, analysis, dissemination). Your work is shown live on screen.

${spec.brief}

Rules:
- Use UK intelligence practice: Admiralty source grading, analysis of competing hypotheses, and the UK probability yardstick ("remote chance", "highly unlikely", "unlikely", "realistic possibility", "likely", "highly likely", "almost certain") kept separate from analytic confidence.
- Never invent sources, quotes, URLs or facts. If you don't know, say so.
- First write your working as 4 to 10 log lines. Each starts with "> ", is under 110 characters, plain English, no markdown.
- Then write exactly one <result>JSON</result> block and nothing after it. The JSON shape:
${spec.shape}`;
}

function visiblePart(text: string) {
    const cut = text.indexOf("<result");
    if (cut >= 0) {
        return text.slice(0, cut);
    }
    for (let k = Math.min(7, text.length); k > 0; k--) {
        if ("<result".startsWith(text.slice(-k))) {
            return text.slice(0, -k);
        }
    }
    return text;
}

type Emit = (event: StageEvent) => void;

async function runOnce(spec: StageSpec<z.ZodType>, emit: Emit, useSearch: boolean) {
    const tools: Anthropic.Beta.BetaToolUnion[] = useSearch
        ? [{ type: "web_search_20260318", name: "web_search", max_uses: 6 }]
        : [];
    const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: spec.input }];
    let fullText = "";
    let shown = 0;

    for (let round = 0; round < 5; round++) {
        const stream = claude().beta.messages.stream({
            model: MODEL,
            max_tokens: 32000,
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
                    emit({ t: "log", text: `\n> ${Array.isArray(content) ? content.length : 0} RECORD(S) RETURNED\n` });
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
                        emit({ t: "log", text: `\n> SEARCHING: "${input.query}"\n` });
                    }
                } catch {
                    // Partial input: nothing to show.
                }
                toolInputs.delete(event.index);
            }
        }

        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
            throw new Error("The officer declined this tasking.");
        }
        if (final.stop_reason !== "pause_turn") {
            break;
        }
        messages.push({ role: "assistant", content: final.content });
    }

    const match = fullText.match(/<result>([\s\S]*?)<\/result>/);
    if (!match) {
        throw new Error("No result came back. Run the stage again.");
    }
    const parsed = spec.schema.safeParse(JSON.parse(match[1]));
    if (!parsed.success) {
        throw new Error("The result was malformed. Run the stage again.");
    }
    return parsed.data;
}

export function runStage(spec: StageSpec<z.ZodType>) {
    const encoder = new TextEncoder();
    return new ReadableStream<Uint8Array>({
        async start(controller) {
            const emit: Emit = (event) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
            try {
                let result: unknown;
                try {
                    result = await runOnce(spec, emit, Boolean(spec.webSearch));
                } catch (error) {
                    if (!spec.webSearch || !(error instanceof Anthropic.BadRequestError)) {
                        throw error;
                    }
                    emit({ t: "log", text: "> SEARCH LINE DOWN. WORKING FROM MEMORY.\n" });
                    result = await runOnce(spec, emit, false);
                }
                emit({ t: "result", result });
            } catch (error) {
                emit({
                    t: "error",
                    message:
                        error instanceof Anthropic.APIError
                            ? `Line failure ${error.status}: ${error.message}`
                            : error instanceof Error
                              ? error.message
                              : "Line failure.",
                });
            } finally {
                controller.close();
            }
        },
    });
}
