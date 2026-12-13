"use client";

import { useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import ButtonBase from "@/components/(buttons)/ButtonBase";
import ButtonPrimary from "@/components/(buttons)/ButtonPrimary";
import InjectionAlert from "@/components/(desk)/InjectionAlert";
import { SAMPLES } from "@/lib/samples";
import type { Intercept } from "@/lib/types";

const ACCEPT = ".eml,message/rfc822,image/png,image/jpeg,image/webp,audio/*,.txt";

function Field({ label, value }: { label: string; value?: string }) {
    if (!value) {
        return null;
    }
    return (
        <div className="grid grid-cols-[5.5rem_1fr] gap-[.5rem] text-[.875rem]">
            <dt className="text-dim">{label}</dt>
            <dd className="break-all">{value}</dd>
        </div>
    );
}

function Envelope({ intercept, preview }: { intercept: Intercept; preview?: string }) {
    return (
        <div className="flex flex-col gap-[1rem] min-h-0">
            <dl className="flex flex-col gap-[.35rem]">
                <Field label="Case" value={intercept.id} />
                <Field label="Channel" value={intercept.channel.toLowerCase()} />
                <Field label="From" value={[intercept.sender.name, intercept.sender.address].filter(Boolean).join(" · ")} />
                <Field label="Reply to" value={intercept.headers?.replyTo} />
                <Field label="Subject" value={intercept.subject} />
                <Field label="Links" value={intercept.links.length ? String(intercept.links.length) : undefined} />
            </dl>
            <InjectionAlert intercept={intercept} />
            {preview && (
                <img src={preview} alt="The intercepted screenshot" className="max-h-[12rem] self-start border-[1px] border-burn grayscale contrast-125" />
            )}
            <pre className="scroll-quiet flex-1 min-h-[8rem] max-h-[22rem] overflow-y-auto whitespace-pre-wrap break-words text-[.875rem] leading-relaxed border-l-[1px] border-burn pl-[.75rem]">
                {intercept.body}
            </pre>
            {intercept.notes.map((note) => (
                <p key={note} className="text-[.8125rem] text-dim">
                    {note}
                </p>
            ))}
        </div>
    );
}

export default function ({
    intercept,
    preview,
    busy,
    error,
    onSubmit,
    onReset,
}: {
    intercept: Intercept | null;
    preview?: string;
    busy: boolean;
    error?: string;
    onSubmit: (form: FormData, preview?: string) => void;
    onReset: () => void;
}) {
    const fileRef = useRef<HTMLInputElement>(null);
    const [text, setText] = useState("");
    const [dragging, setDragging] = useState(false);
    const [speaker, setSpeaker] = useState("");

    const sendFile = (file?: File | null) => {
        if (!file) {
            return;
        }
        const form = new FormData();
        form.append("file", file);
        if (speaker.trim()) {
            form.append("caller", speaker.trim());
        }
        onSubmit(form, file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined);
    };

    const sendText = (value: string, channel?: string) => {
        if (!value.trim()) {
            return;
        }
        const form = new FormData();
        form.append("text", value);
        if (speaker.trim()) {
            form.append("caller", speaker.trim());
        }
        if (channel) {
            form.append("channel", channel);
        }
        onSubmit(form);
    };

    if (intercept) {
        return (
            <section className="flex flex-col gap-[1rem] min-h-0" aria-label="Intercept">
                <div className="flex flex-row items-center justify-between gap-[1rem]">
                    <h2 className="font-type text-[1.35rem] glow">Intercept</h2>
                    <ButtonBase onClick={onReset} disabled={busy} className="text-[.8125rem] text-dim hover:text-phosphor">
                        New intercept
                    </ButtonBase>
                </div>
                <Envelope intercept={intercept} preview={preview} />
            </section>
        );
    }

    return (
        <section className="flex flex-col gap-[1rem]" aria-label="Intercept">
            <h2 className="font-type text-[1.35rem] glow">Bring in a claim</h2>

            <div className="flex flex-col gap-[.35rem]">
                <label htmlFor="speaker" className="text-[.8125rem] text-dim">
                    Who supposedly said or posted it? (optional)
                </label>
                <input
                    id="speaker"
                    value={speaker}
                    onChange={(e) => setSpeaker(e.target.value)}
                    placeholder="e.g. a named journalist, an MP, a bank"
                    className="bg-transparent border-[1px] border-burn px-[.75rem] py-[.6rem] text-[1rem] outline-none focus:border-phosphor placeholder:text-dim/60"
                />
            </div>

            <label
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    sendFile(e.dataTransfer.files[0]);
                }}
                className={twMerge(
                    "flex flex-col items-center justify-center gap-[.35rem] min-h-[8rem] p-[1rem] border-[1px] border-dashed border-dim text-center cursor-pointer transition-colors hover:border-phosphor",
                    dragging && "border-phosphor bg-phosphor/5",
                    busy && "pointer-events-none opacity-50",
                )}
            >
                <span className="glow">{busy ? "Reading the claim…" : "Drop a file or click to choose"}</span>
                <span className="text-[.8125rem] text-dim">Screenshot of a post or message, or a voice note</span>
                <input ref={fileRef} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => sendFile(e.target.files?.[0])} />
            </label>

            <form
                className="flex flex-col gap-[.5rem]"
                onSubmit={(e) => {
                    e.preventDefault();
                    sendText(text);
                }}
            >
                <label htmlFor="paste" className="text-[.8125rem] text-dim">
                    Or paste the claim or post text
                </label>
                <textarea
                    id="paste"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    rows={5}
                    className="scroll-quiet bg-transparent border-[1px] border-burn p-[.75rem] text-[1rem] resize-y focus:border-phosphor outline-none placeholder:text-dim/60"
                    placeholder="Paste here"
                />
                <ButtonPrimary type="submit" disabled={busy || !text.trim()}>
                    Send to the bureau
                </ButtonPrimary>
            </form>

            {error && <p className="text-ink text-[.875rem]">{error}</p>}

            <div className="flex flex-col gap-[.5rem]">
                <p className="text-[.8125rem] text-dim">Training claims</p>
                <div className="flex flex-row flex-wrap gap-[.5rem]">
                    {SAMPLES.map((sample) => (
                        <ButtonBase
                            key={sample.label}
                            disabled={busy}
                            onClick={() => sendText(sample.text, sample.channel)}
                            className="normal-case tracking-normal text-[.8125rem] text-dim hover:text-phosphor hover:border-dim"
                            title={sample.hint}
                        >
                            {sample.label}
                        </ButtonBase>
                    ))}
                </div>
            </div>
        </section>
    );
}
