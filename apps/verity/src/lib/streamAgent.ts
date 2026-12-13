"use client";

import type { AgentEvent, AgentId, Intercept, Verdict } from "./types";

/** Calls one analyst and feeds its NDJSON stream to the handlers. Resolves with the verdict, or null. */
export async function streamAgent(
    agent: AgentId,
    intercept: Intercept,
    prior: Partial<Record<AgentId, Verdict>>,
    on: { log: (text: string) => void; error: (message: string) => void },
    signal: AbortSignal,
): Promise<Verdict | null> {
    const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent, intercept, prior }),
        signal,
    });

    if (!res.ok || !res.body) {
        on.error(`Line failure ${res.status}.`);
        return null;
    }

    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    let verdict: Verdict | null = null;

    for (;;) {
        const { value, done } = await reader.read();
        if (done) {
            break;
        }
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
            if (!line.trim()) {
                continue;
            }
            const event = JSON.parse(line) as AgentEvent;
            if (event.t === "log") {
                on.log(event.text);
            } else if (event.t === "verdict") {
                verdict = event.verdict;
            } else if (event.t === "error") {
                on.error(event.message);
            }
        }
    }

    return verdict;
}
