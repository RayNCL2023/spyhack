"use client";

import s from "./Stamp.module.scss";

export default function ({
    label,
    caption,
    onDismiss,
}: {
    label: string;
    caption: string;
    onDismiss: () => void;
}) {
    return (
        <div className={s.overlay} onClick={onDismiss} role="status" aria-live="assertive">
            <div className={`${s.stamp} ${s.forgery}`}>{label}</div>
            <p className={s.caption}>{caption}</p>
        </div>
    );
}
