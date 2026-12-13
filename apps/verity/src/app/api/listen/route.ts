import { hasElevenLabs, transcribe } from "@engine/lib/elevenlabs";

/** Push-to-talk: a short recording in, the words out. */
export async function POST(request: Request) {
    if (!hasElevenLabs()) {
        return Response.json({ error: "Voice commands need ELEVENLABS_API_KEY." }, { status: 501 });
    }

    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || file.size > 5_000_000) {
        return Response.json({ error: "No transmission received." }, { status: 400 });
    }

    try {
        const { text } = await transcribe(file, file.name || "radio.webm");
        // Drop sound-event tags such as "(static)" or "[laughs]".
        return Response.json({ text: text.replace(/[([][^)\]]*[)\]]/g, "").replace(/\s+/g, " ").trim() });
    } catch (error) {
        return Response.json({ error: error instanceof Error ? error.message : "Decoding failed." }, { status: 502 });
    }
}
