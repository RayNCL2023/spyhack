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

/** Draws a portrait as a 1-bit, ordered-dither phosphor image that loads in line by line. Falls back to static. */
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

    useEffect(() => {
        const el = canvas.current;
        const ctx = el?.getContext("2d", { willReadFrequently: true });
        if (!el || !ctx) {
            return;
        }

        let frame = 0;
        let raf = 0;
        let base: Float32Array | null = null;

        const render = () => {
            const out = ctx.createImageData(W, H);
            frame++;
            // The photo arrives line by line behind a bright scan line, like an old terminal on a slow link
            const reveal = base ? Math.min(H, frame * 2) : H;
            for (let y = 0; y < H; y++) {
                if (y > reveal) {
                    break;
                }
                // A faint rolling band of extra brightness while the agent works
                const band = active ? Math.max(0, 1 - Math.abs(((frame * 1.5) % (H + 40)) - 20 - y) / 14) * 0.25 : 0;
                for (let x = 0; x < W; x++) {
                    const i = y * W + x;
                    const lum = base ? base[i] : Math.random() * 0.35;
                    const threshold = (BAYER[y % 4][x % 4] + 0.5) / 16;
                    const on = y === reveal && reveal < H ? x % 3 !== 0 : lum + band > threshold;
                    const o = i * 4;
                    out.data[o] = on ? ON[0] : 0;
                    out.data[o + 1] = on ? ON[1] : 0;
                    out.data[o + 2] = on ? ON[2] : 0;
                    out.data[o + 3] = on ? 255 : 0;
                }
            }
            ctx.putImageData(out, 0, 0);
            if (active || !base || reveal < H) {
                raf = requestAnimationFrame(render);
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
            cancelAnimationFrame(raf);
            frame = 0;
            render();
        };
        img.onerror = () => render();
        img.src = src;

        return () => cancelAnimationFrame(raf);
    }, [src, active]);

    return (
        <div className={twMerge("relative aspect-[4/5] border-[1px] border-burn bg-void", className)}>
            <canvas
                ref={canvas}
                width={W}
                height={H}
                className="w-full h-full [image-rendering:pixelated] [filter:drop-shadow(0_0_.2rem_rgb(157_242_180/.35))]"
                role="img"
                aria-label={`Dossier photograph of ${codename}`}
            />
        </div>
    );
}
