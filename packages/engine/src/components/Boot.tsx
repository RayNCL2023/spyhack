"use client";

import { useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { primeAudio, sfx, teleprinter } from "../lib/audio";

type Phase = "off" | "warming" | "printing";

/**
 * Power-on sequence. Browsers keep audio silent until the first click or key, so the terminal starts
 * switched off: that first press powers the tube on, then the boot report prints on a clattering
 * teleprinter. Any later click or key skips to the desk.
 */
export default function ({ lines, onDone }: { lines: string[]; onDone: () => void }) {
    const script = lines.join("\n");
    const [phase, setPhase] = useState<Phase>("off");
    const [shown, setShown] = useState(0);
    const stopPrinter = useRef<() => void>(() => {});

    const finish = () => {
        stopPrinter.current();
        onDone();
    };

    const press = () => {
        if (phase !== "off") {
            finish();
            return;
        }
        primeAudio();
        void sfx("powerOn", 0.55);
        setPhase("warming");
    };

    useEffect(() => {
        if (phase !== "warming") {
            return;
        }
        const t = setTimeout(() => {
            stopPrinter.current = teleprinter();
            setPhase("printing");
        }, 750);
        return () => clearTimeout(t);
    }, [phase]);

    useEffect(() => {
        if (phase !== "printing") {
            return;
        }
        if (shown >= script.length) {
            stopPrinter.current();
            void sfx("filed", 0.35);
            const t = setTimeout(onDone, 900);
            return () => clearTimeout(t);
        }
        const t = setTimeout(() => setShown((n) => n + 2), 14);
        return () => clearTimeout(t);
    }, [phase, shown, script.length, onDone]);

    useEffect(() => {
        window.addEventListener("keydown", press);
        return () => window.removeEventListener("keydown", press);
    });

    useEffect(() => () => stopPrinter.current(), []);

    return (
        <div
            className={twMerge(
                "absolute inset-0 z-50 bg-void p-[2rem] md:p-[4rem] cursor-pointer transition-[filter] duration-700",
                phase === "off" && "flex items-center justify-center",
                phase === "warming" && "[filter:brightness(2.5)_blur(.1rem)]",
            )}
            onClick={press}
        >
            {phase === "off" ? (
                <p className="text-[1.125rem] text-dim">
                    Press any key to power on<span className="animate-pulse">█</span>
                </p>
            ) : (
                <pre className="whitespace-pre-wrap text-[1rem] leading-relaxed glow max-w-[48rem]">
                    {script.slice(0, shown)}
                    <span className="animate-pulse">█</span>
                </pre>
            )}
        </div>
    );
}
