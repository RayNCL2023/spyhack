import { twMerge } from "tailwind-merge";
import YardstickBar from "@/components/(station)/YardstickBar";
import { YARDSTICK, type Analysis, type Challenge, type Source } from "@/lib/types";

const MARK_WEIGHT = { CC: 0, C: 0, N: 0, I: 1, II: 2 } as const;
const GRADE_WEIGHT = { A: 1, B: 0.9, C: 0.75, D: 0.55, E: 0.4, F: 0.5 } as const;

function mid(term: string) {
    const band = YARDSTICK.find((y) => y.term === term) ?? YARDSTICK[3];
    return (band.lo + band.hi) / 2;
}

/** Analysis of Competing Hypotheses: the winner is the hypothesis with the least weighted evidence against it. */
export default function ({ analysis, challenge, sources }: { analysis: Analysis; challenge?: Challenge; sources: Source[] }) {
    const grade = Object.fromEntries(sources.map((s) => [s.id, s]));
    const against = Object.fromEntries(
        analysis.hypotheses.map((h) => [
            h.id,
            analysis.matrix.reduce((sum, row) => {
                const mark = row.marks.find((m) => m.hypothesis === h.id)?.mark ?? "N";
                const weight = GRADE_WEIGHT[grade[row.source]?.reliability ?? "F"];
                return sum + MARK_WEIGHT[mark] * weight;
            }, 0),
        ]),
    );

    return (
        <div className="flex flex-col gap-[1.5rem]">
            <div className="overflow-x-auto scroll-quiet">
                <table className="w-full text-[.875rem] border-collapse">
                    <thead>
                        <tr className="border-b-[1px] border-burn">
                            <th className="py-[.5rem] pr-[.75rem] text-left font-normal text-dim">Evidence</th>
                            {analysis.hypotheses.map((h) => (
                                <th key={h.id} className={twMerge("py-[.5rem] px-[.5rem] text-left font-normal align-bottom min-w-[10rem]", h.id === analysis.leading && "bg-phosphor/10")}>
                                    <span className="font-type text-[1.05rem] glow">{h.id}</span>
                                    <span className="block text-[.8125rem] leading-snug">{h.text}</span>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {analysis.matrix.map((row) => (
                            <tr key={row.source} className="border-b-[1px] border-burn">
                                <td className="py-[.5rem] pr-[.75rem]">
                                    <span className="font-type">{row.source}</span>
                                    <span className="text-dim">{` ${grade[row.source]?.reliability ?? "?"}${grade[row.source]?.credibility ?? "?"}`}</span>
                                </td>
                                {analysis.hypotheses.map((h) => {
                                    const mark = row.marks.find((m) => m.hypothesis === h.id)?.mark ?? "N";
                                    return (
                                        <td key={h.id} className={twMerge("py-[.5rem] px-[.5rem] tabular-nums", h.id === analysis.leading && "bg-phosphor/10", mark.startsWith("I") && "text-ink", mark === "N" && "text-dim")}>
                                            {mark}
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                        <tr>
                            <td className="py-[.6rem] pr-[.75rem] text-dim">Weighted evidence against</td>
                            {analysis.hypotheses.map((h) => (
                                <td key={h.id} className={twMerge("py-[.6rem] px-[.5rem] font-type text-[1.1rem] tabular-nums", h.id === analysis.leading && "bg-phosphor/10 glow")}>
                                    {against[h.id].toFixed(1)}
                                </td>
                            ))}
                        </tr>
                    </tbody>
                </table>
            </div>
            <p className="text-dim text-[.8125rem]">CC very consistent · C consistent · N neutral · I inconsistent · II very inconsistent. Inconsistencies are weighted by source reliability.</p>

            <div className="flex flex-col gap-[.6rem] max-w-[56rem]">
                <p className="font-type text-[1.4rem] md:text-[1.7rem] leading-tight glow text-balance">{analysis.judgement}</p>
                <p className="text-dim text-[.875rem]">
                    {analysis.yardstick.toLowerCase()} · {analysis.confidence.toLowerCase()} confidence · leading hypothesis {analysis.leading}
                </p>
                <YardstickBar score={mid(analysis.yardstick)} />
                <p className="text-[.875rem]">
                    <span className="text-dim">Diagnostic evidence: </span>
                    {analysis.diagnostic.join("; ")}
                </p>
            </div>

            {challenge && (
                <div className="flex flex-col gap-[.5rem] border-l-[1px] border-ink pl-[1rem] max-w-[56rem]">
                    <h3 className="font-type text-[1.2rem] text-ink">Red cell: {challenge.stands ? "the judgement stands" : "the judgement does not stand"}</h3>
                    <ul className="flex flex-col gap-[.25rem] text-[.875rem]">
                        {challenge.challenges.map((c) => (
                            <li key={c}>{`> ${c}`}</li>
                        ))}
                    </ul>
                    <p className="text-[.875rem]">
                        <span className="text-dim">Strongest alternative: </span>
                        {challenge.alternative}
                    </p>
                    <p className="text-[.875rem] text-dim">Recommended confidence: {challenge.adjustedConfidence.toLowerCase()}</p>
                </div>
            )}
        </div>
    );
}
