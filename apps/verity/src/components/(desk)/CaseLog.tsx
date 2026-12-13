"use client";

import ButtonBase from "@/components/(buttons)/ButtonBase";
import { DECISION_LABEL } from "@/lib/project";
import type { CaseFile } from "@/lib/types";

export default function ({ cases, onClose }: { cases: CaseFile[]; onClose: () => void }) {
    const overruled = cases.filter((c) => c.overruled).length;

    return (
        <div className="absolute inset-0 z-20 flex flex-col gap-[1.25rem] p-[1.5rem] md:p-[2.5rem] bg-void/95 overflow-y-auto scroll-quiet" role="dialog" aria-label="Case files">
            <div className="flex flex-row items-center justify-between gap-[1rem]">
                <h2 className="font-type text-[2rem] glow">Case files</h2>
                <ButtonBase onClick={onClose} autoFocus>
                    Close
                </ButtonBase>
            </div>
            <p className="text-dim text-[.875rem]">
                {cases.length} case{cases.length === 1 ? "" : "s"} filed on this terminal. The analyst overruled the bureau {overruled} time{overruled === 1 ? "" : "s"}. Overrules are where the bureau learns.
            </p>
            {cases.length === 0 && <p>No cases yet. Drop an intercept to open one.</p>}
            <ol className="flex flex-col">
                {cases.map((c) => (
                    <li key={c.id} className="grid grid-cols-1 md:grid-cols-[9rem_8rem_1fr] gap-[.25rem] md:gap-[1rem] py-[.75rem] border-b-[1px] border-burn text-[.875rem]">
                        <span className="text-dim">{new Date(c.openedAt).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}</span>
                        <span className={c.decision === "FORGERY" ? "text-ink font-type text-[1rem]" : "font-type text-[1rem]"}>
                            {DECISION_LABEL[c.decision].toLowerCase()}
                            {c.overruled && " *"}
                        </span>
                        <span className="break-words">
                            {c.intercept.subject ?? c.intercept.body.slice(0, 90)}
                            <span className="text-dim">{` · bureau ${c.deskScore}%${c.reason ? ` · "${c.reason}"` : ""}`}</span>
                        </span>
                    </li>
                ))}
            </ol>
            {overruled > 0 && <p className="text-dim text-[.8125rem]">* Analyst overruled the bureau.</p>}
        </div>
    );
}
