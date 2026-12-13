import { metaGen } from "nitlix-metagen";
import Desk from "@/components/(desk)/Desk";

export const metadata = metaGen({
    title: "Dead Drop | Counter-intelligence desk",
    description:
        "Four independent AI analysts screen a suspicious email, DM or screenshot for phishing and impersonation. They advise; you make the call.",
    siteName: "Dead Drop",
});

export default async function () {
    return <Desk />;
}
