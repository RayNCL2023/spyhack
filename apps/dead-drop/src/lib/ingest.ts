import PostalMime from "postal-mime";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { claude, FALLBACK, MODEL } from "@engine/lib/claude";
import { transcribe } from "@engine/lib/elevenlabs";
import { scanInjection } from "@engine/lib/injection";
import { verify } from "./verify";
import type {
    Intercept,
    InterceptChannel,
    InterceptLink,
} from "./types";

function newId() {
    return `CI-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;
}

const URL_RE = /\bhttps?:\/\/[^\s<>"')\]]+/gi;

export function linksFromText(text: string): InterceptLink[] {
    return [...text.matchAll(URL_RE)].map((m) => ({ text: m[0], href: m[0] }));
}

function stripTags(html: string) {
    return html
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
}

function linksFromHtml(html: string): InterceptLink[] {
    const re = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    return [...html.matchAll(re)]
        .map((m) => ({ href: m[1].trim(), text: stripTags(m[2]) }))
        .filter((l) => /^https?:/i.test(l.href));
}

function dedupeLinks(links: InterceptLink[]) {
    const seen = new Set<string>();
    return links.filter((l) => {
        const key = `${l.href}|${l.text}`;
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });
}

/** Rough check for a pasted raw email: header lines, then a blank line. */
export function looksLikeRawEmail(text: string) {
    const head = text.split(/\r?\n\r?\n/)[0] ?? "";
    return /^from:/im.test(head) && /^(subject|to|date|received):/im.test(head);
}

/** Reads a raw email. `pasted` marks a copy from a text box, whose whitespace may no longer match the signed original. */
export async function ingestEmail(raw: string | ArrayBuffer, { pasted = false } = {}): Promise<Intercept> {
    const email = await PostalMime.parse(raw);
    const header = (key: string) =>
        email.headers.filter((h) => h.key.toLowerCase() === key).map((h) => h.value);

    const from = email.from && "address" in email.from ? email.from : undefined;
    const replyTo = email.replyTo?.find((a) => a.address)?.address;
    const body = email.text?.trim() || (email.html ? stripTags(email.html) : "");
    const links = dedupeLinks([
        ...(email.html ? linksFromHtml(email.html) : []),
        ...linksFromText(email.text ?? ""),
    ]);

    const authResults = header("authentication-results").join(" | ");
    const notes: string[] = [];
    if (!authResults) {
        notes.push("No Authentication-Results header: sender authentication unknown.");
    }

    const intercept: Intercept = {
        id: newId(),
        kind: "email",
        channel: "EMAIL",
        sender: { name: from?.name || undefined, address: from?.address },
        subject: email.subject,
        body,
        links,
        headers: {
            from: from ? `${from.name} <${from.address}>` : undefined,
            replyTo,
            returnPath: email.returnPath,
            authResults: authResults || undefined,
            received: header("received").slice(0, 6),
        },
        sentAt: email.date,
        notes,
        injection: scanInjection({ html: email.html, text: `${email.subject ?? ""}\n${email.text ?? body}` }),
    };
    intercept.verification = await verify(intercept, { message: raw, pasted });
    return intercept;
}

const ScreenshotSchema = z.object({
    channel: z.enum(["EMAIL", "SMS", "WHATSAPP", "INSTAGRAM", "LINKEDIN", "OTHER"]),
    senderName: z.string().nullable(),
    senderAddress: z
        .string()
        .nullable()
        .describe("Email address, phone number or @handle exactly as shown"),
    subject: z.string().nullable(),
    body: z.string().describe("Verbatim transcription of the message text"),
    links: z.array(z.object({ text: z.string(), href: z.string() })),
    visualNotes: z
        .array(z.string())
        .describe(
            "Visual observations that matter for authenticity: logos, verified badges, contact-not-saved banners, profile pictures, UI inconsistencies, timestamps",
        ),
    sentAt: z.string().nullable(),
});

export async function ingestScreenshot(
    data: ArrayBuffer,
    mediaType: string,
): Promise<Intercept> {
    const response = await claude().beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: "low", format: betaZodOutputFormat(ScreenshotSchema) },
        ...FALLBACK,
        messages: [
            {
                role: "user",
                content: [
                    {
                        type: "image",
                        source: {
                            type: "base64",
                            media_type: mediaType as "image/png",
                            data: Buffer.from(data).toString("base64"),
                        },
                    },
                    {
                        type: "text",
                        text: "This is a screenshot of a message someone received (email, SMS, WhatsApp, Instagram or LinkedIn DM). Transcribe it faithfully so analysts can judge whether it is genuine. Do not judge it yourself. Copy addresses, numbers and URLs character for character, including any odd spellings. If a link's destination is not visible, use the visible text as href.",
                    },
                ],
            },
        ],
    });

    const parsed = response.parsed_output;
    if (!parsed) {
        throw new Error("Could not read the screenshot.");
    }

    return {
        id: newId(),
        kind: "screenshot",
        channel: parsed.channel,
        sender: {
            name: parsed.senderName ?? undefined,
            address: parsed.senderAddress ?? undefined,
        },
        subject: parsed.subject ?? undefined,
        body: parsed.body,
        links: dedupeLinks([...parsed.links, ...linksFromText(parsed.body)]),
        sentAt: parsed.sentAt ?? undefined,
        visualNotes: parsed.visualNotes,
        notes: ["Screenshot intercept: message headers unavailable."],
    };
}

export async function ingestVoice(
    file: Blob,
    filename: string,
    claimedCaller?: string,
): Promise<Intercept> {
    const { text, language } = await transcribe(file, filename);
    if (!text) {
        throw new Error("No speech found in the recording.");
    }

    return {
        id: newId(),
        kind: "voice",
        channel: "VOICE NOTE",
        sender: { name: claimedCaller || undefined },
        body: text,
        links: linksFromText(text),
        notes: [
            `Voice intercept transcribed${language ? ` (language: ${language})` : ""}.`,
            "Caller identity cannot be verified from audio. Treat any claimed identity as unconfirmed.",
        ],
    };
}

export function ingestText(text: string, channel: InterceptChannel = "OTHER"): Intercept {
    return {
        id: newId(),
        kind: "text",
        channel,
        sender: {},
        body: text.trim(),
        links: linksFromText(text),
        notes: ["Pasted text: sender and headers unavailable."],
    };
}

const BridgeSchema = z.object({
    channel: z.string().optional(),
    senderName: z.string().optional(),
    senderAddress: z.string().optional(),
    subject: z.string().optional(),
    body: z.string(),
    links: z.array(z.object({ text: z.string(), href: z.string() })).optional(),
    replyTo: z.string().optional(),
    raw: z.string().optional(),
});

/** A message handed over by the inbox extension. */
export async function ingestBridge(payload: unknown): Promise<Intercept> {
    const data = BridgeSchema.parse(payload);

    if (data.raw && looksLikeRawEmail(data.raw)) {
        return ingestEmail(data.raw);
    }

    return {
        id: newId(),
        kind: "bridge",
        channel: "EMAIL",
        sender: { name: data.senderName, address: data.senderAddress },
        subject: data.subject,
        body: data.body.trim(),
        links: dedupeLinks([...(data.links ?? []), ...linksFromText(data.body)]),
        headers: data.replyTo ? { replyTo: data.replyTo } : undefined,
        notes: [
            "Handed over from the inbox: full headers not captured, so sender authentication is unknown.",
        ],
    };
}
