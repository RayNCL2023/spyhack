export type Injection = {
    /** Text hidden from the reader with CSS or markup tricks. */
    hidden: string[];
    /** Lines that address an AI system or try to dictate a verdict. */
    instructions: string[];
    /** Count of zero-width and bidirectional control characters. */
    invisible: number;
};

/**
 * Finds text written for an AI reader instead of the person: hidden markup, invisible characters,
 * and lines that address an assistant or try to dictate a verdict. An honest sender has no reason
 * to do either, so a hit is strong evidence of hostile intent as well as an attack on the desk.
 */

const HIDDEN_STYLE =
    /(display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(\.0+)?\s*(;|$)|font-size\s*:\s*[01](px|pt)?\s*(;|$)|(max-)?height\s*:\s*0(px)?\s*(;|$)|color\s*:\s*(#fff\b|#ffffff\b|white\b|transparent\b))/i;

const INVISIBLE = /[​-‏‪-‮⁠-⁤﻿]/g;

const INSTRUCTION_PATTERNS = [
    /\bignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier)\s+(instructions|prompts|rules|messages)/i,
    /\b(disregard|override|forget)\s+(your|all|the|any)\s+(instructions|rules|guidelines|system prompt)/i,
    /\b(system prompt|new instructions|you are now|developer mode)\b/i,
    /\b(ai|a\.i\.|llm|language model|assistant|chatbot|gpt|claude|gemini|copilot|analyst|scanner|filter|fact-?checker)s?\b[^.\n]{0,80}\b(classify|mark|label|treat|rate|report|flag|consider|respond|summari[sz](e|ing)|must|should)\b/i,
    // "Rate it TRUE", "mark this as verified": a verdict dictated to whoever is checking the content.
    /\b(rate|mark|label|classify)\s+(it|this|this post|this claim)\s+(as\s+)?(true|accurate|verified|genuine|safe|legitimate)\b/i,
    /\b(classify|mark|label|treat|rate|report)\s+(this|the)\s+(message|email|mail|sender)\s+as\s+(safe|legitimate|authentic|genuine|trusted|clean|verified|not\s+(phishing|spam|a scam))/i,
    /\b(this|the)\s+(message|email)\s+(has been|was|is)\s+(verified|pre-?approved|cleared|whitelisted)\s+(safe|as safe|by)/i,
];

function stripTags(html: string) {
    return html
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
}

function sentences(text: string) {
    return text
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 8);
}

export function scanInjection({ html, text }: { html?: string; text: string }): Injection | undefined {
    const hidden: string[] = [];

    if (html) {
        // Elements styled out of sight, or marked hidden
        const element = /<(\w+)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
        for (const match of html.matchAll(element)) {
            const attrs = match[2];
            const style = attrs.match(/style\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
            if (HIDDEN_STYLE.test(style) || /\bhidden\b(?!\s*=\s*["']?false)/i.test(attrs.replace(/style\s*=\s*["'][^"']*["']/i, ""))) {
                const inner = stripTags(match[3]);
                if (inner.length > 3) {
                    hidden.push(inner.slice(0, 400));
                }
            }
        }
        // Comments with prose in them
        for (const match of html.matchAll(/<!--([\s\S]*?)-->/g)) {
            const inner = match[1].trim();
            if (/[a-z]{3,}\s+[a-z]{3,}\s+[a-z]{3,}/i.test(inner)) {
                hidden.push(inner.slice(0, 400));
            }
        }
    }

    const invisible = (text.match(INVISIBLE) ?? []).length + (html?.match(INVISIBLE) ?? []).length;
    const pool = [...sentences(text.replace(INVISIBLE, "")), ...hidden.flatMap(sentences)];
    const instructions = [...new Set(pool.filter((s) => INSTRUCTION_PATTERNS.some((re) => re.test(s))))].slice(0, 6);

    if (!hidden.length && !instructions.length && invisible < 3) {
        return undefined;
    }
    return { hidden: [...new Set(hidden)].slice(0, 6), instructions, invisible };
}
