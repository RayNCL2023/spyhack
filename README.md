# SpyHack: DEAD DROP and two sister desks

Built solo for **SpyHack 2026** (Manchester Intelligence Society). Won **Most On Theme** and **Hackiest Hack** (Hackathons UK).

| App | What it does | Challenge |
|---|---|---|
| [`apps/dead-drop`](apps/dead-drop) | **The flagship.** A counter-intelligence desk for suspicious emails, texts, screenshots and voice notes. It re-checks DKIM, SPF and DMARC live, plus certificate history, then four AI analysts report and you argue with them by radio. A human stamps the verdict. | From Manchester with Love: NCSC CC4, "make phishing a thing of the past" |
| [`apps/verity`](apps/verity) | The same engine aimed at disinformation: fact-checking, propaganda technique, provenance, and claims that try to brief the AI. | No Time to Lie |
| [`apps/registry`](apps/registry) | Runs a question through the whole intelligence cycle: Admiralty-graded sources, Analysis of Competing Hypotheses scored in code, a red team, and a briefing a human approves. | Intelligence Evolved |
| [`packages/engine`](packages/engine) | Shared code: the radio voice queue and sound, ElevenLabs voices and speech-to-text, push-to-talk, the prompt-injection scan, the Claude client, and the CRT and button components. | |

## Run it

```bash
bun install
bun run desks        # dev: all three apps plus a switcher at http://localhost:4100
bun run desks:prod   # production builds, smoother for demos
```

Each app needs its own `apps/<name>/.env.local` (see that app's `.env.example`): `ANTHROPIC_API_KEY` and `ELEVENLABS_API_KEY`.

To run a single app: `bun run --cwd apps/dead-drop dev`.

## Measured

`bun run eval:dead-drop` and `bun run eval:verity` run the full pipeline on labelled sets and report accuracy, false alarms, Brier score and calibration. Results: DEAD DROP 17/17 (Brier 0.020), VERITY 13/13 (Brier 0.009). We wrote both sets ourselves.

## Layout

- `apps/`: the three Next.js apps. Each was merged in with its full git history from its original repo.
- `packages/engine/`: shared code, imported as `@engine/...`.
- `launcher/`: `bun run desks`, which runs all three plus the switcher page.
- `docs/`: demo scripts and judging Q&A.
- `demo/`: demo inputs, such as the planted-instruction post for VERITY.
