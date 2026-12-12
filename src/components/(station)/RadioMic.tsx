"use client";

import { useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";
import ButtonBase from "@/components/(buttons)/ButtonBase";
import { usePushToTalk } from "@/lib/pushToTalk";

/**
 * The radio handset: hold to talk to the desk. Shows what it heard and what it did about it.
 * onCommand acts on the words and returns a short acknowledgement to display.
 */
export default function ({ onCommand, enabled = true }: { onCommand: (said: string) => string; enabled?: boolean }) {
    const [last, setLast] = useState<{ said: string; reply: string } | null>(null);
    const radio = usePushToTalk((said) => {
        const reply = onCommand(said);
        setLast({ said, reply });
    }, enabled);

    useEffect(() => {
        if (!last) {
            return;
        }
        const t = setTimeout(() => setLast(null), 6000);
        return () => clearTimeout(t);
    }, [last]);

    const listening = radio.state === "listening";
    const showing = radio.state !== "idle" || last || radio.error;

    return (
        <>
            <ButtonBase
                onPointerDown={(e) => {
                    e.preventDefault();
                    void radio.start();
                }}
                onPointerUp={radio.stop}
                onPointerLeave={radio.stop}
                onContextMenu={(e) => e.preventDefault()}
                aria-pressed={listening}
                title="Hold to talk. Release to send."
                className={twMerge("text-[.8125rem] select-none touch-none", listening && "bg-phosphor text-void")}
            >
                {listening ? "Transmitting" : "Hold to talk · Space"}
            </ButtonBase>

            {showing && (
                <div
                    role="status"
                    className="absolute top-[1rem] left-1/2 -translate-x-1/2 z-[45] w-[calc(100%-2rem)] max-w-[42rem] flex flex-col gap-[.25rem] border-[1px] border-phosphor bg-void px-[1rem] py-[.7rem]"
                >
                    {listening && <p className="glow animate-pulse">Line open. Speak, then release.</p>}
                    {radio.state === "decoding" && <p className="text-dim">Decoding transmission…</p>}
                    {radio.state === "idle" && radio.error && <p className="text-ink">{radio.error}</p>}
                    {radio.state === "idle" && last && (
                        <>
                            <p className="text-[1.05rem]">
                                <span className="text-dim">You: </span>“{last.said}”
                            </p>
                            <p className="text-dim text-[.875rem]">{last.reply}</p>
                        </>
                    )}
                </div>
            )}
        </>
    );
}
