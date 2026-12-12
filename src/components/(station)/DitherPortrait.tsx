"use client";

import { useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";

const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
];

const W = 96;
const H = 120;
const ON = [157, 242, 180];
const FRAME_MS = 1000 / 30;

/**
 * A portrait as a 1-bit, ordered-dither phosphor image on its own little tube: it loads line by line,
 * a hum bar rolls through it, and now and then the picture tears. Brighter while the agent is active.
 */
export default function ({
    src,
    codename,
    active,
    className,
}: {
    src: string;
    codename: string;
    active?: boolean;
    className?: string;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const activeRef = useRef(active);
    activeRef.current = active;

    useEffect(() => {
        const el = canvas.current;
        const ctx = el?.getContext("2d", { willReadFrequently: true });
        if (!el || !ctx) {
            return;
        }

        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        // Each portrait hums at its own pace so the four never move in step.
        const humSpeed = 0.45 + Math.random() * 0.3;
        const humOffset = Math.random() * H;
        let frame = 0;
        let raf = 0;
        let last = 0;
        let base: Float32Array | null = null;
        const out = ctx.createImageData(W, H);

        const draw = () => {
            frame++;
            const on = activeRef.current;
            const reveal = base ? Math.min(H, frame * 2) : H;
            const humY = (frame * humSpeed + humOffset) % (H + 50);
            const busyY = (frame * 1.6) % (H + 40);
            const tearing = !still && frame % 210 < 5;
            out.data.fill(0);

            for (let y = 0; y < H; y++) {
                if (y > reveal) {
                    break;
                }
                // Dark hum band, always present; a bright working band while active
                const hum = -0.2 * Math.max(0, 1 - Math.abs(humY - 25 - y) / 22);
                const busy = on ? 0.25 * Math.max(0, 1 - Math.abs(busyY - 20 - y) / 12) : 0;
                const shift = tearing && y > 70 && y < 84 ? 3 : 0;
                for (let x = 0; x < W; x++) {
                    const sx = Math.min(W - 1, x + shift);
                    const lum = base ? base[y * W + sx] : Math.random() * 0.35;
                    const threshold = (BAYER[y % 4][x % 4] + 0.5) / 16;
                    const lit = y === reveal && reveal < H ? x % 3 !== 0 : lum + hum + busy > threshold;
                    if (!lit) {
                        continue;
                    }
                    const o = (y * W + x) * 4;
                    out.data[o] = ON[0];
                    out.data[o + 1] = ON[1];
                    out.data[o + 2] = ON[2];
                    out.data[o + 3] = 255;
                }
            }
            ctx.putImageData(out, 0, 0);
            return reveal >= H;
        };

        const loop = (now: number) => {
            raf = requestAnimationFrame(loop);
            if (now - last < FRAME_MS) {
                return;
            }
            last = now;
            const done = draw();
            if (still && done && base) {
                cancelAnimationFrame(raf);
            }
        };

        const img = new Image();
        img.onload = () => {
            const off = document.createElement("canvas");
            off.width = W;
            off.height = H;
            const octx = off.getContext("2d")!;
            // Cover-crop, biased to the top where faces are
            const scale = Math.max(W / img.width, H / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            octx.filter = "grayscale(1) contrast(1.35) brightness(1.05)";
            octx.drawImage(img, (W - dw) / 2, (H - dh) * 0.2, dw, dh);
            const pixels = octx.getImageData(0, 0, W, H).data;
            base = new Float32Array(W * H);
            for (let i = 0; i < W * H; i++) {
                base[i] = pixels[i * 4] / 255;
            }
            frame = 0;
        };
        img.src = src;
        raf = requestAnimationFrame(loop);

        return () => cancelAnimationFrame(raf);
    }, [src]);

    return (
        <div className={twMerge("relative aspect-[4/5] border-[1px] border-burn bg-void overflow-hidden", className)}>
            <canvas
                ref={canvas}
                width={W}
                height={H}
                className="w-full h-full [image-rendering:pixelated] [filter:drop-shadow(0_0_.2rem_rgb(157_242_180/.35))]"
                role="img"
                aria-label={`Dossier photograph of ${codename}`}
            />
            <span
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,rgb(0_0_0/.35)_0,rgb(0_0_0/.35)_1px,transparent_1px,transparent_3px)]"
            />
        </div>
    );
}
