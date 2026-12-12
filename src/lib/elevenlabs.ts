import type { AgentId } from "./types";

const API = "https://api.elevenlabs.io/v1";

export type Speaker = AgentId | "handler";

/** Premade ElevenLabs voices. Override any of them with ELEVENLABS_VOICE_<NAME>. */
const DEFAULT_VOICES: Record<Speaker, string> = {
    harvest: "onwK4e9ZLuTAKqWW03F9", // Daniel: clipped British broadcaster
    ledger: "Xb7hH8MSUJpSbSDYk0k2", // Alice: crisp British
    herald: "JBFqnCBsd6RMkjVDRZzb", // George: warm, older British
    redcell: "N2lVS1w4EtoT3dr4eOWO", // Callum: gravelly
    handler: "pNInz6obpgDQGcFmaJgB", // Adam: deep narrator
};

export function hasElevenLabs() {
    return Boolean(process.env.ELEVENLABS_API_KEY);
}

function voiceFor(speaker: Speaker) {
    return (
        process.env[`ELEVENLABS_VOICE_${speaker.toUpperCase()}`] ??
        DEFAULT_VOICES[speaker]
    );
}

export async function synthesise(speaker: Speaker, text: string) {
    const res = await fetch(
        `${API}/text-to-speech/${voiceFor(speaker)}?output_format=mp3_44100_128`,
        {
            method: "POST",
            headers: {
                "xi-api-key": process.env.ELEVENLABS_API_KEY!,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                text,
                model_id: process.env.ELEVENLABS_TTS_MODEL ?? "eleven_flash_v2_5",
                voice_settings: { stability: 0.55, similarity_boost: 0.75 },
            }),
        },
    );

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
