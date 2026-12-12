import Anthropic from "@anthropic-ai/sdk";

/** Opus by default. Set CLAUDE_MODEL=claude-haiku-5-5 in .env.local for cheap test runs. */
export const MODEL = process.env.CLAUDE_MODEL?.trim() || "claude-opus-5-5";

/** Server-side fallback when a request is declined: routes by refusal category. Haiku has none. */
export const FALLBACK: { betas?: Anthropic.Beta.AnthropicBeta[]; fallbacks?: "default" } = MODEL.startsWith("claude-haiku")
    ? {}
    : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };

let client: Anthropic | null = null;

export function claude() {
    if (!client) {
        client = new Anthropic();
    }

    return client;
}
