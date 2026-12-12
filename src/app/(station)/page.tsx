import { metaGen } from "nitlix-metagen";
import Station from "@/components/(station)/Station";

export const metadata = metaGen({
    title: "The Registry | Intelligence cycle console",
    description:
        "Ask a question and run it through the full intelligence cycle: AI collection with Admiralty grading, analysis of competing hypotheses, a red-team review and a spoken briefing. You sign off every stage.",
    siteName: "The Registry",
});

export default async function () {
    return <Station />;
}
