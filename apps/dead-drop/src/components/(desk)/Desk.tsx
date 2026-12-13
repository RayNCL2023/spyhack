"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ButtonBase from "@/components/(buttons)/ButtonBase";
import NcscBrief, { type Problem } from "@/components/(desk)/NcscBrief";
import CrtScreen from "@/components/(crt)/CrtScreen";
import AgentCard, { type AgentState } from "@/components/(desk)/AgentCard";
import AgentFile from "@/components/(desk)/AgentFile";
import InjectionFlash from "@/components/(desk)/InjectionFlash";
import TrackRecord from "@/components/(desk)/TrackRecord";
import Boot from "@/components/(desk)/Boot";
import CaseLog from "@/components/(desk)/CaseLog";
import DecisionBar from "@/components/(desk)/DecisionBar";
import InterceptPanel from "@/components/(desk)/InterceptPanel";
import RadioMic from "@/components/(desk)/RadioMic";
import Stamp from "@/components/(desk)/Stamp";
import { AGENTS } from "@/lib/agentsMeta";
import { onSpeakerChange, setMuted, sfx, speak, stopVoices, thud, tick, voiceAvailable, type Line } from "@/lib/audio";
import { addressee, parseCommand, type Vocabulary } from "@/lib/commands";
import type { CrossExamination, Exchange } from "@/lib/crossExamine";
import { deskLeaning, deskScore } from "@/lib/desk";
import { SAMPLES } from "@/lib/samples";
import { streamAgent } from "@/lib/streamAgent";
import type { AgentId, AnalystDecision, CaseFile, Intercept, Verdict } from "@/lib/types";

const STORE = "dead-drop:cases";

const BOOT = [
    "DEAD DROP  counter-intelligence desk",
    "",
    "> powering tubes ............ ok",
    "> signals line (KESTREL) .... ok",
    "> linguist line (MAGPIE) .... ok",
    "> archive line (CURATOR) .... ok",
    "> red cell (RED CELL) ....... ok",
    "",
    "Every message is screened by four analysts who never see each other's evidence.",
    "They advise. You decide.",
];

const idle = (): Record<AgentId, AgentState> =>
    Object.fromEntries(AGENTS.map((a) => [a.id, { status: "standby", log: "" }])) as Record<AgentId, AgentState>;

function Clock() {
    const [now, setNow] = useState<Date | null>(null);
    useEffect(() => {
        setNow(new Date());
        const t = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(t);
    }, []);
    return (
        <span className="text-dim tabular-nums">
            {now ? now.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : ""}
        </span>
    );
}

const VOCAB: Vocabulary<AgentId> = {
    agents: [[/\bkestrel\b/, "kestrel"], [/\bmagpie\b/, "magpie"], [/\bcurator\b/, "curator"], [/\bred ?(cell|sell|cel)\b/, "redcell"]],
    samples: SAMPLES,
    aliases: {
        "Parcel redelivery": ["parcel", "royal", "delivery", "redelivery"],
        "Hi Mum": ["mum", "mom", "mother", "whatsapp"],
        "Pull request review": ["github", "pull", "code"],
        "Invoice with a passenger": ["docusign", "invoice", "passenger", "hidden", "hijack"],
        "Money request": ["paypal", "money", "phone", "callback"],
    },
    hostile: /\b(forgery|forged|fake|scam|hostile|phish|phishing|fraud|fraudulent|malicious|bogus|not genuine|not real)\b/,
    clean: /\b(authentic|genuine|legit|legitimate|real|clean|safe|harmless)\b/,
};

/** What the analyst says aloud to make each decision. */
const SAY: Record<AnalystDecision, string> = { FORGERY: "forgery", AUTHENTIC: "authentic", REFERRED: "refer" };

const NCSC: Problem[] = [
    { code: "CC4", question: "How do we make phishing a thing of the past?", answer: "Users should not have to spot phishing; computers should do the heavy lifting. The desk re-checks DKIM, SPF and DMARC live, the sender's DMARC policy, domain age and certificate history, flags brand impersonation, explains the tells in plain English and routes reports to report@phishing.gov.uk and 7726." },
    { code: "AI3", question: "How can AI strengthen threat detection, triage and incident response?", answer: "Four analysts triage a suspicious message in parallel, each from different evidence, and the human decides." },
    { code: "AI4", question: "How should autonomous or semi-autonomous cyber defence systems be evaluated and assured?", answer: "Every desk is measured by an eval: accuracy, false alarms, Brier score and calibration per yardstick term. A human signs off every verdict." },
    { code: "AI5", question: "How can individual AI and machine learning systems be secured throughout their lifecycle?", answer: "Deterministic checks catch hidden instructions aimed at AI before any model reads the content, and the analysts treat them as evidence of manipulation." },
];

