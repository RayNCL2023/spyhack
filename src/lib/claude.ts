import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-5-5";

/** Server-side fallback when a request is declined: routes by refusal category. */
export const FALLBACK = {
    betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
    fallbacks: "default" as const,
};

let client: Anthropic | null = null;

export function claude() {
    if (!client) {
        client = new Anthropic();
    }

    return client;
}
