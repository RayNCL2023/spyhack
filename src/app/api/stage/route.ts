import { runStage } from "@/lib/stageRunner";
import { buildStage, type StagePayload } from "@/lib/stages";
import type { StageId } from "@/lib/types";

export const maxDuration = 300;

const STAGES: StageId[] = ["collect", "analyse", "challenge", "brief"];

export async function POST(request: Request) {
    const body = (await request.json()) as { stage: StageId; payload: StagePayload };

    if (!STAGES.includes(body.stage) || !body.payload?.requirement?.question?.trim()) {
        return Response.json({ error: "Unknown stage or missing requirement." }, { status: 400 });
    }

    return new Response(runStage(buildStage(body.stage, body.payload)), {
        headers: {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
        },
    });
}
