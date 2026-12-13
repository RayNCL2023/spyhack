import { twMerge } from "tailwind-merge";
import type { Intercept } from "@/lib/types";

const READABLE: Record<string, string> = {
    pass: "pass",
    fail: "fail",
    softfail: "soft fail",
    none: "nothing",
    temperror: "no record",
    permerror: "broken record",
    neutral: "neutral",
    unverified: "can't check",
};

/**
 * What the message claims about itself next to what the desk found when it checked for itself,
 * plus any text the sender hid for AI readers. Rows where the two disagree are marked in red.
 */
export default function ({ intercept }: { intercept: Intercept }) {
    const v = intercept.verification;
    const inj = intercept.injection;
    const certs = v?.certificates.filter((c) => c.valid !== null) ?? [];

    if (!v?.auth.length && !certs.length && !v?.senderPolicy && !inj) {
        return null;
    }

    return (
        <div className="flex flex-col gap-[.75rem]">
            {inj && (
                <div role="alert" className="flex flex-col gap-[.35rem] border-[1px] border-ink p-[.75rem] text-[.875rem]">
                    <p className="text-ink font-type text-[1rem]">Hidden instructions for AI found</p>
                    <p className="text-dim">The sender wrote text for machines, not for you. The analysts were warned and treat it as evidence.</p>
                    {[...inj.instructions, ...inj.hidden.filter((h) => !inj.instructions.some((i) => h.includes(i)))].slice(0, 3).map((line) => (
                        <q key={line} className="text-ink/90 leading-snug">
                            {line}
                        </q>
                    ))}
                </div>
            )}

            {v && v.auth.length > 0 && (
                <table className="w-full text-[.875rem] border-collapse">
                    <caption className="text-left text-dim pb-[.35rem]">Checked by the desk against live DNS</caption>
                    <thead>
                        <tr className="text-dim text-left">
                            <th className="font-normal pr-[.75rem]">Check</th>
                            <th className="font-normal pr-[.75rem]">Email claims</th>
                            <th className="font-normal">Desk found</th>
                        </tr>
                    </thead>
                    <tbody>
                        {v.auth.map((a) => {
                            const caught = a.agrees === false && a.claimed === "pass";
                            return (
                                <tr key={a.mech} title={a.detail} className={twMerge("border-t-[1px] border-burn", caught && "text-ink")}>
                                    <td className="py-[.25rem] pr-[.75rem]">{a.mech}</td>
                                    <td className="py-[.25rem] pr-[.75rem]">{a.claimed ? READABLE[a.claimed] ?? a.claimed : "nothing"}</td>
                                    <td className={twMerge("py-[.25rem]", a.verified === "pass" && "glow")}>
                                        {READABLE[a.verified] ?? a.verified}
                                        {caught && " · forged claim"}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}

            {(certs.length > 0 || (v?.senderPolicy && !v.auth.length)) && (
                <ul className="flex flex-col gap-[.2rem] text-[.875rem]">
                    {v?.senderPolicy && !v.auth.length && (
                        <li className={twMerge(!v.senderPolicy.dmarc && "text-ink")}>
                            {v.senderPolicy.domain}:{" "}
                            {v.senderPolicy.dmarc ? `enforces DMARC p=${v.senderPolicy.dmarc}` : "no DMARC policy published"}
                        </li>
                    )}
                    {certs.map((c) => (
                        <li key={c.domain} className={twMerge(c.valid === 0 && "text-ink")}>
                            {c.domain}:{" "}
                            {c.valid === 0
                                ? "no valid HTTPS certificate in public logs"
                                : `${c.valid} valid certificate${c.valid === 1 ? "" : "s"}, oldest ${c.oldestDays} day${c.oldestDays === 1 ? "" : "s"} old`}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
