// Reads the open email from the page and hands it to the desk in the URL fragment.
// The fragment never reaches a server log: the desk page reads it and clears it.

const DEFAULT_DESK = "http://localhost:3000";

function text(el) {
    return (el?.innerText ?? "").trim();
}

function linksIn(root) {
    if (!root) {
        return [];
    }
    return [...root.querySelectorAll("a[href^='http']")]
        .slice(0, 40)
        .map((a) => ({ text: text(a) || a.href, href: a.href }));
}

function readGmail() {
    // The last expanded message in the open thread
    const bodies = document.querySelectorAll("div.a3s");
    const body = bodies[bodies.length - 1];
    if (!body) {
        return null;
    }
    const message = body.closest("div.adn") ?? document;
    const sender = message.querySelector("span.gD[email]");
    return {
        channel: "EMAIL",
        senderName: sender?.getAttribute("name") ?? text(sender),
        senderAddress: sender?.getAttribute("email") ?? undefined,
        subject: text(document.querySelector("h2.hP")),
        body: text(body),
        links: linksIn(body),
    };
}

function readOutlook() {
    const body =
        document.querySelector("div[aria-label='Message body']") ??
        document.querySelector("div[role='document']");
    if (!body) {
        return null;
    }
    const pane = body.closest("div[role='main']") ?? document;
    const subject = pane.querySelector("[role='heading'][aria-level='2'], span[title][id*='Subject']");
    // Outlook shows the sender as "Name <address>" in a persona button's title or aria-label
    const persona = pane.querySelector("[aria-label^='From'], span[title*='@']");
    const raw = persona?.getAttribute("title") ?? persona?.getAttribute("aria-label") ?? text(persona);
    const address = raw?.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0];
    return {
        channel: "EMAIL",
        senderName: raw?.replace(/^From:?\s*/i, "").replace(/<.*>/, "").trim(),
        senderAddress: address,
        subject: text(subject),
        body: text(body),
        links: linksIn(body),
    };
}

function encode(payload) {
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    let binary = "";
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function send() {
    const payload = location.hostname === "mail.google.com" ? readGmail() : readOutlook();
    if (!payload?.body) {
        alert("Dead Drop: open an email first, then press the button.");
        return;
    }
    const { desk = DEFAULT_DESK } = await chrome.storage.sync.get("desk");
    window.open(`${desk.replace(/\/$/, "")}/#intercept=${encode(payload)}`, "_blank", "noopener");
}

function mount() {
    if (document.getElementById("dead-drop-send")) {
        return;
    }
    const button = document.createElement("button");
    button.id = "dead-drop-send";
    button.type = "button";
    button.textContent = "Send to the desk";
    button.title = "Screen this email with Dead Drop";
    button.addEventListener("click", send);
    document.body.appendChild(button);
}

mount();
