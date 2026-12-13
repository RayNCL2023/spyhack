import { twMerge } from "tailwind-merge";
import { YARDSTICK } from "@/lib/types";

/** The UK probability yardstick as a strip of bands with a marker at the score. */
export default function ({
    score,
    compact,
    className,
}: {
    score: number | null;
    compact?: boolean;
    className?: string;
}) {
    return (
        <div className={twMerge("flex flex-col gap-[.3rem]", className)}>
            <div className="relative flex flex-row h-[.6rem] gap-[.15rem]">
                {YARDSTICK.map((band) => (
                    <div
                        key={band.term}
                        title={`${band.term}: ${band.lo}-${band.hi}%`}
                        className="h-full bg-burn"
                        style={{ flexGrow: band.hi - band.lo + 4 }}
                    />
                ))}
                {score !== null && (
                    <div
                        className="absolute top-[-.25rem] bottom-[-.25rem] w-[.2rem] bg-phosphor transition-[left] duration-700 glow shadow-[0_0_.5rem_rgb(157_242_180/.8)]"
                        style={{ left: `calc(${score}% - .1rem)` }}
                    />
                )}
            </div>
            {!compact && (
                <div className="flex flex-row justify-between text-[.75rem] text-dim">
                    <span>Remote chance</span>
                    <span>Realistic possibility</span>
                    <span>Almost certain</span>
                </div>
            )}
        </div>
    );
}