export default function () {
    const [booted, setBooted] = useState(true);
    const [intercept, setIntercept] = useState<Intercept | null>(null);
    const [preview, setPreview] = useState<string>();
    const [ingesting, setIngesting] = useState(false);
    const [ingestError, setIngestError] = useState<string>();
    const [agents, setAgents] = useState(idle);
    const [line, setLine] = useState<Line | null>(null);
    /** Agents who have had their turn on the line in this case. */
    const [heard, setHeard] = useState<Set<string>>(new Set());
    const [voiceOn, setVoiceOn] = useState(false);
    const [openId, setOpenId] = useState<AgentId | null>(null);
    const [showRecord, setShowRecord] = useState(false);
    const [flash, setFlash] = useState(false);
    const [muted, setMutedState] = useState(false);
    const [stamp, setStamp] = useState<{ decision: AnalystDecision; caseId: string } | null>(null);
    const [cases, setCases] = useState<CaseFile[]>([]);
    const [showCases, setShowCases] = useState(false);
    const [exchanges, setExchanges] = useState<Partial<Record<AgentId, Exchange[]>>>({});
    const [hasDemo, setHasDemo] = useState(false);
    const abort = useRef<AbortController | null>(null);

    useEffect(() => {
        setBooted(sessionStorage.getItem("dead-drop:booted") === "1");
        setHasDemo(Boolean(localStorage.getItem("dead-drop:demo")));
        setCases(JSON.parse(localStorage.getItem(STORE) ?? "[]") as CaseFile[]);
        void voiceAvailable().then(setVoiceOn);
        onSpeakerChange((next) => {
            setLine(next);
            if (next) {
                setHeard((prev) => new Set(prev).add(next.speaker));
            }
        });
    }, []);

    const finishBoot = useCallback(() => {
        sessionStorage.setItem("dead-drop:booted", "1");
        setBooted(true);
    }, []);

    const verdicts = useMemo(() => {
        const out: Partial<Record<AgentId, Verdict>> = {};
        for (const a of AGENTS) {
            const v = agents[a.id].verdict;
            if (v) {
                out[a.id] = v;
            }
        }
        return out;
    }, [agents]);

    const desk = useMemo(() => deskScore(verdicts), [verdicts]);
    const reporting = Object.keys(verdicts).length;
    const allDone = AGENTS.every((a) => ["reported", "failed"].includes(agents[a.id].status));

    const patch = (id: AgentId, change: Partial<AgentState> | ((s: AgentState) => Partial<AgentState>)) =>
        setAgents((prev) => ({
            ...prev,
            [id]: { ...prev[id], ...(typeof change === "function" ? change(prev[id]) : change) },
        }));

    const runOne = async (id: AgentId, target: Intercept, prior: Partial<Record<AgentId, Verdict>>, signal: AbortSignal) => {
        patch(id, { status: "working", log: "", verdict: undefined, error: undefined });
        try {
            const verdict = await streamAgent(
                id,
                target,
                prior,
                {
                    log: (text) => {
                        tick();
                        patch(id, (s) => ({ log: s.log + text }));
                    },
                    error: (message) => patch(id, { error: message }),
                },
                signal,
            );
            if (!verdict) {
                patch(id, { status: "failed" });
                return null;
            }
            patch(id, { status: "reported", verdict });
            void sfx("filed", 0.3);
            void speak(id, verdict.spoken);
            return verdict;
        } catch (error) {
            if (!signal.aborted) {
                patch(id, { status: "failed", error: error instanceof Error ? error.message : "Line failure." });
            }
            return null;
        }
    };

    const investigate = async (target: Intercept) => {
        abort.current?.abort();
        const controller = new AbortController();
        abort.current = controller;
        stopVoices();
        setHeard(new Set());
        setExchanges({});

        setAgents(() => {
            const next = idle();
            for (const a of AGENTS) {
                next[a.id].status = a.final ? "waiting" : "working";
            }
            return next;
        });

        const first = AGENTS.filter((a) => !a.final);
        const results = await Promise.all(first.map((a) => runOne(a.id, target, {}, controller.signal)));
        if (controller.signal.aborted) {
            return;
        }

        const prior: Partial<Record<AgentId, Verdict>> = {};
        first.forEach((a, i) => {
            const v = results[i];
            if (v) {
                prior[a.id] = v;
            }
        });

        for (const a of AGENTS.filter((x) => x.final)) {
            await runOne(a.id, target, prior, controller.signal);
        }
    };

    const ingest = async (init: RequestInit, previewUrl?: string) => {
        setIngesting(true);
        setIngestError(undefined);
        try {
            const res = await fetch("/api/ingest", { method: "POST", ...init });
            const data = (await res.json()) as { intercept?: Intercept; error?: string };
            if (!res.ok || !data.intercept) {
                throw new Error(data.error ?? `Intake failed (${res.status}).`);
            }
            void sfx("intercept", 0.5);
            setIntercept(data.intercept);
            setFlash(Boolean(data.intercept.injection));
            setPreview(previewUrl);
            void investigate(data.intercept);
        } catch (error) {
            setIngestError(error instanceof Error ? error.message : "Intake failed.");
        } finally {
            setIngesting(false);
        }
    };

    // Messages handed over by the inbox extension arrive in the URL fragment.
    useEffect(() => {
        const hash = window.location.hash;
        if (!hash.startsWith("#intercept=")) {
            return;
        }
        history.replaceState(null, "", window.location.pathname);
        try {
            const b64 = hash.slice("#intercept=".length).replace(/-/g, "+").replace(/_/g, "/");
            const json = new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
            void ingest({ headers: { "Content-Type": "application/json" }, body: json });
        } catch {
            setIngestError("The inbox hand-over was damaged. Try sending it again.");
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const reset = () => {
        abort.current?.abort();
        stopVoices();
        setIntercept(null);
        setPreview(undefined);
        setAgents(idle());
        setHeard(new Set());
        setOpenId(null);
    };

    const decide = (decision: AnalystDecision, reason?: string) => {
        if (!intercept || !desk) {
            return;
        }
        const leaning = deskLeaning(desk.score);
        const overruled =
            (decision === "AUTHENTIC" && leaning === "FORGERY") || (decision === "FORGERY" && leaning === "AUTHENTIC");

        const file: CaseFile = {
            id: intercept.id,
            openedAt: new Date().toISOString(),
            intercept,
            verdicts,
            deskScore: desk.score,
            decision,
            overruled,
            reason,
        };
        const next = [file, ...cases.filter((c) => c.id !== file.id)].slice(0, 100);
        setCases(next);
        localStorage.setItem(STORE, JSON.stringify(next));

        stopVoices();
        thud(decision === "FORGERY" ? "heavy" : "clean", decision === "FORGERY");
        setStamp({ decision, caseId: intercept.id });
        void speak(
            "handler",
            decision === "REFERRED"
                ? "Case referred for further work."
                : `Case closed. Filed as ${decision.toLowerCase()}${overruled ? ", against the desk's advice" : ""}.`,
        );
    };

    const toggleMute = () => {
        setMuted(!muted);
        setMutedState(!muted);
        if (!muted) {
            // Muting drops the queue: show every waiting agent's words as text instead.
            setHeard(new Set(AGENTS.map((a) => a.id)));
        }
    };

    // Demo snapshot: a finished case, saved in this browser and restored in one click.
    const DEMO = "dead-drop:demo";
    const saveDemo = () => {
        if (!intercept) {
            return;
        }
        localStorage.setItem(DEMO, JSON.stringify({ intercept, agents, exchanges }));
        setHasDemo(true);
    };
    const loadDemo = () => {
        const saved = localStorage.getItem(DEMO);
        if (!saved) {
            return;
        }
        const snap = JSON.parse(saved) as { intercept: Intercept; agents: typeof agents; exchanges: typeof exchanges };
        abort.current?.abort();
        stopVoices();
        setFlash(false);
        setStamp(null);
        setPreview(undefined);
        setIntercept(snap.intercept);
        setAgents(snap.agents);
        setExchanges(snap.exchanges ?? {});
        setHeard(new Set(AGENTS.map((a) => a.id)));
    };

    // Cross-examination: the officer questions one analyst about its report before deciding.
    const askAgent = async (id: AgentId, question: string) => {
        if (!intercept) {
            return;
        }
        const codename = AGENTS.find((a) => a.id === id)?.codename ?? id;
        stopVoices();
        patch(id, (s) => ({ log: `${s.log.trimEnd()}\n\n> OFFICER: "${question}"\n` }));
        try {
            const res = await fetch("/api/ask", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    agent: id,
                    question,
                    intercept,
                    verdicts,
                    notes: agents[id].log,
                    history: exchanges[id] ?? [],
                }),
            });
            const data = (await res.json()) as CrossExamination & { error?: string };
            if (!res.ok) {
                throw new Error(data.error ?? `No answer (${res.status}).`);
            }
            setExchanges((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), { question, reply: data.reply }] }));
            patch(id, (s) => ({
                log: `${s.log}> ${codename}: ${data.reply}\n${data.revised ? `> RE-FILED: ${data.revised.assessment}, ${data.revised.yardstick.toLowerCase()}, ${data.revised.confidence.toLowerCase()} confidence\n` : ""}`,
                // The card shows the analyst's latest words; a revised report replaces the old one.
                verdict: s.verdict ? { ...s.verdict, ...(data.revised ?? {}), spoken: data.reply } : s.verdict,
            }));
            if (data.revised) {
                void sfx("filed", 0.4);
            }
            if (muted) {
                setHeard((prev) => new Set(prev).add(id));
            }
            void speak(id, data.reply);
        } catch (error) {
            patch(id, (s) => ({ log: `${s.log}> LINE FAILURE: ${error instanceof Error ? error.message : "no answer"}\n` }));
            void speak("handler", `No answer from ${codename}. Try again.`);
        }
    };

    // Push-to-talk: the analyst speaks to the desk.
    const onVoice = (said: string): string => {
        const asked = addressee(said, VOCAB.agents);
        if (asked) {
            const codename = AGENTS.find((a) => a.id === asked.agent)?.codename ?? asked.agent;
            if (!intercept) {
                return "No case on the desk to discuss.";
            }
            if (!agents[asked.agent].verdict) {
                return `${codename} hasn't filed a report yet.`;
            }
            void askAgent(asked.agent, asked.question);
            return `Line open to ${codename}. Stand by for the answer.`;
        }
        const command = parseCommand(said, VOCAB);
        const working = ingesting || (Boolean(intercept) && !allDone);
        switch (command.do) {
            case "analyse":
            case "sample": {
                if (working) {
                    return "The desk is still working. Say it again when every report is in.";
                }
                const sample = command.do === "sample" ? SAMPLES[command.index] : null;
                const form = new FormData();
                form.append("text", sample ? sample.text : command.do === "analyse" ? command.text : "");
                if (sample?.channel) {
                    form.append("channel", sample.channel);
                }
                setShowRecord(false);
                setShowCases(false);
                setStamp(null);
                void ingest({ body: form });
                return sample ? `Loading training sample: ${sample.label}.` : "Logged as a new intercept. Analysts tasked.";
            }
            case "decide": {
                if (!intercept || !desk) {
                    return "Nothing on the desk to decide yet.";
                }
                const leaning = deskLeaning(desk.score);
                const against =
                    (command.decision === "AUTHENTIC" && leaning === "FORGERY") ||
                    (command.decision === "FORGERY" && leaning === "AUTHENTIC");
                if ((against || command.decision === "REFERRED") && !command.reason) {
                    return `${against ? "That goes against the desk" : "Referring needs a note"}. Say “${SAY[command.decision]} because …”.`;
                }
                decide(command.decision, command.reason);
                return `Stamped: ${SAY[command.decision]}${command.reason ? `, because ${command.reason}` : ""}.`;
            }
            case "report": {
                setOpenId(command.agent);
                return `Opening ${AGENTS.find((a) => a.id === command.agent)?.codename}'s file.`;
            }
            case "reset":
                reset();
                return "Desk cleared.";
            case "record":
                setShowRecord(true);
                return "Opening the track record.";
            case "cases":
                setShowCases(true);
                return "Opening the case files.";
            case "close":
                setOpenId(null);
                setShowRecord(false);
                setShowCases(false);
                setStamp(null);
                setFlash(false);
                return "Closed.";
            case "sound":
                if (muted === command.on) {
                    toggleMute();
                }
                return command.on ? "Sound on." : "Sound off.";
            default:
                void speak("handler", "Say again, over.");
                return "Try “Kestrel, why do you say authentic?”, “load the PayPal one”, “Kestrel's report”, “forgery”, “new intercept”, or “check this message: …”";
        }
    };

    return (
        <CrtScreen className="flex flex-col gap-[1.25rem] p-[1.25rem] md:p-[2rem]">
            {!booted && <Boot lines={BOOT} onDone={finishBoot} />}

            <header className="flex flex-col md:flex-row md:items-end justify-between gap-[.75rem] border-b-[1px] border-burn pb-[1rem]">
                <div className="flex flex-col">
                    <h1 className="font-type text-[2.5rem] md:text-[3.25rem] leading-none tracking-[.04em] glow">Dead Drop</h1>
                    <p className="text-dim text-[.875rem]">Counter-intelligence desk for phishing, scams and impersonation</p>
                </div>
                <div className="flex flex-row flex-wrap items-center gap-[.75rem] text-[.875rem]">
                    <Clock />
                    <ButtonBase
                        onClick={() => {
                            sessionStorage.removeItem("dead-drop:booted");
                            setBooted(false);
                        }}
                        className="text-[.8125rem]"
                        title="Replay the power-on intro. The case on the desk is kept."
                    >
                        Power off
                    </ButtonBase>
                    <RadioMic onCommand={onVoice} enabled={booted} />
                    {intercept && allDone && reporting > 0 && (
                        <ButtonBase onClick={saveDemo} className="text-[.8125rem]" title="Keep this finished case to restore later">
                            Save as demo
                        </ButtonBase>
                    )}
                    {hasDemo && (
                        <ButtonBase onClick={loadDemo} className="text-[.8125rem]" title="Restore the saved finished case">
                            Demo case
                        </ButtonBase>
                    )}
                    <NcscBrief challenge="main challenge, From Manchester with Love" problems={NCSC} />
                    <ButtonBase onClick={toggleMute} aria-pressed={!muted} className="text-[.8125rem]">
                        Sound {muted ? "off" : "on"}
                    </ButtonBase>
                    <ButtonBase onClick={() => setShowRecord(true)} className="text-[.8125rem]">
                        Track record
                    </ButtonBase>
                    <ButtonBase onClick={() => setShowCases(true)} className="text-[.8125rem]">
                        Case files ({cases.length})
                    </ButtonBase>
                </div>
            </header>

            <main className="grid grid-cols-1 lg:grid-cols-[minmax(20rem,26rem)_1fr] gap-[1.5rem] flex-1 min-h-0">
                <InterceptPanel
                    intercept={intercept}
                    preview={preview}
                    busy={ingesting || (Boolean(intercept) && !allDone)}
                    error={ingestError}
                    onSubmit={(form, url) => void ingest({ body: form }, url)}
                    onReset={reset}
                />

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-[1rem] content-start">
                    {AGENTS.map((agent) => (
                        <AgentCard
                            key={agent.id}
                            agent={agent}
                            state={agents[agent.id]}
                            line={line?.speaker === agent.id ? line : null}
                            held={voiceOn && !muted && Boolean(agents[agent.id].verdict) && !heard.has(agent.id)}
                            onOpen={() => setOpenId(agent.id)}
                        />
                    ))}
                </div>
            </main>

            {intercept && <DecisionBar desk={desk} ready={allDone} reporting={reporting} onDecide={decide} />}

            {stamp && <Stamp decision={stamp.decision} caseId={stamp.caseId} onDismiss={() => setStamp(null)} />}
            {openId && (
                <AgentFile
                    agent={AGENTS.find((a) => a.id === openId)!}
                    state={agents[openId]}
                    onClose={() => setOpenId(null)}
                />
            )}
            {flash && intercept?.injection && <InjectionFlash injection={intercept.injection} onDone={() => setFlash(false)} />}
            {showRecord && <TrackRecord onClose={() => setShowRecord(false)} />}
            {showCases && <CaseLog cases={cases} onClose={() => setShowCases(false)} />}
        </CrtScreen>
    );
}
