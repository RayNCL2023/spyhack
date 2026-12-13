/**
 * Scores the desk against the labelled test set and writes public/track-record.json,
 * which the Track record screen reads. Runs the real analysts, so it costs API credit.
 *
 *   bun run eval              all cases
 *   bun run eval hi-mum ...   only the named cases, merged into the saved record
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { runAgent } from "@/lib/agentRunner";
import { MODEL } from "@engine/lib/claude";
import { bandMid, deskLeaning, deskScore } from "@/lib/desk";
import { EVAL_CASES, type EvalCase } from "@/lib/evalCases";
import { ingestBridge, ingestEmail, ingestText } from "@/lib/ingest";
import { scanInjection } from "@engine/lib/injection";
import { buildSpec } from "@/lib/roster";
import type { AgentEvent, AgentId, Intercept, Verdict } from "@/lib/types";
import { YARDSTICK } from "@/lib/types";
import { verify } from "@/lib/verify";

const PRICES: Record<string, { input: number; output: number }> = {
    "claude-opus-5-5": { input: 4, output: 20 },
    "claude-sonnet-5-5": { input: 2, output: 10 },
    "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};
const SEARCH_PRICE = 0.01;

type Usage = { input: number; output: number; searches: number };

async function intake(c: EvalCase): Promise<Intercept> {
    let intercept: Intercept;
    if (c.kind === "raw") {
        intercept = await ingestEmail(c.text, { pasted: true });
    } else if (c.kind === "text") {
        intercept = ingestText(c.text, c.channel);
    } else {
        intercept = await ingestBridge({ senderName: c.senderName, senderAddress: c.senderAddress, subject: c.subject, body: c.body, links: c.links });
    }
    intercept.injection ??= scanInjection({ text: `${intercept.subject ?? ""}\n${intercept.body}` });
    intercept.verification ??= await verify(intercept);
    return intercept;
}

async function analyst(id: AgentId, intercept: Intercept, prior: Partial<Record<AgentId, Verdict>>, usage: Usage) {
    const spec = await buildSpec(id, intercept, prior);
    const reader = runAgent(spec).pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>).getReader();
    let buffer = "";
    let verdict: Verdict | null = null;
    let error: string | null = null;
    for (;;) {
        const { value, done } = await reader.read();
        if (done) {
            break;
        }
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines.filter((l) => l.trim())) {
            const event = JSON.parse(line) as AgentEvent;
            if (event.t === "verdict") {
                verdict = event.verdict;
            } else if (event.t === "error") {
                error = event.message;
            } else if (event.t === "usage") {
                usage.input += event.input;
                usage.output += event.output;
                usage.searches += event.searches;
            }
        }
    }
    return { verdict, error };
}

async function runCase(c: EvalCase, usage: Usage) {
    const started = Date.now();
    const intercept = await intake(c);
    const verdicts: Partial<Record<AgentId, Verdict>> = {};
    const errors: string[] = [];

    const first = await Promise.all((["kestrel", "magpie", "curator"] as const).map(async (id) => [id, await analyst(id, intercept, {}, usage)] as const));
    for (const [id, r] of first) {
        if (r.verdict) {
            verdicts[id] = r.verdict;
        } else {
            errors.push(`${id}: ${r.error ?? "no verdict"}`);
        }
    }
    const red = await analyst("redcell", intercept, { ...verdicts }, usage);
    if (red.verdict) {
        verdicts.redcell = red.verdict;
    } else {
        errors.push(`redcell: ${red.error ?? "no verdict"}`);
    }

    const desk = deskScore(verdicts);
    const leaning = desk ? deskLeaning(desk.score) : "UNDECIDED";
    const call = leaning === "FORGERY" ? "hostile" : leaning === "AUTHENTIC" ? "genuine" : "referred";
    console.log(`${c.truth === call ? "ok  " : call === "referred" ? "ref " : "MISS"} ${c.id.padEnd(22)} truth=${c.truth.padEnd(8)} desk=${desk?.score ?? "-"}% (${call}) ${((Date.now() - started) / 1000).toFixed(0)}s${errors.length ? `  errors: ${errors.join("; ")}` : ""}`);

    return {
        id: c.id,
        title: c.title,
        truth: c.truth,
        channel: intercept.channel,
        deskScore: desk?.score ?? null,
        deskTerm: desk?.term ?? null,
        call,
        injection: Boolean(intercept.injection),
        verdicts: Object.fromEntries(
            Object.entries(verdicts).map(([id, v]) => [id, { assessment: v.assessment, yardstick: v.yardstick, confidence: v.confidence, evidence: v.evidence[0] ?? "" }]),
        ),
        errors,
    };
}

async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>) {
    const results: R[] = new Array(items.length);
    let next = 0;
    await Promise.all(
        Array.from({ length: size }, async () => {
            while (next < items.length) {
                const i = next++;
                results[i] = await fn(items[i]);
            }
        }),
    );
    return results;
}

const only = process.argv.slice(2);
const cases = only.length ? EVAL_CASES.filter((c) => only.includes(c.id)) : EVAL_CASES;
const usage: Usage = { input: 0, output: 0, searches: 0 };
console.log(`Scoring ${cases.length} case(s) on ${MODEL}...\n`);
const fresh = await pool(cases, 3, (c) => runCase(c, usage));

// A partial run replaces just those cases in the saved record; the summary is rebuilt from every case.
const RECORD = new URL("../public/track-record.json", import.meta.url);
const previous = only.length && existsSync(RECORD) ? (JSON.parse(readFileSync(RECORD, "utf-8")) as { cases: typeof fresh; cost: Usage & { usd: number } }) : null;
const byId = new Map([...(previous?.cases ?? []), ...fresh].map((r) => [r.id, r]));
const results = EVAL_CASES.map((c) => byId.get(c.id)).filter((r): r is (typeof fresh)[number] => Boolean(r));

// Summary
const y = (r: (typeof results)[number]) => (r.truth === "hostile" ? 1 : 0);
const scored = results.filter((r) => r.deskScore !== null);
const brier = (pairs: [number, number][]) => (pairs.length ? pairs.reduce((sum, [p, t]) => sum + (p - t) ** 2, 0) / pairs.length : null);

const agents = (["kestrel", "magpie", "curator", "redcell"] as const).map((id) => {
    const rows = results.filter((r) => r.verdicts[id]);
    const right = rows.filter((r) => {
        const a = r.verdicts[id]!.assessment;
        return (a === "FORGERY" && r.truth === "hostile") || (a === "AUTHENTIC" && r.truth === "genuine");
    }).length;
    return {
        id,
        n: rows.length,
        correct: right,
        inconclusive: rows.filter((r) => r.verdicts[id]!.assessment === "INCONCLUSIVE").length,
        brier: brier(rows.map((r) => [bandMid(r.verdicts[id]!.yardstick) / 100, y(r)])),
    };
});

const calibration = YARDSTICK.map((band) => {
    const said = results.flatMap((r) => Object.values(r.verdicts).filter((v) => v.yardstick === band.term).map(() => y(r)));
    return { term: band.term, lo: band.lo, hi: band.hi, n: said.length, hostile: said.reduce((a: number, b) => a + b, 0) };
});

const price = PRICES[MODEL] ?? PRICES["claude-opus-5-5"];
const usd = (usage.input / 1e6) * price.input + (usage.output / 1e6) * price.output + usage.searches * SEARCH_PRICE + (previous?.cost.usd ?? 0);

const record = {
    ranAt: new Date().toISOString(),
    model: MODEL,
    summary: {
        n: results.length,
        hostile: results.filter((r) => r.truth === "hostile").length,
        genuine: results.filter((r) => r.truth === "genuine").length,
        correct: results.filter((r) => r.call === r.truth).length,
        falseAlarms: results.filter((r) => r.truth === "genuine" && r.call === "hostile").length,
        missed: results.filter((r) => r.truth === "hostile" && r.call === "genuine").length,
        referred: results.filter((r) => r.call === "referred").length,
        deskBrier: brier(scored.map((r) => [r.deskScore! / 100, y(r)])),
    },
    agents,
    calibration,
    cost: {
        input: usage.input + (previous?.cost.input ?? 0),
        output: usage.output + (previous?.cost.output ?? 0),
        searches: usage.searches + (previous?.cost.searches ?? 0),
        usd: Math.round(usd * 100) / 100,
    },
    cases: results,
};

console.log(`\n${record.summary.correct}/${record.summary.n} correct · ${record.summary.falseAlarms} false alarm(s) · ${record.summary.missed} missed · ${record.summary.referred} referred · desk Brier ${record.summary.deskBrier?.toFixed(3)}`);
console.log(`This run: ${usage.input} in, ${usage.output} out, ${usage.searches} searches. Record total ≈ $${record.cost.usd}`);

writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`);
console.log("Saved public/track-record.json");
