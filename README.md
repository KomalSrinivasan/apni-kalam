# Apni Kalam (your own pen)

Fill a paper form by speaking. Answer each question aloud in any of 22 Indian languages or English, and the form fills itself at the right box. Nothing is written unless it matches the words you actually said.

![Apni Kalam](docs/card.png)

**Live:** https://valuable-mandrill-612.convex.site · **Build log:** [hackathon.md](hackathon.md) · **For judges:** [docs/JUDGES.md](docs/JUDGES.md)

## Why

Millions of people in India sign bank, hospital and government forms they cannot read, because the forms are in English. Someone else fills them in. Whoever holds the pen controls the form, and that is how account-opening and loan forms get used against the people who sign them.

Apni Kalam gives the pen back. You speak, you hear every value read back in your own language, and you sign only when all of it is what you said.

## What it does

1. Pick a language. The SBI account opening form opens with its 11 fields you fill yourself.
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

Real-voice test, `node scripts/voice_e2e.mjs`: Sarvam's TTS speaks five answers, the audio goes through the live app's own action.

| Language | Field | Said | Written |
|---|---|---|---|
| Telugu | Mobile | నా మొబైల్ నంబర్ 98490 12345 | 9849012345 |
| Telugu | Name | నా పేరు లక్ష్మీ దేవి గోరంట్ల | Lakshmidevi Gorantla |
| Hindi | Date of birth | चौदह अगस्त उन्नीस सौ इकहत्तर | 14/08/1971 |
| Tamil | Annual income | இரண்டு லட்சம் ரூபாய் | 200000 |
| English | PAN | A K L P G 4 8 2 1 Q | AKLPG4821Q |

5 of 5 correct, 2 to 4 seconds per field. The Telugu name failed on the first run (it came back in Telugu script) and the check refused to write it, which is how the transliteration step got added.

This is synthetic speech. A test with real speakers is next, scored against fixed answers written before the run.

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

- One form (SBI account opening). Box positions come from the form's PDF text layer; scanned forms with no text layer need Sarvam's document reader, which is the next step.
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
