"use client";

import type { Speaker } from "./elevenlabs";

/** A line that has started playing: who, what, and how long the audio runs. */
export type Line = { speaker: Speaker; text: string; durationMs: number };

let ctx: AudioContext | null = null;
let muted = false;
let lastTick = 0;
let voiceEnabled: boolean | null = null;
/** True while a voice holds the line: other sounds duck under it. */
let onAir = false;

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
    gain.gain.value = 0.05 * strength * (onAir ? 0.25 : 1);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
}

// Recorded effects (generated with ElevenLabs), decoded once and played through Web Audio.
const EFFECTS = {
    intercept: "/sfx/intercept.mp3", // shortwave tuning and a burst of morse: a message arrives
    keyUp: "/sfx/key-up.mp3", // radio push-to-talk: an agent takes the line
    keyDown: "/sfx/key-down.mp3", // squelch tail: the agent releases it
    filed: "/sfx/filed.mp3", // typewriter return and bell: an agent files a report
    stampHeavy: "/sfx/stamp-heavy.mp3", // rubber stamp slammed down: a hostile verdict
    stampClean: "/sfx/stamp-clean.mp3", // rubber stamp pressed: a clean verdict
    stampBig: "/sfx/stamp-big.mp3", // the loud slam under every verdict
    alarm: "/sfx/alarm.mp3", // office alarm bell: a forgery is confirmed
    powerOn: "/sfx/power-on.mp3", // CRT switch, degauss and tube whine: the terminal wakes
    teleprinter: "/sfx/teleprinter.mp3", // teleprinter clatter: the boot report prints
} as const;

export type Effect = keyof typeof EFFECTS;

const buffers = new Map<Effect, Promise<AudioBuffer | null>>();

function load(name: Effect) {
    let buffer = buffers.get(name);
    if (!buffer) {
        buffer = fetch(EFFECTS[name])
            .then((res) => res.arrayBuffer())
            .then((data) => audio().decodeAudioData(data))
            .catch(() => null);
        buffers.set(name, buffer);
    }
    return buffer;
}

/** Plays a recorded effect; resolves when it ends. Quieter while someone is speaking. */
export async function sfx(name: Effect, volume = 0.6): Promise<void> {
    if (muted || typeof window === "undefined") {
        return;
    }
    const buffer = await load(name);
    if (!buffer || muted) {
        return;
    }
    const ac = audio();
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const gain = ac.createGain();
    gain.gain.value = volume * (onAir && name !== "keyUp" && name !== "keyDown" ? 0.35 : 1);
    src.connect(gain).connect(ac.destination);
    return new Promise((resolve) => {
        src.onended = () => resolve();
        src.start();
    });
}

/** Decodes every effect ahead of time, so the first stamp or bell lands on its frame. Call after a click or key. */
export function primeAudio() {
    audio();
    for (const name of Object.keys(EFFECTS) as Effect[]) {
        void load(name);
    }
}

/**
 * The rubber stamp for a decision, timed to land as the stamp graphic hits the page.
 * A hostile call slams down and rings the office alarm; a clean one is pressed firmly.
 */
export function thud(weight: "heavy" | "clean" = "heavy", alarm = false) {
    setTimeout(() => {
        void slam();
        void sfx(weight === "heavy" ? "stampHeavy" : "stampClean", 0.7);
        if (alarm) {
            setTimeout(() => void sfx("alarm", 0.45), 420);
        }
    }, 120);
}

/**
 * The big one: the loud stamp recording pushed well past unity through a limiter, with a
 * synthesised sub-bass drop underneath so it lands on laptop speakers and a projector alike.
 */
async function slam() {
    if (muted || typeof window === "undefined") {
        return;
    }
    const buffer = await load("stampBig");
    const ac = audio();
    const t = ac.currentTime;

    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 2;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.2;
    limiter.connect(ac.destination);

    if (buffer) {
        const src = ac.createBufferSource();
        src.buffer = buffer;
        const gain = ac.createGain();
        gain.gain.value = 2.4;
        src.connect(gain).connect(limiter);
        src.start(t);
    }

    const boom = ac.createOscillator();
    boom.type = "sine";
    boom.frequency.setValueAtTime(110, t);
    boom.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    const env = ac.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1.6, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    boom.connect(env).connect(limiter);
    boom.start(t);
    boom.stop(t + 0.55);
}

