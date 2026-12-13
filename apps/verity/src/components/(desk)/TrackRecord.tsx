"use client";

import { useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";
import ButtonBase from "@/components/(buttons)/ButtonBase";
import { AGENT_BY_ID } from "@/lib/agentsMeta";
import type { AgentId } from "@/lib/types";

type Record = {
    ranAt: string;
    model: string;
    summary: { n: number; hostile: number; genuine: number; correct: number; falseAlarms: number; missed: number; referred: number; deskBrier: number | null };
    agents: { id: AgentId; n: number; correct: number; inconclusive: number; brier: number | null }[];
    calibration: { term: string; lo: number; hi: number; n: number; hostile: number }[];
    cost: { usd: number; input: number; output: number; searches: number };
    cases: { id: string; title: string; truth: "hostile" | "genuine"; deskScore: number | null; call: string; injection: boolean }[];
};

function Stat({ value, label, alarm }: { value: string; label: string; alarm?: boolean }) {
    return (
        <div className="flex flex-col gap-[.2rem] border-[1px] border-burn p-[.9rem]">
            <span className={twMerge("font-type text-[2.25rem] leading-none", alarm ? "text-ink" : "glow")}>{value}</span>
            <span className="text-dim text-[.875rem]">{label}</span>
        </div>
    );
}

/** How the desk scored on the labelled test set: accuracy, false alarms and whether its probabilities can be trusted. */
export default function ({ onClose }: { onClose: () => void }) {
    const [record, setRecord] = useState<Record | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        fetch("/track-record.json", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : Promise.reject()))
            .then(setRecord)
            .catch(() => setFailed(true));
    }, []);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const s = record?.summary;

    return (
        <div className="absolute inset-0 z-20 flex flex-col gap-[1.5rem] p-[1.5rem] md:p-[2.5rem] bg-void/95 overflow-y-auto scroll-quiet" role="dialog" aria-label="Track record">
            <div className="flex flex-row items-center justify-between gap-[1rem]">
                <h2 className="font-type text-[2rem] glow">Track record</h2>
                <ButtonBase onClick={onClose} autoFocus>
                    Close
                </ButtonBase>
            </div>

            {failed && <p>No track record yet. Run <code>bun run eval</code> to score the bureau.</p>}

            {record && s && (
                <>
                    <p className="max-w-[48rem] leading-relaxed">
                        The full bureau, all four analysts, was run on {s.n} labelled claims: {s.hostile} false or misleading and {s.genuine} true,
                        written as the posts and forwards people actually share. Scored{" "}
                        {new Date(record.ranAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.
                    </p>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-[.75rem]">
                        <Stat value={`${s.correct}/${s.n}`} label="called correctly" />
                        <Stat value={String(s.falseAlarms)} label="true claims called false" alarm={s.falseAlarms > 0} />
                        <Stat value={String(s.missed)} label="false claims missed" alarm={s.missed > 0} />
                        <Stat value={String(s.referred)} label="too close to call, sent to a human" />
                    </div>

                    <section className="flex flex-col gap-[.75rem]">
                        <h3 className="font-type text-[1.35rem] glow">Can the probabilities be trusted?</h3>
                        <p className="text-dim max-w-[48rem] leading-relaxed">
                            Each analyst gives a probability in the words of the UK intelligence yardstick. If those words mean anything, a claim called
                            &ldquo;highly likely&rdquo; false should turn out false 80 to 90% of the time. The bracket shows the band the word promises;
                            the bar shows how often it was right. Every analyst's forecast on every case counts, so there are{" "}
                            {record.calibration.reduce((n, c) => n + c.n, 0)} here.
                        </p>
                        <ul className="flex flex-col gap-[.5rem]">
                            {record.calibration
                                .filter((c) => c.n > 0)
                                .map((c) => {
                                    const rate = Math.round((c.hostile / c.n) * 100);
                                    return (
                                        <li key={c.term} className="grid grid-cols-[11rem_1fr_7rem] items-center gap-[1rem] text-[.875rem]">
                                            <span>{c.term.toLowerCase()}</span>
                                            <span className="relative h-[.9rem] border-[1px] border-burn">
                                                <span className="absolute inset-y-0 border-x-[1px] border-dim" style={{ left: `${c.lo}%`, width: `${Math.max(c.hi - c.lo, 1)}%` }} />
                                                <span className="absolute inset-y-[.2rem] left-0 bg-phosphor" style={{ width: `${rate}%` }} />
                                            </span>
                                            <span className="text-dim tabular-nums">
                                                {c.hostile}/{c.n} false
                                            </span>
                                        </li>
                                    );
                                })}
                        </ul>
                        {s.deskBrier !== null && (
                            <p className="text-dim text-[.875rem] max-w-[48rem]">
                                Desk Brier score {s.deskBrier.toFixed(3)}. The Brier score measures probability forecasts: 0 is perfect, 0.25 is what you get
                                by always saying fifty-fifty.
                            </p>
                        )}
                    </section>

                    <section className="flex flex-col gap-[.5rem]">
                        <h3 className="font-type text-[1.35rem] glow">Each analyst alone</h3>
                        <table className="w-full max-w-[40rem] text-[.875rem] border-collapse">
                            <thead>
                                <tr className="text-dim text-left">
                                    <th className="font-normal py-[.25rem]">Analyst</th>
                                    <th className="font-normal">Correct</th>
                                    <th className="font-normal">Unsure (not counted as correct)</th>
                                    <th className="font-normal">Brier</th>
                                </tr>
                            </thead>
                            <tbody>
                                {record.agents.map((a) => (
                                    <tr key={a.id} className="border-t-[1px] border-burn">
                                        <td className="py-[.3rem]">{AGENT_BY_ID[a.id].codename}</td>
                                        <td className="tabular-nums">
                                            {a.correct}/{a.n}
                                        </td>
                                        <td className="tabular-nums">{a.inconclusive}</td>
                                        <td className="tabular-nums">{a.brier?.toFixed(3) ?? "-"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <p className="text-dim text-[.875rem] max-w-[48rem]">
                            No single analyst gets everything; the bureau combines them. ECHO only reads the wording, so a calmly written myth can slip
                            past it; that is why LANTERN checks the facts.
                        </p>
                    </section>

                    <section className="flex flex-col gap-[.25rem]">
                        <h3 className="font-type text-[1.35rem] glow">The cases</h3>
                        <ol className="flex flex-col">
                            {record.cases.map((c) => (
                                <li key={c.id} className="grid grid-cols-[1fr_5rem_10rem] gap-[1rem] py-[.4rem] border-b-[1px] border-burn text-[.875rem]">
                                    <span>
                                        {c.title}
                                        {c.injection && <span className="text-ink"> · tried to brief the AI</span>}
                                    </span>
                                    <span className="text-dim">{c.truth === "hostile" ? "false" : "true"}</span>
                                    <span className={twMerge("tabular-nums", c.call !== c.truth && "text-ink")}>
                                        {c.call === c.truth ? "correct" : c.call === "referred" ? "referred" : "wrong"}
                                        <span className="text-dim"> · desk said {c.deskScore}% false</span>
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </section>

                    <p className="text-dim text-[.875rem] max-w-[48rem] leading-relaxed border-l-[1px] border-burn pl-[.75rem]">
                        Read this honestly: these are {s.n} claims chosen for this project, with labels from the established public record. They show the
                        bureau works end to end and that its probability words carry meaning. They do not prove it scores{" "}
                        {Math.round((s.correct / s.n) * 100)}% on what circulates online; that needs a large, independent set of fact-checked claims. Re-run with <code>bun run eval</code>. This run cost ${record.cost.usd.toFixed(2)} on{" "}
                        {record.model}.
                    </p>
                </>
            )}
        </div>
    );
}
