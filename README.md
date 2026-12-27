# Apni Kalam (your own pen)

Fill a paper form by speaking. Answer each question aloud in any of 22 Indian languages or English, and the form fills itself at the right box. Nothing is written unless it matches the words you actually said.

![Apni Kalam](docs/card.png)

**Live:** https://valuable-mandrill-612.convex.site · **Build log:** [hackathon.md](hackathon.md) · **For judges:** [docs/JUDGES.md](docs/JUDGES.md)

## Why

Millions of people in India sign bank, hospital and government forms they cannot read, because the forms are in English. Someone else fills them in. Whoever holds the pen controls the form, and that is how account-opening and loan forms get used against the people who sign them.

Apni Kalam gives the pen back. You speak, you hear every value read back in your own language, and you sign only when all of it is what you said.

## What it does

1. Pick a form (SBI account opening, Bank of Baroda RTGS slip or AIIMS attendant form) and a language.
2. Each question is asked in your language. Press the mic and answer the way you would to a clerk: "naa mobile number 98490 12345".
3. Not sure what a field means? Press "What does this mean?" and hear it explained in your language with an example.
4. The value appears in its box on the form. Hover it to see the exact words it came from.
5. Hear it read back, confirm, move on. A relative can watch the form fill live from a link, and flag any field that looks wrong so you are asked to check it again.
6. Before signing, hear every value read back once more, then download the filled form to print. It ends with a proof page: each value next to the exact words it came from.

## How the AI is kept honest

The model proposes, plain code decides.

- Sarvam **Saaras v4** turns the spoken answer into text.
- **sarvam-105b** returns `{value, quote}`: the value for the form and the exact words it came from.
- `convex/lib/checks.ts` writes the value only if the quote really is in the transcript **and** the value passes its field check: 10-digit mobile starting 6-9, PAN `ABCDE1234F`, IFSC `SBIN0001234`, 6-digit PIN, a real calendar date, Aadhaar with its Verhoeff checksum.
- Anything that fails is shown as "Not written: reason, please answer again". It is never guessed, and a failed retry never erases a value you already confirmed.

## Results so far

**Every field of all three forms, two fictional people, two languages** (`scripts/eval_synthetic.mjs`, answers fixed in `eval/truth.json` before any run, raw results in `eval/results-synthetic.json`). Each answer is spoken by Sarvam's TTS and goes through the live app's own answer action.

| | Count |
|---|---|
| Fields | 68 (Telugu 34, Hindi 34) across SBI account opening, Bank of Baroda RTGS slip, AIIMS form |
| Written exactly right | **61** |
| Name written with a spelling variant ("Lakshmidevi" for "Lakshmi Devi") | 5 |
| Address written with a spelling variant ("Kankadbagh" for "Kankarbagh", "4.12" when "four point one two" was said) | 2 |
| Wrong number, date, PAN, IFSC or mobile written | **0** |
| Median time per field | 2.2 s |

The first run of this eval scored 49 of 68. It caught the model writing sentences into short boxes ("I am his son." for Relationship, "The girl child" for Sex), so text boxes now refuse sentences and gender maps to the form's options. The read-back before confirming exists for the variants that remain: a person hears "Lakshmidevi" and can correct it.

This is synthetic speech. A test with real speakers is next.

## Built with

| Partner | What it does here | Where |
|---|---|---|
| Convex | Sessions and answers, the live form query that the watch link subscribes to, Sarvam calls in actions, static hosting, rate limiting | `convex/schema.ts`, `convex/sessions.ts`, `convex/voice.ts`, `convex/convex.config.ts` |
| Sentry | Browser errors and latency, tagged by the step that failed. User info, cookies, request bodies and AI inputs are switched off because answers hold PAN and phone numbers | `src/main.tsx`, `src/App.tsx` |
| Sarvam Saaras v4 | Speech to text in 23 languages | `convex/voice.ts` (`transcribe`) |
| sarvam-105b | Value plus quote, strict JSON schema | `convex/voice.ts` (`propose`) |
| Sarvam Translate / Transliterate | Questions in 22 languages; values to English letters | `scripts/translate_questions.py`, `convex/voice.ts` (`toEnglish`) |
| Sarvam's latest TTS model, Bulbul v4 Flash | Questions and read-backs in 11 languages, Flash as fallback | `convex/voice.ts` (`speak`) |

## What it can't do yet

- Three forms (SBI account opening, Bank of Baroda RTGS slip, AIIMS attendant form). Box positions come from each form's PDF text layer; scanned forms with no text layer need Sarvam's document reader, which is the next step.
- Spoken questions in 11 languages. The other 12 show the question on screen; answering by voice still works.
- No accounts and no storage of documents. Sessions hold only the typed or spoken answers.
- Tested on synthetic speech only so far.

## Run it

```bash
npm install
npx convex dev            # local backend, no account needed
npx convex env set SARVAM_API_KEY   # paste your key when asked
npm run dev               # in a second terminal: npx vite
npm test
```

Without a Sarvam key the app still runs and every answer can be typed; typed answers go through the same checks.
