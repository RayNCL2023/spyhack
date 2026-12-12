"use client";

import { useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";
import DitherPortrait from "@/components/(desk)/DitherPortrait";
import YardstickBar from "@/components/(desk)/YardstickBar";
import PillBase from "@/components/PillBase";
import type { AgentMeta } from "@/lib/agentsMeta";
import { bandMid } from "@/lib/desk";
import { ASSESSMENT_LABEL } from "@/lib/project";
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
    waiting: "Awaiting bureau reports",
    working: "Analysing",
    reported: "Reported",
    failed: "Line down",
};

export default function ({
    agent,
    state,
    speaking,
}: {
    agent: AgentMeta;
    state: AgentState;
    speaking: boolean;
}) {
    const logRef = useRef<HTMLPreElement>(null);

    useEffect(() => {
        logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
    }, [state.log]);

    const v = state.verdict;
    const hostile = v?.assessment === "FORGERY";

    return (
        <article
            className={twMerge(
                "flex flex-col gap-[.75rem] p-[1rem] border-[1px] border-burn min-h-0 transition-colors",
                state.status === "working" && "border-dim",
                speaking && "border-phosphor",
            )}
            aria-busy={state.status === "working"}
        >
            <header className="flex flex-row gap-[1rem]">
                <DitherPortrait
                    src={agent.portrait}
                    codename={agent.codename}
                    active={state.status === "working" || speaking}
                    className="w-[5.5rem] shrink-0"
                />
                <div className="flex flex-col gap-[.35rem] min-w-0">
                    <h2 className="font-type text-[1.6rem] leading-none glow">{agent.codename}</h2>
                    <p className="text-[.8125rem] text-dim">{agent.discipline.toLowerCase()}</p>
                    <p className="text-[.8125rem] text-dim leading-snug">{agent.method}</p>
                    <PillBase className={twMerge("self-start", state.status === "working" && "text-phosphor")}>
                        {STATUS_TEXT[state.status]}
                        {state.status === "working" && <span className="animate-pulse">_</span>}
                        {speaking && " · on air"}
                    </PillBase>
                </div>
            </header>

            <pre
                ref={logRef}
                className="scroll-quiet flex-1 min-h-[6rem] max-h-[12rem] overflow-y-auto whitespace-pre-wrap break-words text-[.875rem] leading-relaxed glow"
            >
                {state.log.trim()}
                {state.status === "working" && <span className="animate-pulse">█</span>}
                {state.error && <span className="text-ink">{`\n> ${state.error}`}</span>}
            </pre>

            {v && (
                <footer className="flex flex-col gap-[.5rem] border-t-[1px] border-burn pt-[.75rem]">
                    <div className="flex flex-row flex-wrap items-baseline justify-between gap-[.5rem]">
                        <span
                            className={twMerge(
                                "font-type text-[1.25rem] tracking-[.06em]",
                                hostile ? "text-ink" : "glow",
                            )}
                        >
                            {ASSESSMENT_LABEL[v.assessment]}
                        </span>
                        <span className="text-[.8125rem] text-dim">
                            {v.yardstick.toLowerCase()} false · {v.confidence.toLowerCase()} confidence
                        </span>
                    </div>
                    <YardstickBar score={bandMid(v.yardstick)} compact />
                </footer>
            )}
        </article>
    );
}
