import { twMerge } from "tailwind-merge";

export default function ({
    children,
    className,
    type = "button",
    ...props
}: React.JSX.IntrinsicElements["button"]) {
    return (
        <button
            type={type}
            className={twMerge(
                "min-h-[2.75rem] px-[1rem] py-[.5rem] border-[1px] border-burn text-phosphor uppercase tracking-[.08em] cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
                className,
            )}
            {...props}
        >
            {children}
        </button>
    );
}