/** Starts the teleprinter clatter on a loop; call the returned function to fade it out. */
export function teleprinter(): () => void {
    if (muted || typeof window === "undefined") {
        return () => {};
    }
    let stopped = false;
    let stopNow: (() => void) | null = null;
    void load("teleprinter").then((buffer) => {
        if (!buffer || stopped || muted) {
            return;
        }
        const ac = audio();
        const src = ac.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const gain = ac.createGain();
        gain.gain.value = 0.28;
        src.connect(gain).connect(ac.destination);
        src.start(0, Math.random() * buffer.duration * 0.5);
        stopNow = () => {
            const t = ac.currentTime;
            gain.gain.setValueAtTime(gain.gain.value, t);
            gain.gain.linearRampToValueAtTime(0, t + 0.25);
            src.stop(t + 0.3);
        };
    });
    return () => {
        stopped = true;
        stopNow?.();
    };
}

/** Apollo-era Quindar tone: 2525 Hz opens a transmission, 2475 Hz closes it, 250 ms each. */
function quindar(open: boolean): Promise<void> {
    if (muted) {
        return Promise.resolve();
    }
    const ac = audio();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const t = ac.currentTime;
    osc.type = "sine";
    osc.frequency.value = open ? 2525 : 2475;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.01);
    gain.gain.setValueAtTime(0.06, t + 0.24);
    gain.gain.linearRampToValueAtTime(0, t + 0.25);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.26);
    return new Promise((resolve) => {
        osc.onended = () => resolve();
    });
}

// One radio channel: agents queue for it and speak strictly one at a time.
type Queued = { speaker: Speaker; text: string; clip: Promise<Blob | null> };

const queue: Queued[] = [];
let busy = false;
let generation = 0;
let current: HTMLAudioElement | null = null;
let listener: ((line: Line | null) => void) | null = null;

export function onSpeakerChange(fn: (line: Line | null) => void) {
    listener = fn;
}

/** Whether voices can play at all (an ElevenLabs key is configured). */
export async function voiceAvailable() {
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

function fetchClip(speaker: Speaker, text: string): Promise<Blob | null> {
    return fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ speaker, text }),
    })
        .then((res) => (res.ok ? res.blob() : null))
        .catch(() => null);
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function playNext() {
    if (busy || muted) {
        return;
    }
    const next = queue.shift();
    if (!next) {
        onAir = false;
        listener?.(null);
        return;
    }

    // Claim the line before anything async, so two finishing agents can never talk over each other.
    busy = true;
    const gen = generation;

    try {
        const blob = await next.clip;
        if (gen !== generation) {
            return;
        }
        if (!blob) {
            listener?.({ speaker: next.speaker, text: next.text, durationMs: 0 });
            return;
        }

        const url = URL.createObjectURL(blob);
        const el = new Audio(url);
        current = el;
        onAir = true;
        await Promise.all([quindar(true), sfx("keyUp", 0.35)]);
        if (gen !== generation) {
            URL.revokeObjectURL(url);
            return;
        }

        await new Promise<void>((resolve) => {
            el.onended = () => resolve();
            el.onerror = () => resolve();
            el.play()
                .then(() => {
                    const durationMs = Number.isFinite(el.duration) ? el.duration * 1000 : next.text.length * 65;
                    listener?.({ speaker: next.speaker, text: next.text, durationMs });
                })
                .catch(() => resolve());
        });
        URL.revokeObjectURL(url);
        current = null;
        if (gen !== generation) {
            return;
        }

        await Promise.all([sfx("keyDown", 0.35), quindar(false)]);
        await pause(400);
    } finally {
        if (gen === generation) {
            busy = false;
            void playNext();
        }
    }
}

/** Queues a line. Its audio is fetched straight away so the next speaker starts without dead air. */
export async function speak(speaker: Speaker, text: string) {
    if (muted || !text.trim() || !(await voiceAvailable())) {
        return;
    }
    queue.push({ speaker, text, clip: fetchClip(speaker, text) });
    void playNext();
}

export function stopVoices() {
    generation++;
    queue.length = 0;
    current?.pause();
    current = null;
    busy = false;
    onAir = false;
    listener?.(null);
}
