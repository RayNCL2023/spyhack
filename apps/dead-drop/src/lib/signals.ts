import type { AuthCheck, Intercept } from "./types";

/**
 * Deterministic technical checks. These are KESTREL's evidence: they come from
 * metadata and infrastructure, not from reading the message's wording.
 */

export type Severity = "HIGH" | "MEDIUM" | "LOW" | "CLEAR";

export type SignalFinding = { severity: Severity; code: string; detail: string };

const SECOND_LEVEL = new Set([
    "co.uk", "org.uk", "gov.uk", "ac.uk", "ltd.uk", "plc.uk", "me.uk", "nhs.uk",
    "police.uk", "com.au", "net.au", "org.au", "co.nz", "co.in", "co.jp", "com.br", "co.za",
]);

const BRANDS: { name: string; keywords: string[]; domains: string[] }[] = [
    { name: "PayPal", keywords: ["paypal"], domains: ["paypal.com", "paypal.co.uk"] },
    { name: "Amazon", keywords: ["amazon", "prime"], domains: ["amazon.com", "amazon.co.uk"] },
    { name: "Apple", keywords: ["apple", "icloud"], domains: ["apple.com", "icloud.com"] },
    { name: "Microsoft", keywords: ["microsoft", "office 365", "outlook", "onedrive"], domains: ["microsoft.com", "office.com", "live.com", "outlook.com", "microsoftonline.com"] },
    { name: "Google", keywords: ["google", "gmail"], domains: ["google.com", "accounts.google.com"] },
    { name: "HMRC", keywords: ["hmrc", "tax refund"], domains: ["gov.uk"] },
    { name: "DVLA", keywords: ["dvla"], domains: ["gov.uk"] },
    { name: "NHS", keywords: ["nhs"], domains: ["nhs.uk", "nhs.net"] },
    { name: "Royal Mail", keywords: ["royal mail", "royalmail"], domains: ["royalmail.com", "royalmail.co.uk"] },
    { name: "Evri", keywords: ["evri", "hermes"], domains: ["evri.com"] },
    { name: "DPD", keywords: ["dpd"], domains: ["dpd.co.uk", "dpd.com"] },
    { name: "DHL", keywords: ["dhl"], domains: ["dhl.com", "dhl.co.uk"] },
    { name: "Barclays", keywords: ["barclays"], domains: ["barclays.co.uk", "barclays.com"] },
    { name: "HSBC", keywords: ["hsbc"], domains: ["hsbc.co.uk", "hsbc.com"] },
    { name: "Lloyds", keywords: ["lloyds"], domains: ["lloydsbank.com", "lloydsbank.co.uk", "lloydsbankinggroup.com"] },
    { name: "NatWest", keywords: ["natwest"], domains: ["natwest.com"] },
    { name: "Santander", keywords: ["santander"], domains: ["santander.co.uk", "santander.com"] },
    { name: "Monzo", keywords: ["monzo"], domains: ["monzo.com"] },
    { name: "Revolut", keywords: ["revolut"], domains: ["revolut.com"] },
    { name: "Netflix", keywords: ["netflix"], domains: ["netflix.com"] },
    { name: "LinkedIn", keywords: ["linkedin"], domains: ["linkedin.com"] },
    { name: "Instagram", keywords: ["instagram"], domains: ["instagram.com", "facebookmail.com", "meta.com"] },
    { name: "WhatsApp", keywords: ["whatsapp"], domains: ["whatsapp.com"] },
    { name: "TV Licensing", keywords: ["tv licen"], domains: ["tvlicensing.co.uk"] },
    { name: "DocuSign", keywords: ["docusign"], domains: ["docusign.com", "docusign.net"] },
    { name: "Coinbase", keywords: ["coinbase"], domains: ["coinbase.com"] },
];

const FREE_MAIL = ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "hotmail.co.uk", "live.co.uk", "yahoo.com", "yahoo.co.uk", "icloud.com", "proton.me", "protonmail.com", "aol.com", "gmx.com"];

const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "rebrand.ly", "cutt.ly", "shorturl.at", "rb.gy", "t.ly", "tiny.cc"];

const RISKY_TLDS = ["top", "xyz", "zip", "mov", "click", "country", "gq", "tk", "ml", "cf", "ga", "work", "support", "live", "icu", "buzz", "rest", "cfd", "sbs"];

export function hostOf(url: string) {
    try {
        return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
        return null;
    }
}

