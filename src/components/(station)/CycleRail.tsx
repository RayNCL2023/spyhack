import { twMerge } from "tailwind-merge";
import { CYCLE, type CycleKey } from "@/lib/officers";

/** The five stages of the intelligence cycle. Numbered because they are a sequence. */
export default function ({
    current,
    reached,
    onSelect,
}: {
    current: CycleKey;
    reached: number;
    onSelect: (key: CycleKey) => void;
}) {
    return (
        <nav aria-label="Intelligence cycle" className="grid grid-cols-5 border-[1px] border-burn">
            {CYCLE.map((stage, i) => {
                const active = stage.key === current;
                const open = i <= reached;
                return (
                    <button
                        key={stage.key}
                        type="button"
                        disabled={!open}
                        onClick={() => onSelect(stage.key)}
                        aria-current={active ? "step" : undefined}
                        className={twMerge(
                            "flex flex-col items-start gap-[.15rem] min-h-[3.5rem] px-[.75rem] py-[.6rem] text-left border-r-[1px] border-burn last:border-r-0 transition-colors cursor-pointer disabled:cursor-not-allowed",
                            active ? "bg-phosphor text-void" : open ? "hover:bg-phosphor/10" : "text-dim/50",
                        )}
                    >
                        <span className="text-[.75rem] tabular-nums">{i + 1}</span>
                        <span className={twMerge("font-type text-[1rem] md:text-[1.15rem] leading-tight", !active && "glow")}>{stage.name}</span>
                        <span className={twMerge("hidden md:block text-[.75rem]", active ? "text-void/70" : "text-dim")}>{stage.does}</span>
                    </button>
                );
            })}
        </nav>
    );
}
