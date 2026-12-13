import { IBM_Plex_Mono, Special_Elite } from "next/font/google";
import "./globals.css";

const plexMono = IBM_Plex_Mono({
    variable: "--font-plex-mono",
    weight: ["400", "500", "600"],
    subsets: ["latin"],
});

const specialElite = Special_Elite({
    variable: "--font-special-elite",
    weight: "400",
    subsets: ["latin"],
});

export default function ({ children }: LayoutProps<"/">) {
    return (
        <html lang="en-GB" className={`${plexMono.variable} ${specialElite.variable} h-full`}>
            <body className="min-h-full antialiased">{children}</body>
        </html>
    );
}
