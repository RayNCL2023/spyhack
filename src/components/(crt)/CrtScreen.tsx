import { twMerge } from "tailwind-merge";
import s from "./CrtScreen.module.scss";

export default function ({
    children,
    className,
    ...props
}: React.JSX.IntrinsicElements["div"]) {
    return (
        <div className={s.bezel}>
            <div className={s.glass}>
                <div className={twMerge(s.content, className)} {...props}>
                    {children}
                </div>
            </div>
        </div>
    );
}
