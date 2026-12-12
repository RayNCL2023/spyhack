"use client";

import { useEffect, useState } from "react";
import { tick } from "@/lib/audio";

/** One-time power-on teletype. Click or any key skips it. */
export default function ({ lines, onDone }: { lines: string[]; onDone: () => void }) {
    const script = lines.join("\n");
    const [shown, setShown] = useState(0);

    useEffect(() => {
        if (shown >= script.length) {
            const t = setTimeout(onDone, 700);
            return () => clearTimeout(t);
        }
        const t = setTimeout(() => {
            setShown((n) => n + 2);
            tick(0.6);
        }, 14);
        return () => clearTimeout(t);
    }, [shown, script.length, onDone]);

    useEffect(() => {
        const skip = () => onDone();
        window.addEventListener("keydown", skip);
        return () => window.removeEventListener("keydown", skip);
    }, [onDone]);

    return (
        <div className="absolute inset-0 z-50 bg-void p-[2rem] md:p-[4rem] cursor-pointer" onClick={onDone}>
            <pre className="whitespace-pre-wrap text-[1rem] leading-relaxed glow max-w-[48rem]">
                {script.slice(0, shown)}
                <span className="animate-pulse">█</span>
            </pre>
        </div>
    );
}
