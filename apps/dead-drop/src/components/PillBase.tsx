import { twMerge } from "tailwind-merge";

export default function ({
    className,
    children,
    ...props
}: React.JSX.IntrinsicElements["div"]) {
    return (
        <div
            className={twMerge(
                "border-[1px] border-burn px-[.6rem] py-[.1rem] flex flex-row items-center gap-[.4rem] text-[.8125rem] text-dim",
                className,
            )}
            {...props}
        >
            {children}
        </div>
    );
}
