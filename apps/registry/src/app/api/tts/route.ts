import { hasElevenLabs, synthesise, type Speaker } from "@engine/lib/elevenlabs";

const SPEAKERS: Speaker[] = ["harvest", "ledger", "redcell", "herald", "handler"];

export async function GET() {
    return Response.json({ enabled: hasElevenLabs() });
}

export async function POST(request: Request) {
    if (!hasElevenLabs()) {
        return Response.json({ error: "Voice disabled." }, { status: 501 });
    }

    const { speaker, text } = (await request.json()) as { speaker: Speaker; text: string };

    if (!SPEAKERS.includes(speaker) || !text?.trim()) {
        return Response.json({ error: "Bad voice request." }, { status: 400 });
    }

    try {
        const res = await synthesise(speaker, text.slice(0, 1200));
        return new Response(res.body, {
            headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
        });
    } catch (error) {
        return Response.json(
            { error: error instanceof Error ? error.message : "Voice failed." },
            { status: 502 },
        );
    }
}
