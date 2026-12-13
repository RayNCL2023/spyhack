"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ButtonBase from "@/components/(buttons)/ButtonBase";
import NcscBrief, { type Problem } from "@/components/(station)/NcscBrief";
import ButtonPrimary from "@/components/(buttons)/ButtonPrimary";
import CrtScreen from "@/components/(crt)/CrtScreen";
import AchMatrix from "@/components/(station)/AchMatrix";
import Boot from "@/components/(station)/Boot";
import CycleRail from "@/components/(station)/CycleRail";
import Dossier from "@/components/(station)/Dossier";
import OfficerPanel, { type OfficerState } from "@/components/(station)/OfficerPanel";
import RadioMic from "@/components/(station)/RadioMic";
import SourceRegister from "@/components/(station)/SourceRegister";
import Stamp from "@/components/(station)/Stamp";
import { onSpeakerChange, setMuted, sfx, speak, stopVoices, thud, tick } from "@/lib/audio";
import { CYCLE, OFFICERS, SAMPLE_REQUIREMENTS, type CycleKey } from "@/lib/officers";
import { parseCommand } from "@/lib/commands";
import { streamStage } from "@/lib/streamStage";
import type { AgentId, Analysis, Briefing, Challenge, Intercept, Requirement, Source } from "@/lib/types";

const BOOT = [
    "THE REGISTRY  station-chief console",
    "",
    "> direction ........ ready",
    "> collection ....... HARVEST on watch",
    "> analysis ......... LEDGER on watch",
    "> red team ......... RED CELL on watch",
    "> dissemination .... HERALD on watch",
    "",
    "Ask a question. The station runs the full intelligence cycle,",
    "and you sign off every stage.",
];

const idleOfficers = (): Record<AgentId, OfficerState> => ({
    harvest: { status: "idle", log: "" },
    ledger: { status: "idle", log: "" },
    redcell: { status: "idle", log: "" },
    herald: { status: "idle", log: "" },
});

const STAGE_OFFICER: Record<CycleKey, AgentId> = {
    direction: "harvest",
    collection: "harvest",
    processing: "harvest",
    analysis: "ledger",
    dissemination: "herald",
};

