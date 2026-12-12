"use client";

import { useState } from "react";
import { twMerge } from "tailwind-merge";
import ButtonBase from "@/components/(buttons)/ButtonBase";
import { CREDIBILITY, RELIABILITY, type Source } from "@/lib/types";

const SELECT = "bg-void border-[1px] border-burn px-[.35rem] py-[.25rem] text-[.875rem] focus:border-phosphor outline-none";

/** Processing: the analyst reviews, re-grades and selects sources before analysis. */
export default function ({
    sources,
    gaps,
    onChange,
    onAdd,
    adding,
}: {
    sources: Source[];
    gaps: string[];
    onChange: (id: string, change: Partial<Source>) => void;
    onAdd: (form: FormData) => void;
    adding: boolean;
}) {
    const [text, setText] = useState("");

    return (
        <div className="flex flex-col gap-[1.25rem]">
            <p className="text-dim text-[.875rem] max-w-[60rem]">
                Each source is graded on the Admiralty system: a letter for how reliable the source is, a number for how credible this piece of information is. Change any grade you disagree with and untick anything that shouldn't be weighed.
            </p>

            <div className="overflow-x-auto scroll-quiet">
                <table className="w-full min-w-[44rem] text-[.875rem] border-collapse">
                    <thead>
                        <tr className="text-left text-dim border-b-[1px] border-burn">
                            <th className="py-[.5rem] pr-[.75rem] font-normal">Use</th>
                            <th className="py-[.5rem] pr-[.75rem] font-normal">Ref</th>
                            <th className="py-[.5rem] pr-[.75rem] font-normal">Source</th>
                            <th className="py-[.5rem] pr-[.75rem] font-normal">Reliability</th>
                            <th className="py-[.5rem] font-normal">Credibility</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sources.map((s) => (
                            <tr key={s.id} className={twMerge("align-top border-b-[1px] border-burn", s.included === false && "opacity-40")}>
                                <td className="py-[.75rem] pr-[.75rem]">
                                    <input
                                        type="checkbox"
                                        checked={s.included !== false}
                                        onChange={(e) => onChange(s.id, { included: e.target.checked })}
                                        aria-label={`Use ${s.id} in analysis`}
                                        className="w-[1.1rem] h-[1.1rem] accent-[var(--color-phosphor)]"
                                    />
                                </td>
                                <td className="py-[.75rem] pr-[.75rem] font-type text-[1.05rem] glow">{s.id}</td>
                                <td className="py-[.75rem] pr-[.75rem] max-w-[34rem]">
                                    <div className="flex flex-col gap-[.25rem]">
                                        {s.url ? (
                                            <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-dim underline-offset-[.2rem] hover:decoration-phosphor">
                                                {s.title}
                                            </a>
                                        ) : (
                                            <span>{s.title}</span>
                                        )}
                                        <span className="text-dim text-[.8125rem]">
                                            {[s.publisher, s.date, s.analystAdded ? "added by you" : null].filter(Boolean).join(" · ")}
                                        </span>
                                        <span className="leading-relaxed">{s.summary}</span>
                                        <span className="text-dim text-[.8125rem] italic">{s.gradeReason}</span>
                                    </div>
                                </td>
                                <td className="py-[.75rem] pr-[.75rem]">
                                    <select value={s.reliability} onChange={(e) => onChange(s.id, { reliability: e.target.value as Source["reliability"] })} className={SELECT} aria-label={`Reliability of ${s.id}`}>
                                        {Object.entries(RELIABILITY).map(([k, v]) => (
                                            <option key={k} value={k}>{`${k}: ${v}`}</option>
                                        ))}
                                    </select>
                                </td>
                                <td className="py-[.75rem]">
                                    <select value={s.credibility} onChange={(e) => onChange(s.id, { credibility: e.target.value as Source["credibility"] })} className={SELECT} aria-label={`Credibility of ${s.id}`}>
                                        {Object.entries(CREDIBILITY).map(([k, v]) => (
                                            <option key={k} value={k}>{`${k}: ${v}`}</option>
                                        ))}
                                    </select>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {gaps.length > 0 && (
                <div className="flex flex-col gap-[.35rem]">
                    <h3 className="font-type text-[1.1rem] glow">Collection gaps</h3>
                    <ul className="flex flex-col gap-[.2rem] text-[.875rem] text-dim">
                        {gaps.map((g) => (
                            <li key={g}>{`> ${g}`}</li>
                        ))}
                    </ul>
                </div>
            )}

            <form
                className="flex flex-col gap-[.5rem] border-t-[1px] border-burn pt-[1rem]"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!text.trim()) {
                        return;
                    }
                    const form = new FormData();
                    form.append("text", text);
                    onAdd(form);
                    setText("");
                }}
            >
                <h3 className="font-type text-[1.1rem] glow">Add your own material</h3>
                <p className="text-dim text-[.8125rem]">Paste a report, message or notes, or upload a screenshot or voice note. It enters the register as reliability F until you grade it.</p>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className="scroll-quiet bg-transparent border-[1px] border-burn p-[.75rem] text-[1rem] focus:border-phosphor outline-none" aria-label="Your own material" />
                <div className="flex flex-row flex-wrap gap-[.5rem]">
                    <ButtonBase type="submit" disabled={adding || !text.trim()} className="hover:bg-phosphor hover:text-void">
                        {adding ? "Filing…" : "File text"}
                    </ButtonBase>
                    <label className={twMerge("flex items-center min-h-[2.75rem] px-[1rem] border-[1px] border-burn uppercase tracking-[.08em] cursor-pointer hover:border-dim", adding && "pointer-events-none opacity-40")}>
                        Upload file
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,audio/*,.eml,.txt"
                            className="sr-only"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) {
                                    return;
                                }
                                const form = new FormData();
                                form.append("file", file);
                                onAdd(form);
                                e.target.value = "";
                            }}
                        />
                    </label>
                </div>
            </form>
        </div>
    );
}
