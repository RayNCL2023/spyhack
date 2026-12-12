"use client";

import type { Speaker } from "./elevenlabs";

let ctx: AudioContext | null = null;
let muted = false;
let lastTick = 0;
let voiceEnabled: boolean | null = null;

function audio() {
    if (!ctx) {
        ctx = new AudioContext();
    }
    if (ctx.state === "suspended") {
        void ctx.resume();
    }
    return ctx;
}

export function setMuted(value: boolean) {
    muted = value;
    if (value) {
        stopVoices();
    }
}

/** A short filtered noise burst: one teletype key strike. */
export function tick(strength = 1) {
    if (muted || typeof window === "undefined") {
        return;
    }
    const now = performance.now();
    if (now - lastTick < 45) {
        return;
    }
    lastTick = now;

    const ac = audio();
    const length = Math.floor(ac.sampleRate * 0.018);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2200 + Math.random() * 900;
    const gain = ac.createGain();
    gain.gain.value = 0.05 * strength;
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
}

/** A low thud for the rubber stamp. */
export function thud() {
    if (muted) {
        return;
    }
    const ac = audio();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.frequency.setValueAtTime(140, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, ac.currentTime + 0.25);
    gain.gain.setValueAtTime(0.5, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.3);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.3);
}

const queue: { speaker: Speaker; text: string }[] = [];
let playing: HTMLAudioElement | null = null;
let onSpeaking: ((speaker: Speaker | null) => void) | null = null;

export function onSpeakerChange(fn: (speaker: Speaker | null) => void) {
    onSpeaking = fn;
}

async function checkVoice() {
    if (voiceEnabled !== null) {
        return voiceEnabled;
    }
    try {
        const res = await fetch("/api/tts");
        voiceEnabled = ((await res.json()) as { enabled: boolean }).enabled;
    } catch {
        voiceEnabled = false;
    }
    return voiceEnabled;
}

async function playNext() {
    if (playing || muted) {
        return;
    }
    const next = queue.shift();
    if (!next) {
        onSpeaking?.(null);
        return;
    }

    try {
        const res = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(next),
        });
        if (!res.ok) {
            throw new Error(String(res.status));
        }
        const url = URL.createObjectURL(await res.blob());
        const el = new Audio(url);
        playing = el;
        onSpeaking?.(next.speaker);
        el.onended = el.onerror = () => {
            URL.revokeObjectURL(url);
            playing = null;
            void playNext();
        };
        await el.play();
    } catch {
        playing = null;
        void playNext();
    }
}

export async function speak(speaker: Speaker, text: string) {
    if (muted || !(await checkVoice())) {
        return;
    }
    queue.push({ speaker, text });
    void playNext();
}

export function stopVoices() {
    queue.length = 0;
    playing?.pause();
    playing = null;
    onSpeaking?.(null);
}
