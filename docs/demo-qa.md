# DEAD DROP: demo script and Q&A crib sheet

Five first-time viewers watched a screenshot run of the demo: an NCSC email-security judge, a non-technical retired teacher, an intelligence-studies student, an AI engineering judge, and a sponsor at the back of the room. Every one of them raised the same three things. Each is now fixed in the app.

## What changed after the viewing

| What confused them | Fix |
|---|---|
| "I never saw the human decide. The stamp just appeared." (all 5) | The decision bar stays pinned at the bottom of the screen. Once every analyst has reported it pulses with "Your call, analyst. The desk only advises." |
| "15% right" on genuine cases read as "only 15% correct" (4 of 5) | Rows now say "correct · desk said 15% hostile". |
| The hidden note to the AI was a small red box nobody could read (3 of 5) | When it's found, the note fills the screen for about 6 seconds in big type, with one line underneath explaining it. Any key or click dismisses it. |
| "Four copies of one model always agree, so the analysts are decorative" (3 of 5) | New **Money request** sample: a real PayPal money request with a scam phone number in the note. Authentication passes, so KESTREL says *authentic*. The other three say *forgery*, because the scam is in the words. This is the case where the AI earns its keep. |
| "Just tell me what to do" (teacher) | Under the desk's verdict there is now one plain-English line, e.g. "Treat it as a scam: don't click, reply or pay. Forward scam emails to report@phishing.gov.uk and texts to 7726." |
| CURATOR's subtitle was cut off | Subtitles now show 4 lines. |
| "Is Unsure counted as wrong?" / "How many forecasts are on the calibration chart?" | Both are labelled on the Track Record screen. |

## Recommended demo order (about 3 minutes)

1. **Power on.** Keep it short: press a key and let the boot run while you say the one-line pitch.
2. **Invoice with a passenger.** The hidden-note flash appears. Say: *"This email tried to talk our AI into trusting it. We caught it, and the desk treats it as evidence."* Point at the table where the claimed passes contradict what the desk found. Let **one** analyst speak, then click on.
3. **Money request (the hard case).** Wait for KESTREL to say authentic while the other three say forgery. Say: *"Every technical check passes. It really came from PayPal. The scam is the phone number in the note, and only reading the words catches that."* Then **you press Forgery, deliberately**, on the pulsing bar.
4. **Track record.** Show 17/17 and immediately say the caveat yourself: *"17 messages we wrote. It shows the pipeline works, not real-world accuracy."*

Skip the GitHub example unless asked. Viewers called it a rerun.

## Model answers to the questions they would ask

**"Where does the human actually decide? Can they overrule the desk?"**
"The bottom bar. The analysts only advise. I press Authentic, Forgery or Refer. If I go against the desk's leaning, it makes me write a reason, and that's filed with the case."

**"Why four analysts? It's the same model four times."**
"Yes, it's the same model, but each analyst gets different evidence and a different job: one does infrastructure, one does language, one searches the web, and one argues against the others. In the PayPal case they split. Signals says it's genuine because it really did come from PayPal. The others catch the scam in the words. When they split, the human sees why."

**"Why does RED CELL read the others first?"**
"That's its job. It's the devil's advocate, so it attacks the consensus instead of forming a fourth independent view. It's scored on whether its final call was right."

**"16/17 messages you wrote yourselves proves nothing."**
"Agreed. It's on the screen. It proves the pipeline runs end to end and is calibrated on those cases. Anyone can re-run it with `bun run eval`. The next step is a public phishing corpus plus genuine marketing mail, to measure false alarms."

**"How do you re-check DKIM from a pasted email?"**
"If you drop in the original .eml, we verify the DKIM signature cryptographically against the public key in live DNS, and check SPF and DMARC live too. If you paste text, signatures usually break, so the desk says so and asks for the original file instead of calling it forged."

**"Was the DNS really live? The domains end in .example."**
"The DNS is live. The GitHub example shows GitHub's real SPF authorising the sending IP. The demo phish uses reserved .example domains on purpose, so we don't put a real company's lookalike domain on a projector. The test set uses realistic lookalike domains."

**"Is the injection detector a rule or the model?"**
"Both. Rules run before any AI sees the message. They find text hidden with CSS, zero-width characters and AI-directed instructions. The analysts are warned, and the message is fenced off as untrusted data. A subtle injection written as ordinary prose wouldn't trip the rules. Then the analysts' own instruction applies: anything that addresses an AI counts as evidence of manipulation. We haven't red-teamed it beyond our own samples."

**"What did CURATOR's 'archive returned 9 records' search?"**
"A live web search. It looks up how the real organisation says it contacts people. In the PayPal case it found PayPal's own warning never to call phone numbers in a request note."

**"How much does it cost, and how long does it take?"**
"About 22 cents and 25–60 seconds per message on our top model. The model is one setting, so a cheaper model can triage first. For a member of the public, it's checking the one message you're unsure about, not every email."

**"Where does my message go?"**
"The text goes to the AI provider for analysis. The DNS and certificate checks only send the domain name. Case files stay in your own browser. For an organisation you'd run it on their own cloud account."

**"How does this make phishing a thing of the past, not just triage one email?"**
"Two ways. It teaches: every verdict explains why, in plain words, so people learn the tells. And it feeds reporting: the advice routes people to the NCSC's report@phishing.gov.uk and 7726, which drive takedowns. Wiring it straight into a report-phishing button is the obvious next step."

**"No HTTPS certificate is a weak signal. Most phishing has Let's Encrypt."**
"Agreed, so it's only a medium signal. The stronger one is certificate history: a certificate issued days ago with nothing before it marks a freshly set-up domain."

**"Your genuine GitHub email had no DKIM signature."**
"That sample is a hand-written copy, so it isn't signed. A real forwarded .eml shows DKIM verified."

**"Why American voices on a UK brief?"** (or Admiralty/ACH)
"It's a Cold War listening post. The voices are theatre, and you can mute them. The analysis itself uses the UK probability yardstick."

**"Can I use it on my phone, for texts and WhatsApp?"**
"Yes. Paste the text or drop a screenshot or a voice note. It's a web page, so it opens in a phone browser too."

**"Does it cost me money every time?"**
"The $3.81 was the cost of testing all 17 messages at once. One check costs about 17p on the top model, less on a cheaper one."

## Still not done (be honest if asked)

- No held-out or public corpus evaluation.
- No disagreement case in the eval beyond PayPal, so the middle calibration bands are thin.
- No direct report-to-NCSC button.
- Screenshot and voice-note input weren't in this demo run.
