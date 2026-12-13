# Dead Drop

A counter-intelligence desk for phishing, scams and impersonation. SpyHack 2026 main challenge, tackling NCSC research problem **CC4: "How do we make phishing a thing of the past?"**

Drop in a suspicious email (.eml or pasted with headers), a screenshot of a DM or email, or send one straight from Gmail or Outlook. Four AI analysts examine it independently, each with different evidence:

| Analyst | Discipline | Sees |
|---|---|---|
| KESTREL | Signals | Headers, sender authentication (SPF/DKIM/DMARC), lookalike domains, link mismatches, domain age from public registry records. Never sees the wording. |
| MAGPIE | Linguist | Only the words: pressure tactics, pretexts, impersonation tells. Never sees addresses or links. |
| CURATOR | Archivist | Searches the open web to verify the claims: real domains, real processes, known scam campaigns. |
| RED CELL | Devil's advocate | Reads the other three verdicts and argues the opposite case to stop groupthink. |

Each analyst reports a probability using the UK intelligence probability yardstick ("highly likely", "realistic possibility"…), separate from its confidence. The desk combines them, but **the human makes the final call**. Overruling the desk requires stated grounds, and every decision is filed in the case log.

## Why this design

- **Real independence.** Each analyst gets different evidence, so they cannot all make the same mistake together.
- **Meaningful human oversight.** This follows the NCSC's call to show where human judgement stays essential. The tool advises, the person decides, and overrules are recorded.
- **Catches phishing where it lands.** The browser extension sends the open email from Gmail or Outlook in one click.

## Run it

```
bun install
cp .env.example .env.local   # add ANTHROPIC_API_KEY and (optionally) ELEVENLABS_API_KEY
bun run dev
```

Open http://localhost:3000. Try the training intercepts on the left.

Agent portraits live in `public/agents/` (`kestrel.png`, `magpie.png`, `curator.png`, `redcell.png`), drawn as noir surveillance photos and dithered into 1-bit phosphor dossier photos on screen. Replace any of them with a real photo of the same name.

### Inbox extension

1. Chrome → `chrome://extensions` → enable Developer mode → **Load unpacked** → choose the `extension/` folder.
2. Open an email in Gmail or Outlook on the web and press **Send to the desk**.
3. If the desk isn't on `localhost:3000`, set its address in the extension's options.

The email travels in the URL fragment, which browsers never send to a server. The desk reads it and clears it.

## Stack

Next.js 16, Tailwind 4, Claude Opus 5.5 (vision intake, streaming analysts, server-side web search), ElevenLabs (agent voices), RDAP (domain registration dates).
