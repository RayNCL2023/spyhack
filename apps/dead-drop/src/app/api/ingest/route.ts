import Anthropic from "@anthropic-ai/sdk";
import { hasElevenLabs } from "@engine/lib/elevenlabs";
import {
    ingestBridge,
    ingestEmail,
    ingestScreenshot,
    ingestText,
    ingestVoice,
    looksLikeRawEmail,
} from "@/lib/ingest";
import { scanInjection } from "@engine/lib/injection";
import { verify } from "@/lib/verify";
import type { InterceptChannel } from "@/lib/types";

export const maxDuration = 60;

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

const CHANNELS: InterceptChannel[] = ["EMAIL", "SMS", "WHATSAPP", "INSTAGRAM", "LINKEDIN", "OTHER"];

function fail(message: string, status = 400) {
    return Response.json({ error: message }, { status });
}

async function fromForm(form: FormData) {
    const file = form.get("file");
    const text = form.get("text");

    if (typeof text === "string" && text.trim()) {
        const channel = form.get("channel");
        return looksLikeRawEmail(text)
            ? ingestEmail(text, { pasted: true })
            : ingestText(
                  text,
                  CHANNELS.includes(channel as InterceptChannel)
                      ? (channel as InterceptChannel)
                      : "OTHER",
              );
    }

    if (!(file instanceof File)) {
        throw new Error("Nothing to analyse: attach a file or paste text.");
    }

    const name = file.name.toLowerCase();

    if (name.endsWith(".eml") || file.type === "message/rfc822") {
        return ingestEmail(await file.arrayBuffer());
    }

    if (IMAGE_TYPES.includes(file.type)) {
        return ingestScreenshot(await file.arrayBuffer(), file.type);
    }

    if (file.type.startsWith("audio/") || file.type.startsWith("video/")) {
        if (!hasElevenLabs()) {
            throw new Error("Voice intercepts need ELEVENLABS_API_KEY.");
        }
        const caller = form.get("caller");
        return ingestVoice(file, file.name, typeof caller === "string" ? caller : undefined);
    }

    if (file.type.startsWith("text/") || name.endsWith(".txt")) {
        const content = await file.text();
        return looksLikeRawEmail(content) ? ingestEmail(content) : ingestText(content);
    }

    throw new Error(`Unsupported intercept type: ${file.type || name}`);
}

export async function POST(request: Request) {
    try {
        const type = request.headers.get("content-type") ?? "";
        const intercept = type.includes("application/json")
            ? await ingestBridge(await request.json())
            : await fromForm(await request.formData());

        if (!intercept.body && !intercept.subject) {
            return fail("The intercept is empty.");
        }

        // Emails were verified with their raw source; everything else gets the checks that need no headers.
        intercept.injection ??= scanInjection({ text: `${intercept.subject ?? ""}\n${intercept.body}` });
        intercept.verification ??= await verify(intercept);

        return Response.json({ intercept });
    } catch (error) {
        if (error instanceof Anthropic.APIError) {
            return fail(`Analysis service error ${error.status}: ${error.message}`, 502);
        }
        return fail(error instanceof Error ? error.message : "Ingest failed.");
    }
}
