"use client";

import type { StagePayload } from "./stages";
import type { StageEvent, StageId } from "./types";

/** Runs one stage of the cycle and feeds its NDJSON stream to the handlers. Resolves with the result. */
export async function streamStage<T>(
    stage: StageId,
    payload: StagePayload,
    onLog: (text: string) => void,
    signal: AbortSignal,
): Promise<T> {
    const res = await fetch("/api/stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage, payload }),
        signal,
    });

    if (!res.ok || !res.body) {
        throw new Error(`Line failure ${res.status}.`);
    }

    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";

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
            const event = JSON.parse(line) as StageEvent;
            if (event.t === "log") {
                onLog(event.text);
            } else if (event.t === "result") {
                return event.result as T;
            } else {
                throw new Error(event.message);
            }
        }
    }

    throw new Error("The line closed before a result arrived.");
}
