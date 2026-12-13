"use client";

import { DECISION_LABEL } from "@/lib/project";
import type { AnalystDecision } from "@/lib/types";
import s from "./Stamp.module.scss";

const CLASS: Record<AnalystDecision, string> = {
    FORGERY: s.forgery,
    AUTHENTIC: s.authentic,
    REFERRED: s.referred,
};

export default function ({
    decision,
    caseId,
    onDismiss,
}: {
    decision: AnalystDecision;
    caseId: string;
    onDismiss: () => void;
}) {
    return (
        <div className={s.overlay} onClick={onDismiss} role="status" aria-live="assertive">
            <div className={`${s.stamp} ${CLASS[decision]}`}>{DECISION_LABEL[decision]}</div>
            <p className={s.caption}>Case {caseId} filed. Click anywhere to continue.</p>
        </div>
    );
}
