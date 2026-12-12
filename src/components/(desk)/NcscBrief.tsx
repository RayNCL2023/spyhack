"use client";

import { useState } from "react";
import ButtonBase from "@/components/(buttons)/ButtonBase";

export type Problem = { code: string; question: string; answer: string };

const SOURCE = "https://www.ncsc.gov.uk/collection/problem-book";

/** Which NCSC research problem book questions this desk answers, one click from the header. */
export default function ({ challenge, problems }: { challenge: string; problems: Problem[] }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <ButtonBase onClick={() => setOpen(true)} className="text-[.8125rem]">
                NCSC problem
            </ButtonBase>
            {open && (
                <div
                    role="dialog"
                    aria-label="NCSC problems addressed"
                    onClick={() => setOpen(false)}
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-void/85 p-[1rem] md:p-[2rem]"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex flex-col gap-[1rem] w-full max-w-[44rem] max-h-full overflow-y-auto bg-void border-[1px] border-dim p-[1.25rem] md:p-[1.75rem]"
                    >
                        <div className="flex flex-row items-start justify-between gap-[1rem]">
                            <div className="flex flex-col gap-[.25rem]">
                                <p className="text-dim text-[.875rem]">NCSC research problem book · {challenge}</p>
                                <h2 className="text-[1.25rem] text-balance">What this desk is answering</h2>
                            </div>
                            <ButtonBase onClick={() => setOpen(false)} className="text-[.8125rem]">
                                Close
                            </ButtonBase>
                        </div>
                        {problems.map((p) => (
                            <div key={p.code} className="flex flex-col gap-[.35rem] border-t-[1px] border-dim pt-[.85rem]">
                                <p className="text-[1rem]">
                                    {p.code}: {p.question}
                                </p>
                                <p className="text-dim text-[.9375rem] leading-relaxed">{p.answer}</p>
                            </div>
                        ))}
                        <a href={SOURCE} target="_blank" rel="noreferrer" className="text-dim text-[.875rem] underline">
                            ncsc.gov.uk/collection/problem-book
                        </a>
                    </div>
                </div>
            )}
        </>
    );
}
