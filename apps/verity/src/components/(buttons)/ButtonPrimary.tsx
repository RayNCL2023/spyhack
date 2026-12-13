import { twMerge } from "tailwind-merge";
import ButtonBase from "@/components/(buttons)/ButtonBase";

/** Inverted phosphor key: lights up solid on hover. */
export default function ({
    className,
    children,
    ...props
}: React.JSX.IntrinsicElements["button"]) {
    return (
        <ButtonBase
            className={twMerge(
                "border-phosphor/60 hover:bg-phosphor hover:text-void enabled:hover:[text-shadow:none] glow",
                className,
            )}
            {...props}
        >
            {children}
        </ButtonBase>
    );
}
