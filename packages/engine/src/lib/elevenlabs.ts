
const API = "https://api.elevenlabs.io/v1";

/** Every analyst across the three desks, plus the handler who runs the radio net. */
export type Speaker = "kestrel" | "magpie" | "curator" | "redcell" | "lantern" | "echo" | "tracer" | "harvest" | "ledger" | "herald" | "handler";

/**
 * The cast: American Cold War voices from the ElevenLabs voice library, each with a delivery cue
 * that eleven_v3 performs rather than reads. Override any voice with ELEVENLABS_VOICE_<NAME>.
 */
const CAST: Record<string, { voice: string; tone: string }> = {
    redcell: { voice: "c8zEhpI2eh8cxYXcpC8r", tone: "low, menacing, unhurried" }, // Tino: noir narrator
    handler: { voice: "QMJTqaMXmGnG8TCm8WQG", tone: "crisp vintage radio announcer" }, // Clyde
    kestrel: { voice: "ToW5f6Q4JNOYHENdBd0v", tone: "quiet, clipped, matter-of-fact" }, // Grant
    magpie: { voice: "V1sMnmZsNBJuEOA7aVqB", tone: "smoky, knowing, a little wry" }, // Rosie
    curator: { voice: "qAZH0aMXY8tw1QufPN0D", tone: "weary, gravelly, deliberate" }, // Flint
    lantern: { voice: "MftN0gvsFPPOYnV3DU0Y", tone: "poised, precise" }, // Celeste
    echo: { voice: "7bkVPISi1Px9rahRsmjF", tone: "dry, faintly amused" }, // Retro Radio Man
    tracer: { voice: "ToW5f6Q4JNOYHENdBd0v", tone: "quiet, clipped, matter-of-fact" }, // Grant
    harvest: { voice: "ToW5f6Q4JNOYHENdBd0v", tone: "quiet, clipped, matter-of-fact" }, // Grant
    ledger: { voice: "qAZH0aMXY8tw1QufPN0D", tone: "weary, gravelly, deliberate" }, // Flint
    herald: { voice: "p0Gik0TBCfzjohLCb7Mr", tone: "1950s newsreel announcer" }, // Andrew
};

const MODEL = process.env.ELEVENLABS_TTS_MODEL ?? "eleven_v3";

export function hasElevenLabs() {
    return Boolean(process.env.ELEVENLABS_API_KEY);
}

export async function synthesise(speaker: Speaker, text: string) {
    const cast = CAST[speaker] ?? CAST.handler;
    const voice = process.env[`ELEVENLABS_VOICE_${speaker.toUpperCase()}`] ?? cast.voice;
    // Only v3 performs [bracketed] cues; older models would read them out.
    const line = MODEL === "eleven_v3" && !text.trimStart().startsWith("[") ? `[${cast.tone}] ${text}` : text;

    const res = await fetch(`${API}/text-to-speech/${voice}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: {
            "xi-api-key": process.env.ELEVENLABS_API_KEY!,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            text: line,
            model_id: MODEL,
            // v3 accepts 0 (creative), 0.5 (natural) or 1 (robust) for stability.
            voice_settings: { stability: MODEL === "eleven_v3" ? 0.5 : 0.4, similarity_boost: 0.8 },
        }),
    });

    if (!res.ok || !res.body) {
        throw new Error(`ElevenLabs TTS ${res.status}: ${await res.text()}`);
    }

    return res;
}

export async function transcribe(file: Blob, filename: string) {
    const form = new FormData();
    form.append("model_id", process.env.ELEVENLABS_STT_MODEL ?? "scribe_v1");
    form.append("file", file, filename);

    const res = await fetch(`${API}/speech-to-text`, {
        method: "POST",
        headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY! },
        body: form,
    });

    if (!res.ok) {
        throw new Error(`ElevenLabs STT ${res.status}: ${await res.text()}`);
    }

    const data = (await res.json()) as {
        text?: string;
        language_code?: string;
    };

    return { text: data.text?.trim() ?? "", language: data.language_code };
}
