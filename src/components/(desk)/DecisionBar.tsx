"use client";

import { useState } from "react";
import { twMerge } from "tailwind-merge";
import ButtonBase from "@/components/(buttons)/ButtonBase";
import YardstickBar from "@/components/(desk)/YardstickBar";
import { deskLeaning } from "@/lib/desk";
import { DECISION_LABEL } from "@/lib/project";
import type { AnalystDecision, YardstickTerm } from "@/lib/types";

const ADVICE = {
    FORGERY: "Don't share it. If you already have, a short correction helps more than deleting quietly.",
    AUTHENTIC: "It checks out against reliable sources. Share the source along with the claim.",
    UNDECIDED: "Unverified. Hold off sharing until a reliable source confirms it.",
} as const;


export default function ({
    desk,
    ready,
    reporting,
    onDecide,
}: {
    desk: { score: number; term: YardstickTerm; dissent: boolean } | null;
    /** All analysts have reported. */
    ready: boolean;
    reporting: number;
    onDecide: (decision: AnalystDecision, reason?: string) => void;
}) {
    const [pending, setPending] = useState<AnalystDecision | null>(null);
    const [reason, setReason] = useState("");

    const leaning = desk ? deskLeaning(desk.score) : "UNDECIDED";
    const overrules = (d: AnalystDecision) =>
        (d === "AUTHENTIC" && leaning === "FORGERY") || (d === "FORGERY" && leaning === "AUTHENTIC");

    const choose = (d: AnalystDecision) => {
        if (overrules(d) || d === "REFERRED") {
            setPending(d);
            return;
        }
        onDecide(d);
    };

    return (
        <section
            aria-label="Desk assessment and your decision"
            className="sticky bottom-0 z-[5] grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-[1.25rem] items-end border-t-[1px] border-burn pt-[1.25rem] pb-[.25rem] bg-void"
        >
            <div className="flex flex-col gap-[.5rem]">
                <p className="text-[.8125rem] text-dim">
                    {desk
                        ? `Bureau assessment from ${reporting} report${reporting === 1 ? "" : "s"}${desk.dissent ? ". Analysts disagree sharply" : ""}`
                        : "Bureau assessment appears as analysts report"}
                </p>
                <p className="font-type text-[1.5rem] md:text-[1.9rem] leading-tight glow text-balance">
                    {desk ? `It is ${desk.term.toLowerCase()} this claim is false or misleading.` : "Awaiting reports."}
                </p>
                <YardstickBar score={desk?.score ?? null} />
                {desk && <p className="text-[1rem] leading-snug text-pretty">{ADVICE[leaning]}</p>}
            </div>

            {pending ? (
                <form
                    className="flex flex-col gap-[.5rem] lg:w-[26rem]"
                    onSubmit={(e) => {
                        e.preventDefault();
                        onDecide(pending, reason.trim());
                        setPending(null);
                        setReason("");
                    }}
                >
                    <label htmlFor="reason" className="text-[.8125rem] text-dim">
                        {pending === "REFERRED"
                            ? "What should the next analyst check?"
                            : `You are overruling the bureau. State your grounds for ${DECISION_LABEL[pending].toLowerCase()}.`}
                    </label>
                    <input
                        id="reason"
                        autoFocus
                        required
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="bg-transparent border-[1px] border-dim px-[.75rem] py-[.6rem] text-[1rem] outline-none focus:border-phosphor"
                    />
                    <div className="flex flex-row gap-[.5rem]">
                        <ButtonBase type="submit" className="flex-1 border-phosphor hover:bg-phosphor hover:text-void">
                            File as {DECISION_LABEL[pending].toLowerCase()}
                        </ButtonBase>
                        <ButtonBase onClick={() => setPending(null)} className="text-dim">
                            Cancel
                        </ButtonBase>
                    </div>
                </form>
            ) : (
                <div className="flex flex-col gap-[.5rem]">
                    <p className={twMerge("text-[.8125rem] text-dim", ready && "glow text-[1rem] animate-pulse")}>
                        {ready ? "Your call, analyst. The desk only advises." : "You can decide now or wait for every report."}
                    </p>
                    <div className="grid grid-cols-3 gap-[.5rem]">
                        <ButtonBase
                            disabled={!desk}
                            onClick={() => choose("FORGERY")}
                            className={twMerge("font-type text-[1.1rem] border-ink text-ink hover:bg-ink hover:text-void", leaning === "FORGERY" && "bg-ink/10")}
                        >
                            False
                        </ButtonBase>
                        <ButtonBase
                            disabled={!desk}
                            onClick={() => choose("AUTHENTIC")}
                            className={twMerge("font-type text-[1.1rem] border-phosphor/60 hover:bg-phosphor hover:text-void", leaning === "AUTHENTIC" && "bg-phosphor/10")}
                        >
                            Verified
                        </ButtonBase>
                        <ButtonBase
                            disabled={!desk}
                            onClick={() => choose("REFERRED")}
                            className="font-type text-[1.1rem] text-dim hover:text-phosphor hover:border-dim"
                        >
                            Unverified
                        </ButtonBase>
                    </div>
                </div>
            )}
        </section>
    );
}
