"use client";

import { useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";
import DitherPortrait from "@/components/(desk)/DitherPortrait";
import YardstickBar from "@/components/(desk)/YardstickBar";
import PillBase from "@engine/components/PillBase";
import type { AgentMeta } from "@/lib/agentsMeta";
import type { Line } from "@engine/lib/audio";
import { bandMid } from "@/lib/desk";
import type { Verdict } from "@/lib/types";

export type AgentStatus = "standby" | "waiting" | "working" | "reported" | "failed";

export type AgentState = {
    status: AgentStatus;
    log: string;
    verdict?: Verdict;
    error?: string;
};

const STATUS_TEXT: Record<AgentStatus, string> = {
    standby: "Standing by",
    waiting: "Awaiting desk reports",
    working: "Analysing",
    reported: "Reported",
    failed: "Line down",
};

const ASSESSMENT: Record<Verdict["assessment"], string> = {
    FORGERY: "FORGERY",
    AUTHENTIC: "AUTHENTIC",
    INCONCLUSIVE: "INCONCLUSIVE",
};

/** Reveals a line in step with its audio, keeping the full line's space so nothing jumps. */
function Typed({ text, durationMs }: { text: string; durationMs: number }) {
    const [shown, setShown] = useState(0);

    useEffect(() => {
        const start = performance.now();
        let raf = 0;
        const step = () => {
            const progress = durationMs ? Math.min(1, (performance.now() - start) / (durationMs * 0.9)) : 1;
            setShown(Math.ceil(text.length * progress));
            if (progress < 1) {
                raf = requestAnimationFrame(step);
            }
        };
        step();
        return () => cancelAnimationFrame(raf);
    }, [text, durationMs]);

    return (
        <>
            {text.slice(0, shown)}
            <span className="opacity-0">{text.slice(shown)}</span>
        </>
    );
}

/** The most recent finding in the agent's notes, for a live one-line status while it works. */
function latestFinding(log: string) {
    const lines = log
        .split("\n")
        .map((l) => l.replace(/^>\s*/, "").trim())
        .filter(Boolean);
    return lines.at(-1) ?? "";
}

export default function ({
    agent,
    state,
    line,
    held,
    onOpen,
}: {
    agent: AgentMeta;
    state: AgentState;
    /** Set while this agent holds the radio line. */
    line: Line | null;
    /** The report is in but the agent is still waiting for its turn to speak. */
    held: boolean;
    onOpen: () => void;
}) {
    const v = state.verdict;
    const hostile = v?.assessment === "FORGERY";
    const speaking = Boolean(line);

    let subtitle: React.ReactNode = <span className="text-dim">Standing by.</span>;
    if (state.status === "waiting") {
        subtitle = <span className="text-dim">Waiting for the other reports.</span>;
    } else if (state.status === "working") {
        const finding = latestFinding(state.log);
        subtitle = (
            <span className="text-dim">
                {finding || "Opening the file"}
                <span className="animate-pulse">_</span>
            </span>
        );
    } else if (state.status === "failed") {
        subtitle = <span className="text-ink">{state.error ?? "Line down."}</span>;
    } else if (v && held) {
        subtitle = <span className="text-dim">Report filed. Waiting for the line.</span>;
    } else if (v) {
        subtitle = (
            <q className="glow">
                {line ? <Typed text={v.spoken} durationMs={line.durationMs} /> : v.spoken}
            </q>
        );
    }

    return (
        <article
            aria-busy={state.status === "working"}
            className={twMerge(
                "group relative flex flex-col gap-[.75rem] p-[1rem] border-[1px] border-burn transition-colors hover:border-dim has-[button:focus-visible]:border-phosphor",
                state.status === "working" && "border-dim",
                speaking && "border-phosphor hover:border-phosphor",
            )}
        >
            {/* The whole card opens the full report */}
            <button
                type="button"
                onClick={onOpen}
                aria-label={`${agent.codename}: open the full report`}
                className="absolute inset-0 z-[1] cursor-pointer outline-none"
            />
            <div className="flex flex-row items-center gap-[1rem]">
                <DitherPortrait
                    src={agent.portrait}
                    codename={agent.codename}
                    active={state.status === "working" || speaking}
                    className="w-[6.5rem] shrink-0"
                />
                <div className="flex flex-col gap-[.4rem] min-w-0">
                    <h2 className="font-type text-[1.75rem] leading-none glow">{agent.codename}</h2>
                    <p className="text-[.875rem] text-dim">{agent.discipline.toLowerCase()}</p>
                    <PillBase className={twMerge("self-start", (state.status === "working" || speaking) && "text-phosphor")}>
                        {speaking ? "On air" : STATUS_TEXT[state.status]}
                    </PillBase>
                </div>
            </div>

            <p className="min-h-[6rem] text-[1rem] leading-relaxed line-clamp-4">{subtitle}</p>

            {v && (
                <div className="flex flex-col gap-[.4rem] border-t-[1px] border-burn pt-[.6rem]">
                    <div className="flex flex-row flex-wrap items-baseline justify-between gap-[.5rem]">
                        <span className={twMerge("font-type text-[1.2rem] tracking-[.06em]", hostile ? "text-ink" : "glow")}>
                            {ASSESSMENT[v.assessment]}
                        </span>
                        <span className="text-[.8125rem] text-dim group-hover:text-phosphor">Full report</span>
                    </div>
                    <YardstickBar score={bandMid(v.yardstick)} compact />
                </div>
            )}
        </article>
    );
}
