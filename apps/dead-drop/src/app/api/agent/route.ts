import { runAgent } from "@/lib/agentRunner";
import { buildSpec } from "@/lib/roster";
import type { AgentId, Intercept, Verdict } from "@/lib/types";

export const maxDuration = 300;

const IDS: AgentId[] = ["kestrel", "magpie", "curator", "redcell"];

export async function POST(request: Request) {
    const body = (await request.json()) as {
        agent: AgentId;
        intercept: Intercept;
        prior?: Partial<Record<AgentId, Verdict>>;
    };

    if (!IDS.includes(body.agent) || !body.intercept?.id) {
        return Response.json({ error: "Unknown agent or intercept." }, { status: 400 });
    }

    const spec = await buildSpec(body.agent, body.intercept, body.prior ?? {});

    return new Response(runAgent(spec), {
        headers: {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
        },
    });
}