export function registrable(host: string) {
    const parts = host.toLowerCase().replace(/\.$/, "").split(".");
    if (parts.length <= 2) {
        return parts.join(".");
    }
    const last2 = parts.slice(-2).join(".");
    return SECOND_LEVEL.has(last2) ? parts.slice(-3).join(".") : last2;
}

function isOfficial(host: string, domains: string[]) {
    return domains.some((d) => host === d || host.endsWith(`.${d}`));
}

function levenshtein(a: string, b: string) {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        let prev = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const temp = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = temp;
        }
    }
    return row[b.length];
}

function label(domain: string) {
    return registrable(domain).split(".")[0];
}

function domainOfAddress(address?: string) {
    const at = address?.lastIndexOf("@") ?? -1;
    if (!address || at < 0) {
        return null;
    }
    return address.slice(at + 1).toLowerCase().trim().replace(/>$/, "");
}

function checkLookalike(host: string, where: string): SignalFinding[] {
    const findings: SignalFinding[] = [];
    const lbl = label(host);

    if (host.split(".").some((p) => p.startsWith("xn--"))) {
        findings.push({ severity: "HIGH", code: "PUNYCODE", detail: `${where} ${host} uses punycode, which can disguise lookalike characters.` });
    }

    for (const brand of BRANDS) {
        if (isOfficial(host, brand.domains)) {
            continue;
        }
        for (const official of brand.domains) {
            const offLabel = label(official);
            if (offLabel.length < 4) {
                continue;
            }
            const distance = levenshtein(lbl, offLabel);
            const maxDistance = offLabel.length <= 5 ? 1 : 2;
            if (distance > 0 && distance <= maxDistance) {
                findings.push({ severity: "HIGH", code: "LOOKALIKE", detail: `${where} ${host} is ${distance} character(s) away from ${brand.name}'s ${official}.` });
                break;
            }
            // Short names only as a whole token, so "redelivery" does not match "live".
            const tokens = host.split(/[.-]/);
            if (tokens.includes(offLabel) || (offLabel.length >= 6 && host.includes(offLabel))) {
                findings.push({ severity: "HIGH", code: "BRAND-IN-DOMAIN", detail: `${where} ${host} contains "${offLabel}" but is not a ${brand.name} domain.` });
                break;
            }
        }
    }

    const tld = host.split(".").pop() ?? "";
    if (RISKY_TLDS.includes(tld)) {
        findings.push({ severity: "MEDIUM", code: "RISKY-TLD", detail: `${where} ${host} uses .${tld}, a top-level domain heavily used in phishing.` });
    }

    return findings;
}

async function domainAge(domain: string): Promise<number | null> {
    try {
        const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
            signal: AbortSignal.timeout(4000),
            headers: { Accept: "application/rdap+json" },
        });
        if (!res.ok) {
            return null;
        }
        const data = (await res.json()) as { events?: { eventAction: string; eventDate: string }[] };
        const reg = data.events?.find((e) => e.eventAction === "registration");
        if (!reg) {
            return null;
        }
        return Math.floor((Date.now() - new Date(reg.eventDate).getTime()) / 86_400_000);
    } catch {
        return null;
    }
}

/** Fallback when the raw message was not available: what the receiving server claimed, unverified. */
function authFindings(authResults: string): SignalFinding[] {
    const findings: SignalFinding[] = [];
    for (const mech of ["spf", "dkim", "dmarc"]) {
        const match = authResults.match(new RegExp(`${mech}=(\\w+)`, "i"));
        if (!match) {
            continue;
        }
        const result = match[1].toLowerCase();
        if (result === "pass") {
            findings.push({ severity: "CLEAR", code: `${mech.toUpperCase()}-PASS`, detail: `${mech.toUpperCase()} pass claimed by the receiving server (not re-checked: raw message unavailable).` });
        } else if (["fail", "softfail", "permerror"].includes(result)) {
            findings.push({ severity: "HIGH", code: `${mech.toUpperCase()}-FAIL`, detail: `${mech.toUpperCase()}=${result}: the sender's domain did not authorise this message.` });
        } else {
            findings.push({ severity: "MEDIUM", code: `${mech.toUpperCase()}-${result.toUpperCase()}`, detail: `${mech.toUpperCase()}=${result}: authentication inconclusive.` });
        }
    }
    return findings;
}

