import { metaGen } from "nitlix-metagen";
import Desk from "@/components/(desk)/Desk";

export const metadata = metaGen({
    title: "Verity | Claim-checking bureau",
    description:
        "Bring in a post, screenshot or voice note. Four independent AI analysts test the claim, its wording and its origin. They advise; you decide what to believe.",
    siteName: "Verity",
});

export default async function () {
    return <Desk />;
}
