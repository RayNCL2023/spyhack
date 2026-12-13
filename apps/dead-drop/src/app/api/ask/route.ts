import Anthropic from "@anthropic-ai/sdk";
import { crossExamine, type Exchange } from "@/lib/crossExamine";
import type { AgentId, Intercept, Verdict } from "@/lib/types";

export const maxDuration = 60;

const IDS: AgentId[] = ["kestrel", "magpie", "curator", "redcell"];

/** The officer questions one analyst about its report. */
export async function POST(request: Request) {
    const body = (await request.json()) as {
        agent: AgentId;
        question: string;
        intercept: Intercept;
        verdicts: Partial<Record<AgentId, Verdict>>;
        notes?: string;
        history?: Exchange[];
    };

    if (!IDS.includes(body.agent) || !body.intercept?.id || !body.question?.trim()) {
        return Response.json({ error: "Unknown analyst, case or question." }, { status: 400 });
    }

    try {
        const answer = await crossExamine({
            agent: body.agent,
            question: body.question,
            intercept: body.intercept,
            verdicts: body.verdicts ?? {},
            notes: body.notes ?? "",
            history: body.history ?? [],
        });
        return Response.json(answer);
    } catch (error) {
        const message =
            error instanceof Anthropic.APIError
                ? `Analysis service error ${error.status}: ${error.message}`
                : error instanceof Error
                  ? error.message
                  : "The line went dead.";
        return Response.json({ error: message }, { status: 502 });
    }
}
