# Verity

A claim-checking bureau for disinformation. SpyHack 2026 side challenge **No Time to Lie**: "Create a tool that could help decide if something is real or not and defeat disinformation."

Bring in anything you saw or heard: a viral post, a screenshot of a message, or a **forwarded voice note** (transcribed with ElevenLabs). Four AI analysts test it separately, each from a different angle:

| Analyst | Discipline | Question it answers |
|---|---|---|
| LANTERN | Fact-checker | Is the core claim true? Searches reliable sources and checks whether an old story is being recirculated as new. |
| ECHO | Propaganda analyst | Does the wording behave like disinformation? Names the technique: fear hooks, false urgency, fake experts, cherry-picking. Never fact-checks, never sees the source. |
| TRACER | Provenance | Where did it come from, and did the claimed source really say it? Earliest appearance, account signals, doctoring, and the voice-clone scam pattern for voice notes. |
| RED CELL | Devil's advocate | Reads the other three and argues the other side to stop groupthink. |

Verdicts use the UK intelligence probability yardstick ("highly likely", "realistic possibility"…) with a separate confidence level. The bureau combines them, and **you decide** whether to file the claim as verified, false or unverified. Overruling the bureau requires stated grounds.

## Run it

```
bun install
cp .env.example .env.local   # ANTHROPIC_API_KEY, and ELEVENLABS_API_KEY for voice notes and voices
bun run dev
```

Open http://localhost:3000 and try the training claims, or upload a voice note (.mp3, .m4a, .ogg, .wav).

Agent portraits live in `public/agents/` (`lantern.png`, `echo.png`, `tracer.png`, `redcell.png`), drawn as noir surveillance photos and dithered into amber dossier photos on screen. Replace any of them with a real photo of the same name.

## Stack

Next.js 16, Tailwind 4, Claude Opus 5.5 (vision intake, streaming analysts, server-side web search), ElevenLabs Scribe (voice-note transcription) and TTS (analyst voices).
