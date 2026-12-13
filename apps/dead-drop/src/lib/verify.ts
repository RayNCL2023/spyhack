import { resolve, resolveTxt } from "node:dns/promises";
import { authenticate } from "mailauth";
import { hostOf, registrable } from "./signals";
import type { AuthCheck, CertRecord, Intercept, SenderPolicy, Verification } from "./types";

/**
 * Independent re-verification. An email's own Authentication-Results line is just text the message
 * carries, and attackers forge it. Here the desk checks for itself: the DKIM signature against the
 * key the signing domain publishes in DNS, the sending server against the domain's live SPF record,
 * DMARC alignment and policy, and the public Certificate Transparency logs for every link domain.
 */

type MailauthStatus = { result?: string; comment?: string };
type MailauthResult = {
    dkim?: { results?: { signingDomain?: string; status?: MailauthStatus & { aligned?: string | false } }[] };
    spf?: { status?: MailauthStatus; domain?: string } | false;
    dmarc?: { status?: MailauthStatus; p?: string; domain?: string } | false;
};

/** DNS with a per-query deadline, so one slow nameserver can't stall the whole intake. */
async function quickResolve(name: string, rr: string) {
    return Promise.race([
        resolve(name, rr as "TXT"),
        new Promise<never>((_, reject) =>
            setTimeout(() => reject(Object.assign(new Error(`DNS timeout for ${name}`), { code: "ETIMEOUT" })), 2500),
        ),
    ]);
}

const PRIVATE_IP = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cd]|fe80)/i;

/** The first hop that came from outside the receiving organisation: its IP and claimed hostname. */
function entryHop(received: string[]) {
    for (const header of received) {
        const match = header.match(/from\s+(\S+)[^;]*?\[(?:IPv6:)?([0-9a-f.:]+)\]/i);
        if (match && !PRIVATE_IP.test(match[2])) {
            return { helo: match[1], ip: match[2] };
        }
    }
    return null;
}

/** What the receiving server claimed, read from the first Authentication-Results header. */
function claimed(authResults: string | undefined, mech: string) {
    const match = authResults?.match(new RegExp(`\\b${mech}=(\\w+)`, "i"));
    return match ? match[1].toLowerCase() : null;
}

function agreement(claim: string | null, verified: string) {
    if (!claim) {
        return null;
    }
    return (claim === "pass") === (verified === "pass");
}

export async function verifyAuth(
    raw: string | ArrayBuffer,
    meta: { received: string[]; returnPath?: string; authResults?: string; pasted: boolean },
): Promise<AuthCheck[]> {
    const message = typeof raw === "string" ? raw.replace(/\r?\n/g, "\r\n") : Buffer.from(raw);
    const hop = entryHop(meta.received);
    const sender = meta.returnPath?.replace(/[<>]/g, "").trim() || undefined;

    let result: MailauthResult;
    try {
        result = (await Promise.race([
            authenticate(message, { ip: hop?.ip, helo: hop?.helo, sender, mta: "dead-drop.desk", disableBimi: true, disableArc: true, resolver: quickResolve }),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 8000)),
        ])) as MailauthResult;
    } catch {
        return [];
    }

    const checks: AuthCheck[] = [];

    // DKIM: a cryptographic signature over the headers and body
    const sigs = result.dkim?.results ?? [];
    const signed = sigs.filter((s) => s.status?.result && s.status.result !== "none");
    const dkimClaim = claimed(meta.authResults, "dkim");
    if (!signed.length) {
        checks.push({
            mech: "DKIM",
            claimed: dkimClaim,
            verified: "none",
            agrees: dkimClaim ? dkimClaim !== "pass" : null,
            detail:
                dkimClaim === "pass"
                    ? "The header claims a DKIM pass, but the message carries no signature to check. That claim was written by someone."
                    : "The message carries no DKIM signature.",
        });
    } else {
        const best = signed.find((s) => s.status?.result === "pass") ?? signed[0];
        const verdict = best.status?.result ?? "neutral";
        const domain = best.signingDomain ?? "the signer";
        checks.push({
            mech: "DKIM",
            claimed: dkimClaim,
            verified: verdict,
            agrees: agreement(dkimClaim, verdict),
            detail:
                verdict === "pass"
                    ? `Signature by ${domain} checked against the key ${domain} publishes in DNS. The content is unaltered since signing.`
                    : meta.pasted
                      ? `Signature by ${domain} did not verify. Pasted copies can break signatures: upload the original .eml for a definitive check.`
                      : `Signature by ${domain} did not verify: the message was changed after signing, or the signature is forged.`,
        });
    }

    // SPF: was the sending server allowed to send for the envelope domain?
    const spf = result.spf || undefined;
    const spfResult = spf?.status?.result ?? "none";
    const spfClaim = claimed(meta.authResults, "spf");
    const envelope = sender?.split("@").pop() ?? spf?.domain ?? "the sender";
    checks.push({
        mech: "SPF",
        claimed: spfClaim,
        verified: hop ? spfResult : "unverified",
        agrees: hop ? agreement(spfClaim, spfResult) : null,
        detail: !hop
            ? "No sending server address in the Received headers, so SPF cannot be re-checked."
            : spfResult === "pass"
              ? `Live DNS: ${envelope} authorises ${hop.ip} to send its mail.`
              : spfResult === "none"
                ? `${envelope} publishes no SPF record: any server can claim to send for it.`
                : spfResult === "fail" || spfResult === "softfail"
                  ? `Live DNS: ${envelope} does not authorise ${hop.ip} to send its mail.`
                  : spfResult === "temperror"
                  ? `${envelope} did not answer DNS queries: no SPF record could be found.`
                  : `SPF check for ${envelope} returned ${spfResult}.`,
    });

    // DMARC: does an aligned SPF or DKIM pass back up the visible From domain?
    const dmarc = result.dmarc || undefined;
    const dmarcResult = dmarc?.status?.result ?? "none";
    const dmarcClaim = claimed(meta.authResults, "dmarc");
    const from = dmarc?.domain ?? "the From domain";
    checks.push({
        mech: "DMARC",
        claimed: dmarcClaim,
        verified: dmarcResult,
        agrees: agreement(dmarcClaim, dmarcResult),
        detail:
            dmarcResult === "pass"
                ? `${from} vouches for this message${dmarc?.p ? ` and enforces p=${dmarc.p}` : ""}.`
                : dmarcResult === "fail"
                  ? `Nothing ties this message to ${from}${dmarc?.p ? `, which asks receivers to ${dmarc.p} such mail` : ""}.`
                  : dmarcResult === "none" || dmarcResult === "temperror"
                    ? `${from} publishes no DMARC policy, so nothing vouches for mail from it.`
                    : `DMARC for ${from} returned ${dmarcResult}.`,
    });

    return checks;
}

