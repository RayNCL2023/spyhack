"use client";

import { useEffect } from "react";
import { twMerge } from "tailwind-merge";
import ButtonBase from "@/components/(buttons)/ButtonBase";
import type { AgentState } from "@/components/(desk)/AgentCard";
import DitherPortrait from "@/components/(desk)/DitherPortrait";
import YardstickBar from "@/components/(desk)/YardstickBar";
import type { AgentMeta } from "@/lib/agentsMeta";
import { bandMid } from "@/lib/desk";
import { ASSESSMENT_LABEL } from "@/lib/project";

/** An agent's full report: every working note, the evidence behind the verdict, and what was said on air. */
export default function ({ agent, state, onClose }: { agent: AgentMeta; state: AgentState; onClose: () => void }) {
    const v = state.verdict;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                onClose();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`${agent.codename} full report`}
            onClick={onClose}
            className="absolute inset-0 z-[40] flex items-center justify-center bg-void/85 p-[1rem] md:p-[2rem]"
        >
            <article
                onClick={(e) => e.stopPropagation()}
                className="scroll-quiet flex flex-col gap-[1.25rem] w-full max-w-[46rem] max-h-full overflow-y-auto bg-void border-[1px] border-dim p-[1.25rem] md:p-[1.75rem]"
            >
                <header className="flex flex-row items-start gap-[1rem]">
                    <DitherPortrait src={agent.portrait} codename={agent.codename} active={state.status === "working"} className="w-[7rem] shrink-0" />
                    <div className="flex flex-col gap-[.35rem] flex-1 min-w-0">
                        <h2 className="font-type text-[2rem] leading-none glow">{agent.codename}</h2>
                        <p className="text-dim">{agent.discipline.toLowerCase()}</p>
                        <p className="text-dim text-[.875rem] leading-snug">{agent.method}</p>
                    </div>
                    <ButtonBase autoFocus onClick={onClose} className="text-[.8125rem]">
                        Close
                    </ButtonBase>
                </header>

                {v && (
                    <section className="flex flex-col gap-[.5rem]">
                        <div className="flex flex-row flex-wrap items-baseline justify-between gap-[.5rem]">
                            <span className={twMerge("font-type text-[1.5rem] tracking-[.06em]", v.assessment === "FORGERY" ? "text-ink" : "glow")}>
                                {ASSESSMENT_LABEL[v.assessment]}
                            </span>
                            <span className="text-dim text-[.875rem]">
                                {v.yardstick.toLowerCase()} false, {v.confidence.toLowerCase()} confidence
                            </span>
                        </div>
                        <YardstickBar score={bandMid(v.yardstick)} />
                        <q className="glow text-[1.05rem] leading-relaxed">{v.spoken}</q>
                    </section>
                )}

                {v && v.evidence.length > 0 && (
                    <section className="flex flex-col gap-[.4rem]">
                        <h3 className="font-type text-[1.15rem] glow">Evidence</h3>
                        <ol className="flex flex-col gap-[.3rem] leading-relaxed">
                            {v.evidence.map((e, i) => (
                                <li key={e} className="grid grid-cols-[1.5rem_1fr]">
                                    <span className="text-dim tabular-nums">{i + 1}.</span>
                                    <span>{e}</span>
                                </li>
                            ))}
                        </ol>
                    </section>
                )}

                <section className="flex flex-col gap-[.4rem] border-t-[1px] border-burn pt-[1rem]">
                    <h3 className="font-type text-[1.15rem] glow">Working notes</h3>
                    <pre className="whitespace-pre-wrap break-words text-[.9375rem] leading-relaxed">
                        {state.log.trim() || "No notes yet."}
                        {state.error && <span className="text-ink">{`\n> ${state.error}`}</span>}
                    </pre>
                </section>
            </article>
        </div>
    );
}
