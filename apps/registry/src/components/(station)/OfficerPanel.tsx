"use client";

import { useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";
import DitherPortrait from "@/components/(station)/DitherPortrait";
import PillBase from "@engine/components/PillBase";
import type { Officer } from "@/lib/officers";

export type OfficerState = { status: "idle" | "working" | "done" | "failed"; log: string; error?: string };

const STATUS = { idle: "Standing by", working: "On task", done: "Reported", failed: "Line down" };

export default function ({
    officer,
    state,
    speaking,
}: {
    officer: Officer;
    state: OfficerState;
    speaking: boolean;
}) {
    const logRef = useRef<HTMLPreElement>(null);

    useEffect(() => {
        logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
    }, [state.log]);

    return (
        <aside className={twMerge("flex flex-col gap-[1rem] p-[1rem] border-[1px] border-burn min-h-0", (state.status === "working" || speaking) && "border-dim")}>
            <header className="flex flex-row gap-[1rem]">
                <DitherPortrait src={officer.portrait} codename={officer.codename} active={state.status === "working" || speaking} className="w-[6rem] shrink-0" />
                <div className="flex flex-col gap-[.4rem] min-w-0">
                    <h2 className="font-type text-[1.6rem] leading-none glow">{officer.codename}</h2>
                    <p className="text-[.8125rem] text-dim leading-snug">{officer.role}</p>
                    <PillBase className={twMerge("self-start", state.status === "working" && "text-phosphor")}>
                        {speaking ? "On air" : STATUS[state.status]}
                    </PillBase>
                </div>
            </header>
            <pre ref={logRef} className="scroll-quiet flex-1 min-h-[10rem] max-h-[28rem] overflow-y-auto whitespace-pre-wrap break-words text-[.875rem] leading-relaxed glow">
                {state.log.trim()}
                {state.status === "working" && <span className="animate-pulse">█</span>}
                {state.error && <span className="text-ink">{`\n> ${state.error}`}</span>}
            </pre>
        </aside>
    );
}
