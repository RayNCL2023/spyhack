"use client";

import { useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";
import s from "./CrtScreen.module.scss";

/** The glass opening: sides bulge outward like a curved tube face (1000 x 1000, stretched to fit). */
const OPENING =
    "M45,18 Q500,-2 955,18 Q990,22 985,58 Q1003,500 985,942 Q990,978 955,982 Q500,1002 45,982 Q10,978 15,942 Q-3,500 15,58 Q10,22 45,18 Z";

/**
 * A curved CRT. The glass stays put and the picture scrolls inside it. A hum bar drifts up the
 * screen, and every so often the vertical hold slips and the picture rolls.
 */
export default function ({ children, className, ...props }: React.JSX.IntrinsicElements["div"]) {
    const [rolling, setRolling] = useState(false);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        let timer = 0;
        const schedule = () => {
            timer = window.setTimeout(
                () => {
                    setRolling(true);
                    timer = window.setTimeout(() => {
                        setRolling(false);
                        schedule();
                    }, 900);
                },
                25000 + Math.random() * 35000,
            );
        };
        schedule();

        return () => window.clearTimeout(timer);
    }, []);

    return (
        <div className={s.bezel}>
            <div className={s.glass}>
                <div className={`${s.picture} ${rolling ? s.rolling : ""}`}>
                    <div className={`${s.scroller} scroll-quiet`}>
                        <div className={twMerge(s.content, className)} {...props}>
                            {children}
                        </div>
                    </div>
                </div>
                <div className={s.scanlines} aria-hidden />
                <div className={s.hum} aria-hidden />
                {rolling && <div className={s.sync} aria-hidden />}
                <svg className={s.frame} viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden>
                    <defs>
                        <filter id="crt-edge" x="-10%" y="-10%" width="120%" height="120%">
                            <feGaussianBlur stdDeviation="7" />
                        </filter>
                    </defs>
                    <path fillRule="evenodd" filter="url(#crt-edge)" d={`M-60,-60 H1060 V1060 H-60 Z ${OPENING}`} />
                </svg>
                <div className={s.glare} aria-hidden />
            </div>
        </div>
    );
}
