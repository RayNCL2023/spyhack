import type { AgentSpec } from "./agentRunner";
import type { AgentId, Intercept, Verdict } from "./types";

function claimText(i: Intercept, max = 6000) {
    return `"""
${i.body.slice(0, max)}
"""`;
}

function source(i: Intercept) {
    return [
        `FORMAT: ${i.kind === "voice" ? "voice note (transcribed)" : i.kind === "screenshot" ? `screenshot (${i.channel.toLowerCase()})` : i.channel.toLowerCase()}`,
        `CLAIMED SOURCE / SPEAKER: ${[i.sender.name, i.sender.address].filter(Boolean).join(" ") || "(unknown)"}`,
        i.sentAt ? `DATED: ${i.sentAt}` : null,
        i.links.length ? `LINKS: ${i.links.slice(0, 10).map((l) => l.href).join(", ")}` : null,
    ]
        .filter(Boolean)
        .join("\n");
}

function lantern(i: Intercept): AgentSpec {
    return {
        codename: "LANTERN",
        effort: "medium",
        webSearch: true,
        brief: `Discipline: FACT-CHECKER. Identify the single core factual claim (or at most two), state it plainly in your first log line, then test it with web search against reliable sources: official statistics, primary documents, reputable news outlets, established fact-checkers. Check dates: an old true story recirculated as new is misleading. Distinguish "false", "missing context" and "unproven". Cite the source domain for anything you rely on. You are not shown who posted it; judge the claim itself.`,
        evidence: `CLAIM:
${claimText(i)}`,
    };
}

function echo(i: Intercept): AgentSpec {
    return {
        codename: "ECHO",
        effort: "low",
        brief: `Discipline: PROPAGANDA ANALYST. You read only the wording. You do not check facts and are not shown the source. Identify manipulation techniques by name where present: fear or outrage hooks, false urgency ("share before it's deleted"), fake experts, cherry-picking, false dichotomy, whataboutism, conspiracy framing, loaded language, unverifiable "insider" sourcing, calls to action. Equally, note the marks of careful honest writing: hedged claims, named and checkable sources, proportionate tone. Your probability reflects how strongly the wording behaves like disinformation, so keep confidence modest: honest people can write badly.`,
        evidence: `WORDING:
${claimText(i)}`,
    };
}

function tracer(i: Intercept): AgentSpec {
    const voice = i.kind === "voice";
    return {
        codename: "TRACER",
        effort: "medium",
        webSearch: true,
        brief: `Discipline: PROVENANCE. You establish where this came from and whether its packaging can be trusted, not whether the claim is true. Use web search to find the earliest appearance of the content or quote, and whether the claimed source actually said or published it. Weigh account signals and visual oddities noted from the screenshot (missing verification, odd handles, mismatched fonts, cropped context). ${voice ? "This is a voice note: you only have a transcript, so you cannot hear the voice. Judge whether the claimed speaker plausibly said this (does it match their known positions and public statements, has a fake of them circulated before, does it ask for money or urgent action as voice-clone scams do). Say plainly that voice authenticity cannot be confirmed from a transcript." : ""}`,
        evidence: `${source(i)}

${i.visualNotes?.length ? `VISUAL NOTES FROM THE SCREENSHOT READER:\n${i.visualNotes.map((n) => `- ${n}`).join("\n")}\n\n` : ""}CONTENT:
${claimText(i, 4000)}

INTAKE NOTES:
${i.notes.join("\n") || "(none)"}`,
    };
}

function redcell(i: Intercept, prior: Partial<Record<AgentId, Verdict>>): AgentSpec {
    const reports = Object.entries(prior)
        .map(([id, v]) => `${id.toUpperCase()}: ${v.assessment}, ${v.yardstick}, confidence ${v.confidence}\n  ${v.evidence.join("\n  ")}`)
        .join("\n\n");

    return {
        codename: "RED CELL",
        effort: "medium",
        brief: `Discipline: DEVIL'S ADVOCATE (red cell). The other analysts have reported. Stop the bureau falling into groupthink: build the strongest honest case for the opposite of the majority view. If they call it false, could it be true, partly true, or a fair simplification? If they call it true, could it be outdated, out of context, or a fabrication that borrows true details? Point out where the analysts disagree or over-weight weak evidence. Then give your own verdict. Do not invent facts.`,
        evidence: `${source(i)}

CONTENT:
${claimText(i, 4000)}

BUREAU REPORTS:
${reports || "(no other reports arrived)"}`,
    };
}

export async function buildSpec(
    id: AgentId,
    intercept: Intercept,
    prior: Partial<Record<AgentId, Verdict>>,
): Promise<AgentSpec> {
    switch (id) {
        case "lantern":
            return lantern(intercept);
        case "echo":
            return echo(intercept);
        case "tracer":
            return tracer(intercept);
        case "redcell":
            return redcell(intercept, prior);
    }
}
