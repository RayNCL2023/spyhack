import type { Intercept } from "@/lib/types";

/** Warns when the claim carries text written for AI readers: hidden instructions or invisible characters. */
export default function ({ intercept }: { intercept: Intercept }) {
    const inj = intercept.injection;
    if (!inj) {
        return null;
    }
    return (
        <div role="alert" className="flex flex-col gap-[.35rem] border-[1px] border-ink p-[.75rem] text-[.875rem]">
            <p className="text-ink font-type text-[1rem]">Hidden instructions for AI found</p>
            <p className="text-dim">Whoever made this wrote text for machines, not for you. The analysts were warned and treat it as evidence.</p>
            {[...inj.instructions, ...inj.hidden].slice(0, 3).map((line) => (
                <q key={line} className="text-ink/90 leading-snug">
                    {line}
                </q>
            ))}
        </div>
    );
}
