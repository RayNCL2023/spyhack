import type { Briefing, Requirement, Source } from "@/lib/types";
import s from "./Dossier.module.scss";

/** The disseminated briefing, laid out as a printable dossier. */
export default function ({
    briefing,
    requirement,
    sources,
    reference,
}: {
    briefing: Briefing;
    requirement: Requirement;
    sources: Source[];
    reference: string;
}) {
    const used = sources.filter((src) => src.included !== false);

    return (
        <article className={`${s.dossier} flex flex-col gap-[1.25rem]`} data-print-root>
            <p className={s.marking}>REGISTRY COPY · TRAINING EXERCISE</p>
            <header className="flex flex-col gap-[.35rem] border-b-[1px] border-burn pb-[1rem]">
                <p className="text-dim text-[.8125rem]">
                    Ref {reference} · {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                </p>
                <h2 className="font-type text-[1.75rem] md:text-[2.25rem] leading-tight glow text-balance">{briefing.title}</h2>
                <p className="text-dim text-[.875rem]">Requirement: {requirement.question}</p>
            </header>

            <section className="flex flex-col gap-[.35rem]">
                <h3 className="font-type text-[1.15rem] glow">Bottom line</h3>
                <p className="text-[1.05rem] leading-relaxed">{briefing.bluf}</p>
            </section>

            <section className="flex flex-col gap-[.5rem]">
                <h3 className="font-type text-[1.15rem] glow">Key judgements</h3>
                <ol className="flex flex-col gap-[.6rem]">
                    {briefing.keyJudgements.map((k, i) => (
                        <li key={k.text} className="grid grid-cols-[1.5rem_1fr] gap-[.5rem] leading-relaxed">
                            <span className="text-dim tabular-nums">{i + 1}.</span>
                            <span>
                                {k.text} <span className="text-dim">({k.yardstick.toLowerCase()}, {k.confidence.toLowerCase()} confidence)</span>
                            </span>
                        </li>
                    ))}
                </ol>
            </section>

            <section className="flex flex-col gap-[.35rem]">
                <h3 className="font-type text-[1.15rem] glow">Basis</h3>
                <p className="leading-relaxed">{briefing.basis}</p>
            </section>

            <section className="grid grid-cols-1 md:grid-cols-2 gap-[1.25rem]">
                <div className="flex flex-col gap-[.35rem]">
                    <h3 className="font-type text-[1.15rem] glow">Intelligence gaps</h3>
                    <ul className="flex flex-col gap-[.2rem] text-[.9375rem]">
                        {briefing.gaps.map((g) => (
                            <li key={g}>{`> ${g}`}</li>
                        ))}
                    </ul>
                </div>
                <div className="flex flex-col gap-[.35rem]">
                    <h3 className="font-type text-[1.15rem] glow">Further collection</h3>
                    <ul className="flex flex-col gap-[.2rem] text-[.9375rem]">
                        {briefing.nextSteps.map((n) => (
                            <li key={n}>{`> ${n}`}</li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="flex flex-col gap-[.35rem] border-t-[1px] border-burn pt-[1rem]">
                <h3 className="font-type text-[1.15rem] glow">Sources</h3>
                <ul className="flex flex-col gap-[.2rem] text-[.8125rem]">
                    {used.map((src) => (
                        <li key={src.id}>
                            {src.id} [{src.reliability}
                            {src.credibility}] {src.title}, {src.publisher}
                            {src.url ? ` · ${src.url}` : ""}
                        </li>
                    ))}
                </ul>
            </section>
            <p className={s.marking}>REGISTRY COPY · TRAINING EXERCISE</p>
        </article>
    );
}