function reference() {
    return `RG-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

const NCSC: Problem[] = [
    { code: "AI1", question: "How can organisations re-design cyber defence workflows to maximise the benefits of agentic AI?", answer: "The whole intelligence cycle runs with an AI officer per stage: collection, grading, analysis of competing hypotheses, red-team review and briefing." },
    { code: "AI7", question: "How can data-driven methods improve cyber security analysis, posture and resilience at national scale?", answer: "Sources are graded on the Admiralty scale and hypotheses are scored in code, so the judgement can be traced to its evidence." },
    { code: "AI4", question: "How should autonomous or semi-autonomous cyber defence systems be evaluated and assured?", answer: "Every judgement carries a UK yardstick probability and a separate confidence, a red team challenges it, and a human approves release." },
    { code: "Theme", question: "Human-AI teaming: where human judgement remains essential", answer: "The analyst sets the question, can exclude sources or add their own, and nothing is released until they approve it." },
];

export default function () {
    const [booted, setBooted] = useState(true);
    const [view, setView] = useState<CycleKey>("direction");
    const [reached, setReached] = useState(0);
    const [requirement, setRequirement] = useState<Requirement>({ question: "", context: "" });
    const [officers, setOfficers] = useState(idleOfficers);
    const [focus, setFocus] = useState<AgentId>("harvest");
    const [sources, setSources] = useState<Source[]>([]);
    const [gaps, setGaps] = useState<string[]>([]);
    const [analysis, setAnalysis] = useState<Analysis>();
    const [challenge, setChallenge] = useState<Challenge>();
    const [briefing, setBriefing] = useState<Briefing>();
    const [stale, setStale] = useState(false);
    const [adding, setAdding] = useState(false);
    const [addError, setAddError] = useState<string>();
    const [ref, setRef] = useState("");
    const [released, setReleased] = useState(false);
    const [speaking, setSpeaking] = useState<string | null>(null);
    const [muted, setMutedState] = useState(false);
    const [hasDemo, setHasDemo] = useState(false);
    const abort = useRef<AbortController | null>(null);

    useEffect(() => {
        setBooted(sessionStorage.getItem("registry:booted") === "1");
        setHasDemo(Boolean(localStorage.getItem("registry:demo")));
        setRef(reference());
        onSpeakerChange((line) => setSpeaking(line?.speaker ?? null));
    }, []);

    const finishBoot = useCallback(() => {
        sessionStorage.setItem("registry:booted", "1");
        setBooted(true);
    }, []);

    const patch = (id: AgentId, change: Partial<OfficerState> | ((s: OfficerState) => Partial<OfficerState>)) =>
        setOfficers((prev) => ({ ...prev, [id]: { ...prev[id], ...(typeof change === "function" ? change(prev[id]) : change) } }));

    const busy = Object.values(officers).some((o) => o.status === "working");

    // Demo snapshot: a finished run, saved in this browser and restored in one click.
    const saveDemo = () => {
        localStorage.setItem(
            "registry:demo",
            JSON.stringify({ view, reached, requirement, officers, focus, sources, gaps, analysis, challenge, briefing, stale, ref }),
        );
        setHasDemo(true);
    };
    const loadDemo = () => {
        const saved = localStorage.getItem("registry:demo");
        if (!saved) {
            return;
        }
        const snap = JSON.parse(saved);
        abort.current?.abort();
        stopVoices();
        setView(snap.view);
        setReached(snap.reached);
        setRequirement(snap.requirement);
        setOfficers(snap.officers);
        setFocus(snap.focus);
        setSources(snap.sources);
        setGaps(snap.gaps);
        setAnalysis(snap.analysis);
        setChallenge(snap.challenge);
        setBriefing(snap.briefing);
        setStale(snap.stale);
        setRef(snap.ref);
        setReleased(false);
    };

    async function run<T>(id: AgentId, stage: "collect" | "analyse" | "challenge" | "brief", payload: Parameters<typeof streamStage>[1]) {
        const controller = new AbortController();
        abort.current = controller;
        setFocus(id);
        patch(id, { status: "working", log: "", error: undefined });
        try {
            const result = await streamStage<T>(
                stage,
                payload,
                (text) => {
                    tick();
                    patch(id, (s) => ({ log: s.log + text }));
                },
                controller.signal,
            );
            patch(id, { status: "done" });
            return result;
        } catch (error) {
            if (!controller.signal.aborted) {
                patch(id, { status: "failed", error: error instanceof Error ? error.message : "Line failure." });
            }
            return null;
        }
    }

    const collect = async (req: Requirement = requirement) => {
        if (!req.question.trim()) {
            return;
        }
        stopVoices();
        void sfx("intercept", 0.5);
        setReached(1);
        setView("collection");
        setAnalysis(undefined);
        setChallenge(undefined);
        setBriefing(undefined);
        setReleased(false);
        const result = await run<{ sources: Source[]; gaps: string[] }>("harvest", "collect", { requirement: req });
        if (!result) {
            return;
        }
        void sfx("filed", 0.3);
        setSources(result.sources.map((s) => ({ ...s, included: true })));
        setGaps(result.gaps);
        setReached(2);
        setView("processing");
        void speak("harvest", `Collection complete. ${result.sources.length} sources filed for grading.`);
    };

    const analyse = async () => {
        setReached((r) => Math.max(r, 3));
        setView("analysis");
        setChallenge(undefined);
        setStale(false);
        const result = await run<Analysis>("ledger", "analyse", { requirement, sources });
        if (!result) {
            return;
        }
        void sfx("filed", 0.3);
        setAnalysis(result);
        void speak("ledger", result.judgement);
        const review = await run<Challenge>("redcell", "challenge", { requirement, sources, analysis: result });
        if (review) {
            void sfx("filed", 0.3);
            setChallenge(review);
            void speak("redcell", review.stands ? `The judgement stands. ${review.alternative}` : `The judgement does not stand. ${review.alternative}`);
        }
    };

    const disseminate = async () => {
        setReached(4);
        setView("dissemination");
        setReleased(false);
        const result = await run<Briefing>("herald", "brief", { requirement, sources, analysis, challenge });
        if (!result) {
            return;
        }
        void sfx("filed", 0.3);
        setBriefing(result);
        void speak("herald", result.spoken);
    };

    const addMaterial = async (form: FormData) => {
        setAdding(true);
        setAddError(undefined);
        try {
            const res = await fetch("/api/ingest", { method: "POST", body: form });
            const data = (await res.json()) as { intercept?: Intercept; error?: string };
            if (!res.ok || !data.intercept) {
                throw new Error(data.error ?? `Filing failed (${res.status}).`);
            }
            const i = data.intercept;
            setSources((prev) => [
                ...prev,
                {
                    id: `S${prev.length + 1}`,
                    title: i.subject ?? `${i.body.slice(0, 70)}${i.body.length > 70 ? "…" : ""}`,
                    url: i.links[0]?.href ?? "",
                    publisher: [i.sender.name, i.sender.address].filter(Boolean).join(" ") || (i.kind === "voice" ? "Voice note" : "Analyst submission"),
                    date: i.sentAt ?? "",
                    summary: i.body.slice(0, 400),
                    reliability: "F",
                    credibility: "6",
                    gradeReason: "Added by the analyst. Not yet graded.",
                    included: true,
                    analystAdded: true,
                },
            ]);
            if (analysis) {
                setStale(true);
            }
        } catch (error) {
            setAddError(error instanceof Error ? error.message : "Filing failed.");
        } finally {
            setAdding(false);
        }
    };

    const updateSource = (id: string, change: Partial<Source>) => {
        setSources((prev) => prev.map((s) => (s.id === id ? { ...s, ...change } : s)));
        if (analysis) {
            setStale(true);
        }
    };

    const restart = () => {
        abort.current?.abort();
        stopVoices();
        setOfficers(idleOfficers());
        setSources([]);
        setGaps([]);
        setAnalysis(undefined);
        setChallenge(undefined);
        setBriefing(undefined);
        setReleased(false);
        setReached(0);
        setView("direction");
        setRef(reference());
    };

    const approve = () => {
        stopVoices();
        thud();
        setReleased(true);
        void speak("handler", "Briefing approved and released.");
    };

    // Push-to-talk: the station chief dictates the question or gives orders.
    const onVoice = (said: string): string => {
        const command = parseCommand(said, view === "direction");
        switch (command.do) {
            case "question": {
                const next = { ...requirement, question: command.text };
                setRequirement(next);
                setView("direction");
                if (command.go && !busy) {
                    void collect(next);
                    return "Question logged. HARVEST tasked with collection.";
                }
                return "Question logged. Say “task collection” when ready.";
            }
            case "context":
                setRequirement((r) => ({ ...r, context: command.text }));
                return "Decision noted.";
            case "example": {
                const example = SAMPLE_REQUIREMENTS[command.index];
                if (!example) {
                    return "There are three examples. Say “example one”, “two” or “three”.";
                }
                setRequirement(example);
                setView("direction");
                return `Example loaded: ${example.question}`;
            }
            case "collect":
                if (busy || !requirement.question.trim()) {
                    return busy ? "Officers are still working." : "Dictate the question first: “the question is …”.";
                }
                void collect();
                return "HARVEST tasked with collection.";
            case "analyse":
                if (busy || !sources.some((src) => src.included !== false)) {
                    return busy ? "Officers are still working." : "No graded sources to analyse yet.";
                }
                void analyse();
                return "LEDGER tasked with analysis. RED CELL will challenge it.";
            case "brief":
                if (busy || !analysis) {
                    return busy ? "Officers are still working." : "Run the analysis before briefing.";
                }
                void disseminate();
                return "HERALD is drafting the briefing.";
            case "read":
                if (!briefing) {
                    return "No briefing to read yet.";
                }
                void speak("herald", briefing.spoken);
                return "HERALD reading the briefing.";
            case "approve":
                if (!briefing) {
                    return "No briefing to approve yet.";
                }
                setView("dissemination");
                approve();
                return "Approved for release.";
            case "restart":
                restart();
                return "New requirement. Station cleared.";
            case "view": {
                const index = CYCLE.findIndex((c) => c.key === command.key);
                if (index > reached) {
                    return "The cycle hasn't reached that stage yet.";
                }
                setView(command.key);
                return `Showing ${CYCLE[index].name.toLowerCase()}.`;
            }
            case "sound":
                if (muted === command.on) {
                    setMuted(!muted);
                    setMutedState(!muted);
                }
                return command.on ? "Sound on." : "Sound off.";
            default:
                void speak("handler", "Say again, over.");
                return "Try “the question is … and task collection”, “run analysis”, “brief me”, “approve for release” or “example two”.";
        }
    };

    // While a stage runs, follow its officer; otherwise show the officer for the stage on screen.
    const officerId: AgentId = busy
        ? focus
        : view === "analysis" && officers.redcell.status !== "idle"
          ? "redcell"
          : STAGE_OFFICER[view];

    return (
        <CrtScreen className="flex flex-col gap-[1.25rem] p-[1.25rem] md:p-[2rem]">
            {!booted && <Boot lines={BOOT} onDone={finishBoot} />}

            <header className="flex flex-col md:flex-row md:items-end justify-between gap-[.75rem]">
                <div className="flex flex-col">
                    <h1 className="font-type text-[2.5rem] md:text-[3.25rem] leading-none tracking-[.04em] glow">The Registry</h1>
                    <p className="text-dim text-[.875rem]">Station-chief console: run a question through the whole intelligence cycle</p>
                </div>
                <div className="flex flex-row flex-wrap items-center gap-[.75rem]">
                    <span className="text-dim text-[.875rem] tabular-nums">Ref {ref}</span>
                    <ButtonBase
                        onClick={() => {
                            sessionStorage.removeItem("registry:booted");
                            setBooted(false);
                        }}
                        className="text-[.8125rem]"
                        title="Replay the power-on intro. The case on the desk is kept."
                    >
                        Power off
                    </ButtonBase>
                    <RadioMic onCommand={onVoice} enabled={booted} />
                    {briefing && !busy && (
                        <ButtonBase onClick={saveDemo} className="text-[.8125rem]" title="Keep this finished run to restore later">
                            Save as demo
                        </ButtonBase>
                    )}
                    {hasDemo && (
                        <ButtonBase onClick={loadDemo} className="text-[.8125rem]" title="Restore the saved finished run">
                            Demo case
                        </ButtonBase>
                    )}
                    <NcscBrief challenge="Intelligence Evolved" problems={NCSC} />
                    <ButtonBase
                        onClick={() => {
                            setMuted(!muted);
                            setMutedState(!muted);
                        }}
                        aria-pressed={!muted}
                        className="text-[.8125rem]"
                    >
                        Sound {muted ? "off" : "on"}
                    </ButtonBase>
                    {reached > 0 && (
                        <ButtonBase onClick={restart} className="text-[.8125rem]">
                            New requirement
                        </ButtonBase>
                    )}
                </div>
            </header>

            <CycleRail current={view} reached={reached} onSelect={setView} />

            <main className="grid grid-cols-1 lg:grid-cols-[1fr_24rem] gap-[1.5rem] flex-1 min-h-0">
                <section aria-label={CYCLE.find((c) => c.key === view)?.name} className="flex flex-col gap-[1.25rem] min-w-0">
                    {view === "direction" && (
                        <form
                            className="flex flex-col gap-[1rem] max-w-[48rem]"
                            onSubmit={(e) => {
                                e.preventDefault();
                                void collect();
                            }}
                        >
                            <h2 className="font-type text-[1.6rem] glow">What do you need to know?</h2>
                            <label htmlFor="question" className="text-[.875rem] text-dim">
                                Key question. One question, phrased so it can be answered with a judgement.
                            </label>
                            <textarea
                                id="question"
                                required
                                rows={3}
                                value={requirement.question}
                                onChange={(e) => setRequirement((r) => ({ ...r, question: e.target.value }))}
                                className="scroll-quiet bg-transparent border-[1px] border-dim p-[.75rem] text-[1.1rem] focus:border-phosphor outline-none"
                            />
                            <label htmlFor="context" className="text-[.875rem] text-dim">
                                What decision rests on the answer? (optional)
                            </label>
                            <input
                                id="context"
                                value={requirement.context}
                                onChange={(e) => setRequirement((r) => ({ ...r, context: e.target.value }))}
                                className="bg-transparent border-[1px] border-burn px-[.75rem] py-[.6rem] text-[1rem] focus:border-phosphor outline-none"
                            />
                            <ButtonPrimary type="submit" disabled={busy || !requirement.question.trim()} className="self-start">
                                Task collection
                            </ButtonPrimary>
                            <div className="flex flex-col gap-[.5rem] pt-[.5rem]">
                                <p className="text-[.8125rem] text-dim">Example requirements</p>
                                <div className="flex flex-col gap-[.4rem]">
                                    {SAMPLE_REQUIREMENTS.map((s) => (
                                        <button
                                            key={s.question}
                                            type="button"
                                            onClick={() => setRequirement(s)}
                                            className="text-left text-[.875rem] text-dim hover:text-phosphor cursor-pointer"
                                        >
                                            {`> ${s.question}`}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </form>
                    )}

                    {view === "collection" && (
                        <div className="flex flex-col gap-[.75rem] max-w-[48rem]">
                            <h2 className="font-type text-[1.6rem] glow">Collection under way</h2>
                            <p className="text-dim">HARVEST is searching open sources on: {requirement.question}</p>
                            <p className="text-dim text-[.875rem]">Every source found is graded before it reaches you. Follow the officer&apos;s log on the right.</p>
                            {officers.harvest.status === "failed" && (
                                <ButtonPrimary onClick={() => void collect()} className="self-start">
                                    Retry collection
                                </ButtonPrimary>
                            )}
                        </div>
                    )}

                    {view === "processing" && (
                        <>
                            <div className="flex flex-row flex-wrap items-center justify-between gap-[1rem]">
                                <h2 className="font-type text-[1.6rem] glow">Source register</h2>
                                <ButtonPrimary onClick={() => void analyse()} disabled={busy || !sources.some((s) => s.included !== false)}>
                                    {analysis ? "Re-run analysis" : "Run analysis"}
                                </ButtonPrimary>
                            </div>
                            <SourceRegister sources={sources} gaps={gaps} onChange={updateSource} onAdd={(f) => void addMaterial(f)} adding={adding} />
                            {addError && <p className="text-ink text-[.875rem]">{addError}</p>}
                        </>
                    )}

                    {view === "analysis" && (
                        <>
                            <div className="flex flex-row flex-wrap items-center justify-between gap-[1rem]">
                                <h2 className="font-type text-[1.6rem] glow">Competing hypotheses</h2>
                                <div className="flex flex-row flex-wrap gap-[.5rem]">
                                    {stale && (
                                        <ButtonBase onClick={() => void analyse()} disabled={busy} className="hover:bg-phosphor hover:text-void">
                                            Sources changed: re-run
                                        </ButtonBase>
                                    )}
                                    <ButtonPrimary onClick={() => void disseminate()} disabled={busy || !analysis}>
                                        Draft briefing
                                    </ButtonPrimary>
                                </div>
                            </div>
                            {analysis ? (
                                <AchMatrix analysis={analysis} challenge={challenge} sources={sources} />
                            ) : (
                                <p className="text-dim">LEDGER is building hypotheses and scoring the evidence against each one.</p>
                            )}
                        </>
                    )}

                    {view === "dissemination" && (
                        <>
                            {briefing ? (
                                <>
                                    <div className="flex flex-row flex-wrap gap-[.5rem]">
                                        <ButtonBase onClick={() => void speak("herald", briefing.spoken)} className="hover:bg-phosphor hover:text-void">
                                            Read aloud
                                        </ButtonBase>
                                        <ButtonBase onClick={() => window.print()} className="hover:bg-phosphor hover:text-void">
                                            Print dossier
                                        </ButtonBase>
                                        <ButtonPrimary onClick={approve}>
                                            Approve for release
                                        </ButtonPrimary>
                                    </div>
                                    <Dossier briefing={briefing} requirement={requirement} sources={sources} reference={ref} />
                                </>
                            ) : (
                                <p className="text-dim">HERALD is drafting the briefing.</p>
                            )}
                        </>
                    )}
                </section>

                <OfficerPanel officer={OFFICERS[officerId]} state={officers[officerId]} speaking={speaking === officerId} />
            </main>

            {released && <Stamp label="Released" caption={`Briefing ${ref} approved by the station chief. Click anywhere to continue.`} onDismiss={() => setReleased(false)} />}
        </CrtScreen>
    );
}
