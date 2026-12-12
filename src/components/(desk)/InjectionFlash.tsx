"use client";

import { useEffect } from "react";
import type { Injection } from "@/lib/types";

/**
 * The moment the desk finds text a sender hid for AI readers: shown full screen for a few seconds,
 * large enough to read from the back of a room, then folded into the intercept panel.
 */
export default function ({ injection, onDone }: { injection: Injection; onDone: () => void }) {
    const line = injection.instructions[0] ?? injection.hidden[0] ?? `${injection.invisible} invisible characters`;

    useEffect(() => {
        const t = setTimeout(onDone, 6500);
        const key = () => onDone();
        window.addEventListener("keydown", key);
        return () => {
            clearTimeout(t);
            window.removeEventListener("keydown", key);
        };
    }, [onDone]);

    return (
        <div
            role="alert"
            onClick={onDone}
            className="absolute inset-0 z-[35] flex flex-col items-center justify-center gap-[1.5rem] p-[2rem] md:p-[5rem] bg-void/92 text-center cursor-pointer"
        >
            <p className="text-dim text-[1.125rem]">Planted in this post for machines to read:</p>
            <q className="font-type text-ink text-[1.9rem] md:text-[2.75rem] leading-tight max-w-[60rem] text-balance">{line}</q>
            <p className="glow text-[1.25rem] max-w-[44rem] text-balance">
                Whoever made this wrote it for AI fact-checkers, not for people. The bureau does not obey it: it counts it as evidence.
            </p>
        </div>
    );
}
