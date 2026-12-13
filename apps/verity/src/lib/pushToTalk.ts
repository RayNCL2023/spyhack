"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/audio";

export type RadioState = "idle" | "listening" | "decoding";

const typingInto = (el: EventTarget | null) =>
    el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/**
 * Push-to-talk: hold Space (outside a text field) or hold the button, speak, release.
 * The recording is transcribed on the server and handed to onText.
 */
export function usePushToTalk(onText: (text: string) => void, enabled = true) {
    const [state, setState] = useState<RadioState>("idle");
    const [error, setError] = useState<string>();
    const recorder = useRef<MediaRecorder | null>(null);
    const holding = useRef(false);
    const startedAt = useRef(0);
    const handler = useRef(onText);

    useEffect(() => {
        handler.current = onText;
    }, [onText]);

    const send = useCallback(async (blob: Blob) => {
        setState("decoding");
        try {
            const form = new FormData();
            form.append("file", blob, `radio.${blob.type.includes("mp4") ? "m4a" : "webm"}`);
            const res = await fetch("/api/listen", { method: "POST", body: form });
            const data = (await res.json()) as { text?: string; error?: string };
            if (!res.ok) {
                throw new Error(data.error ?? "No reception.");
            }
            if (data.text) {
                handler.current(data.text);
            } else {
                setError("Nothing heard. Hold the key a moment longer.");
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : "No reception.");
        } finally {
            setState("idle");
        }
    }, []);

    const start = useCallback(async () => {
        if (holding.current || recorder.current) {
            return;
        }
        holding.current = true;
        setError(undefined);

        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        } catch {
            holding.current = false;
            setError("Microphone blocked. Allow it from the address bar, then hold again.");
            return;
        }

        // Released while the browser was still asking for the microphone: nothing to record.
        if (!holding.current) {
            stream.getTracks().forEach((t) => t.stop());
            return;
        }

        const rec = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        rec.ondataavailable = (e) => {
            if (e.data.size) {
                chunks.push(e.data);
            }
        };
        rec.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            recorder.current = null;
            const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
            if (performance.now() - startedAt.current < 450 || blob.size < 1500) {
                setState("idle");
                return;
            }
            void send(blob);
        };

        recorder.current = rec;
        startedAt.current = performance.now();
        rec.start();
        setState("listening");
        void sfx("keyUp", 0.5);
    }, [send]);

    const stop = useCallback(() => {
        holding.current = false;
        if (recorder.current?.state !== "recording") {
            return;
        }
        void sfx("keyDown", 0.5);
        recorder.current.stop();
    }, []);

    useEffect(() => {
        if (!enabled) {
            return;
        }
        const down = (e: KeyboardEvent) => {
            if (e.code !== "Space" || e.ctrlKey || e.metaKey || e.altKey || typingInto(e.target)) {
                return;
            }
            e.preventDefault();
            if (!e.repeat) {
                void start();
            }
        };
        const up = (e: KeyboardEvent) => {
            if (e.code !== "Space" || typingInto(e.target)) {
                return;
            }
            e.preventDefault();
            stop();
        };
        window.addEventListener("keydown", down);
        window.addEventListener("keyup", up);
        window.addEventListener("blur", stop);
        return () => {
            window.removeEventListener("keydown", down);
            window.removeEventListener("keyup", up);
            window.removeEventListener("blur", stop);
        };
    }, [enabled, start, stop]);

    return { state, error, start, stop };
}
