# The Registry

A station-chief console that runs a question through the whole intelligence cycle. SpyHack 2026 side challenge **Intelligence Evolved**: "Create a tool that aids the different stages of the intelligence process."

| Stage | Officer | What happens | Where the human decides |
|---|---|---|---|
| 1. Direction | You | Set one key question and the decision that rests on it. | You frame the requirement. |
| 2. Collection | HARVEST | Searches open sources from several angles and grades each on the **Admiralty system** (reliability A-F, credibility 1-6). | |
| 3. Processing | You | A source register: re-grade, exclude, or add your own material (text, screenshots, voice notes transcribed with ElevenLabs). | You control what evidence is weighed. |
| 4. Analysis | LEDGER, then RED CELL | **Analysis of Competing Hypotheses**: 3-4 hypotheses scored against every source, weighted by grade. The winner is the hypothesis with the least evidence against it. RED CELL then tries to break the conclusion (circular reporting, generous grading, missing hypotheses). | You see the matrix and the challenge before going on. |
| 5. Dissemination | HERALD | A briefing with bottom line first, key judgements in **UK probability-yardstick** language with separate confidence, gaps and further collection. Read aloud in an ElevenLabs voice, printable as a dossier. | You approve it for release. |

## Run it

```
bun install
cp .env.example .env.local   # ANTHROPIC_API_KEY, and ELEVENLABS_API_KEY for voices and voice notes
bun run dev
```

Open http://localhost:3000 and pick an example requirement. The Able Archer 83 one is the Cold War showpiece.

Agent portraits live in `public/agents/` (`harvest.png`, `ledger.png`, `redcell.png`, `herald.png`), drawn as noir surveillance photos and dithered into green-phosphor dossier photos on screen. Replace any of them with a real photo of the same name.

## Stack

Next.js 16, Tailwind 4, Claude Opus 5.5 (streaming officers, server-side web search, validated JSON results), ElevenLabs (voices, voice-note transcription).