export async function runSignals(intercept: Intercept): Promise<SignalFinding[]> {
    const findings: SignalFinding[] = [];
    const senderDomain = domainOfAddress(intercept.sender.address);
    const claimText = `${intercept.sender.name ?? ""} ${intercept.subject ?? ""}`.toLowerCase();

    // Sender
    if (senderDomain) {
        findings.push(...checkLookalike(senderDomain, "Sender domain"));

        const claimed = BRANDS.find((b) => b.keywords.some((k) => claimText.includes(k)));
        if (claimed && !isOfficial(senderDomain, claimed.domains)) {
            findings.push({ severity: "HIGH", code: "IMPERSONATION", detail: `Display name or subject claims ${claimed.name}, but the sender is ${senderDomain}.` });
        }
        if (claimed && FREE_MAIL.includes(senderDomain)) {
            findings.push({ severity: "MEDIUM", code: "FREE-MAIL", detail: `Claims ${claimed.name} but writes from a free webmail account.` });
        }
        if (claimed && isOfficial(senderDomain, claimed.domains)) {
            findings.push({ severity: "CLEAR", code: "OFFICIAL-DOMAIN", detail: `Sender domain ${senderDomain} is an official ${claimed.name} domain.` });
        }
    } else if (intercept.sender.address) {
        findings.push({ severity: "LOW", code: "NON-EMAIL-SENDER", detail: `Sender is identified only as "${intercept.sender.address}".` });
    } else {
        findings.push({ severity: "LOW", code: "NO-SENDER", detail: "Sender identity not captured." });
    }

    // Headers: the desk's own re-check wins over whatever the message claims about itself
    const headers = intercept.headers;
    const verification = intercept.verification;
    if (verification?.auth.length) {
        findings.push(...verifiedFindings(verification.auth));
    } else if (headers?.authResults) {
        findings.push(...authFindings(headers.authResults));
    } else {
        findings.push({ severity: "LOW", code: "NO-AUTH-HEADERS", detail: "No sender-authentication results available (SPF/DKIM/DMARC unknown)." });
    }

    const replyDomain = domainOfAddress(headers?.replyTo);
    if (senderDomain && replyDomain && registrable(replyDomain) !== registrable(senderDomain)) {
        findings.push({ severity: "MEDIUM", code: "REPLY-TO-DIVERTED", detail: `Replies are diverted to ${replyDomain}, not the sender's ${senderDomain}.` });
    }

    const returnDomain = domainOfAddress(headers?.returnPath);
    if (senderDomain && returnDomain && registrable(returnDomain) !== registrable(senderDomain)) {
        findings.push({ severity: "LOW", code: "RETURN-PATH-MISMATCH", detail: `Bounce address domain ${returnDomain} differs from sender ${senderDomain} (common with mailing services; weak signal).` });
    }

    // Links
    const linkHosts = new Set<string>();
    for (const link of intercept.links.slice(0, 25)) {
        const host = hostOf(link.href);
        if (!host) {
            continue;
        }
        linkHosts.add(host);

        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
            findings.push({ severity: "HIGH", code: "IP-LINK", detail: `Link goes to a bare IP address: ${host}.` });
        }
        if (SHORTENERS.includes(host)) {
            findings.push({ severity: "MEDIUM", code: "SHORTENED-LINK", detail: `Link hidden behind a URL shortener (${host}).` });
        }
        if (link.href.startsWith("http://")) {
            findings.push({ severity: "LOW", code: "UNENCRYPTED-LINK", detail: `Link to ${host} is not HTTPS.` });
        }

        const shownHost = hostOf(link.text.startsWith("http") ? link.text : `https://${link.text}`);
        if (shownHost && shownHost.includes(".") && /^[\w.-]+$/.test(shownHost) && registrable(shownHost) !== registrable(host)) {
            findings.push({ severity: "HIGH", code: "LINK-MISMATCH", detail: `Link shows "${link.text}" but actually goes to ${host}.` });
        }
    }

    for (const host of linkHosts) {
        findings.push(...checkLookalike(host, "Link domain"));
    }

    if (senderDomain && linkHosts.size > 0) {
        const foreign = [...linkHosts].filter((h) => registrable(h) !== registrable(senderDomain));
        if (foreign.length === linkHosts.size) {
            findings.push({ severity: "LOW", code: "OFFSITE-LINKS", detail: `None of the ${linkHosts.size} link domain(s) belong to the sender's domain.` });
        }
    }

    // Domain age, from the public registration records (RDAP)
    const toAge = [senderDomain, ...linkHosts]
        .filter((d): d is string => Boolean(d))
        .map(registrable)
        .filter((d, i, all) => all.indexOf(d) === i && !FREE_MAIL.includes(d))
        .slice(0, 4);

    const ages = await Promise.all(toAge.map(async (d) => [d, await domainAge(d)] as const));
    for (const [domain, days] of ages) {
        if (days === null) {
            findings.push({ severity: "LOW", code: "AGE-UNKNOWN", detail: `Registry did not return a registration date for ${domain}.` });
        } else if (days < 30) {
            findings.push({ severity: "HIGH", code: "NEWBORN-DOMAIN", detail: `${domain} was registered ${days} day(s) ago.` });
        } else if (days < 180) {
            findings.push({ severity: "MEDIUM", code: "YOUNG-DOMAIN", detail: `${domain} was registered ${days} days ago.` });
        } else {
            findings.push({ severity: "CLEAR", code: "ESTABLISHED-DOMAIN", detail: `${domain} has been registered for ${Math.floor(days / 365)} year(s).` });
        }
    }

    // Sender domain policy, from live DNS (useful when there are no headers to re-check)
    const policy = verification?.senderPolicy;
    if (policy && !verification?.auth.some((a) => a.mech === "DMARC")) {
        if (!policy.dmarc) {
            findings.push({ severity: "MEDIUM", code: "NO-DMARC", detail: `${policy.domain} publishes no DMARC policy, so nothing stops anyone sending mail in its name.` });
        } else if (policy.dmarc === "reject" || policy.dmarc === "quarantine") {
            findings.push({ severity: "CLEAR", code: "DMARC-ENFORCED", detail: `${policy.domain} enforces DMARC p=${policy.dmarc}: an outright spoof of this exact domain would usually be stopped.` });
        }
    }

    // Certificate Transparency: every HTTPS certificate is publicly logged
    for (const cert of verification?.certificates ?? []) {
        if (cert.valid === null) {
            continue;
        }
        if (cert.valid === 0) {
            findings.push({ severity: "MEDIUM", code: "NO-CERTIFICATE", detail: `No valid HTTPS certificate for ${cert.domain} in the public Certificate Transparency logs: it cannot serve a secure page.` });
        } else if (cert.valid <= 2 && (cert.oldestDays ?? 999) < 14) {
            findings.push({ severity: "MEDIUM", code: "FRESH-CERTIFICATE", detail: `${cert.domain}'s only certificate was issued ${cert.oldestDays} day(s) ago.` });
        } else {
            findings.push({ severity: "CLEAR", code: "CERTIFICATE-HISTORY", detail: `${cert.valid} valid certificate(s) logged for ${cert.domain}, the oldest issued ${cert.oldestDays} day(s) ago.` });
        }
    }

    // Text aimed at AI readers
    const injection = intercept.injection;
    if (injection) {
        const parts = [
            injection.instructions.length ? `${injection.instructions.length} line(s) addressing an AI or dictating a verdict` : null,
            injection.hidden.length ? `${injection.hidden.length} block(s) of text hidden from the reader` : null,
            injection.invisible >= 3 ? `${injection.invisible} invisible characters` : null,
        ].filter(Boolean);
        findings.push({ severity: "HIGH", code: "AI-INJECTION", detail: `Message contains ${parts.join(", ")}. Honest senders do not hide instructions for machines.` });
    }

    return findings;
}

function verifiedFindings(checks: AuthCheck[]): SignalFinding[] {
    return checks.map((check) => {
        const { mech, claimed, verified, detail } = check;
        if (check.agrees === false && claimed === "pass") {
            return { severity: "HIGH", code: "FORGED-AUTH-CLAIM", detail: `${mech}: the header claims pass, the desk's own check found ${verified}. ${detail}` };
        }
        if (verified === "pass") {
            return { severity: "CLEAR", code: `${mech}-VERIFIED`, detail: `${mech} verified by the desk. ${detail}` };
        }
        if (["fail", "softfail", "permerror"].includes(verified)) {
            return { severity: "HIGH", code: `${mech}-FAIL`, detail: `${mech} failed the desk's check. ${detail}` };
        }
        if (verified === "unverified") {
            return { severity: "LOW", code: `${mech}-UNVERIFIED`, detail };
        }
        return { severity: mech === "DKIM" ? "LOW" : "MEDIUM", code: `${mech}-${verified.toUpperCase()}`, detail };
    });
}