/** The sender domain's published DMARC policy, from live DNS. Works even without headers. */
export async function senderPolicy(domain: string): Promise<SenderPolicy> {
    try {
        const records = await Promise.race([
            resolveTxt(`_dmarc.${registrable(domain)}`),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000)),
        ]);
        const record = records.map((r) => r.join("")).find((r) => r.toLowerCase().startsWith("v=dmarc1"));
        const policy = record?.match(/\bp=(\w+)/i)?.[1]?.toLowerCase() ?? null;
        return { domain: registrable(domain), dmarc: policy };
    } catch {
        return { domain: registrable(domain), dmarc: null };
    }
}

/** Currently valid certificates for a domain, from the public Certificate Transparency logs. */
export async function certificates(domain: string): Promise<CertRecord> {
    try {
        const res = await fetch(
            `https://api.certspotter.com/v1/issuances?domain=${encodeURIComponent(domain)}&include_subdomains=false`,
            { signal: AbortSignal.timeout(5000) },
        );
        if (!res.ok) {
            return { domain, valid: null, newestDays: null, oldestDays: null };
        }
        const list = (await res.json()) as { not_before: string }[];
        const days = list.map((c) => Math.floor((Date.now() - new Date(c.not_before).getTime()) / 86_400_000));
        return {
            domain,
            valid: list.length,
            newestDays: days.length ? Math.min(...days) : null,
            oldestDays: days.length ? Math.max(...days) : null,
        };
    } catch {
        return { domain, valid: null, newestDays: null, oldestDays: null };
    }
}

const FREE_MAIL = ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "yahoo.com", "icloud.com"];

export async function verify(
    intercept: Intercept,
    raw?: { message: string | ArrayBuffer; pasted: boolean },
): Promise<Verification> {
    const senderDomain = intercept.sender.address?.includes("@") ? intercept.sender.address.split("@").pop()!.toLowerCase().replace(/>$/, "") : null;
    const linkDomains = [...new Set(intercept.links.map((l) => hostOf(l.href)).filter((h): h is string => Boolean(h)))]
        .filter((h) => !/^\d{1,3}(\.\d{1,3}){3}$/.test(h))
        .slice(0, 3);

    const [auth, policy, certs] = await Promise.all([
        raw
            ? verifyAuth(raw.message, {
                  received: intercept.headers?.received ?? [],
                  returnPath: intercept.headers?.returnPath,
                  authResults: intercept.headers?.authResults,
                  pasted: raw.pasted,
              })
            : Promise.resolve([]),
        senderDomain && !FREE_MAIL.includes(senderDomain) ? senderPolicy(senderDomain) : Promise.resolve(undefined),
        Promise.all(linkDomains.map(certificates)),
    ]);

    return { auth, senderPolicy: policy, certificates: certs, checkedAt: new Date().toISOString() };
}
