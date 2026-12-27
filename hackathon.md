# Hackathon log

- **Project:** Apni Kalam
- **Event:** Build Break
- **What it does:** Fills a paper form when you answer its questions aloud in any of 22 Indian languages or English, writing a value only if it matches the exact words you said and passes the field's format check.
- **Live app:** https://valuable-mandrill-612.convex.site
- **Repo:** https://github.com/KomalSrinivasan/apni-kalam
- **Frontend:** Convex static hosting
- **Convex deployment:** https://valuable-mandrill-612.convex.cloud
- **Components:** @convex-dev/static-hosting, @convex-dev/rate-limiter
- **Partner stack:** convex, sentry
- **Convex features:** schema, indexes, queries, mutations, actions, internal functions, scheduled functions, file storage, typed env, realtime subscriptions, static hosting, rate limiting
- **Auth:** none
- **AI models:** Sarvam Doc AI Parse (form photos), Sarvam saaras:v4 (speech to text), sarvam-105b-conversations (field value + quote), sarvam-translate:v1 and Sarvam Transliterate (English letters), bulbul:v4-flash and Sarvam's latest TTS model (pre-release; id kept in a Convex env var at Sarvam's request)
- **Started:** 2026-12-25T07:26:09Z
- **Last updated:** 2026-12-27T07:59:42Z

## Partner evidence

- **Convex:** sessions, answers and uploaded-form tables, live form query, Sarvam calls in actions, file storage for form photos, scheduled translation, static hosting and rate limiter components (`convex/schema.ts`, `convex/sessions.ts`, `convex/voice.ts`, `convex/digitize.ts`, `convex/convex.config.ts`)
- **Sentry:** browser error and latency reporting with user info, cookies, bodies, query params and AI inputs turned off; failed Sarvam steps are tagged by step (`src/main.tsx`, `src/App.tsx`, `package.json`)

## Log

### 2026-12-25 - f53eeac
Started from the Convex React + Vite template. The only thing carried over from before the event is the answer-box coordinates for the SBI account opening form (`convex/lib/forms.ts`), measured by a separate offline spike that is not part of this repo.

### 2026-12-25 - f8cf31e
First working loop. A spoken answer goes to Sarvam Saaras v4, sarvam-105b proposes a value plus the exact words it came from, and plain code in `convex/lib/checks.ts` writes it only if the quote is in the transcript and the value passes its check (mobile, PAN, IFSC, PIN, date, Aadhaar with Verhoeff checksum). Rejected attempts are kept but never overwrite a confirmed value. A second tab can watch the form fill live through a Convex subscription. Convex features: schema, index on session and field, queries, mutations, actions. 10 tests (vitest + convex-test).

### 2026-12-25 - ca7ca91
Live on `descriptive-elk-203.convex.site` through `@convex-dev/static-hosting`. Sarvam calls go through a `@convex-dev/rate-limiter` token bucket so a public demo cannot drain credits.

### 2026-12-25 - e774856
22 Indian languages and English. Questions were translated once with Sarvam Translate into `convex/lib/questions.json` (`scripts/translate_questions.py`). Names are transliterated and other words translated to English letters before the check. Real-voice test (`scripts/voice_e2e.mjs`): 5 of 5 fields correct on the live deployment in Telugu, Hindi, Tamil and English, 2 to 4 s each.

### 2026-12-27 - fb89d16
Questions and read-backs now use Sarvam's latest TTS model (Sarvam Year-End Beta Testers track), with automatic fallback to Bulbul v4 Flash. The UI shows which engine spoke.

### 2026-12-27 - 5e4efc1
Added the "before you sign" step: every confirmed value is read back in the user's language, then the values are drawn onto the blank form and downloaded as a PNG to print. Client-side canvas, no new backend.

### 2026-12-27 - fd8603b
Added "What does this mean?": sarvam-105b explains the current field in two simple sentences with an example answer, in the user's own script, and the TTS reads it aloud. Tested in Telugu (No. of Dependents) and Hindi (Profession).

### 2026-12-27 - d1cf3e6
A relative on the watch link can press ⚑ on any filled field; it is unconfirmed and the speaker is told to check it again (`flag` mutation, `flagged` on answers). The downloaded form now has a proof page listing every value with the exact words it came from, voice or typed, and the time. 11 tests.

### 2026-12-27 - 33168c5
Renamed from Bolke Bharo to Apni Kalam ("your own pen") after finding another public project with the earlier name and a similar pitch. Repo moved to github.com/KomalSrinivasan/apni-kalam; GitHub redirects the old link.

### 2026-12-27 - 7e05f1a
Moved to a production Convex deployment on the team account (the first, temporary project ran out of its limits). Live at valuable-mandrill-612.convex.site; `npm run deploy` builds, pushes functions and uploads the site. Real-voice test on production: 5 of 5 fields correct, 2.3 to 3.6 s each.

### 2026-12-27 - 0b40ee0
Sentry React SDK on the live site: browser errors and 20% of page traces, with `dataCollection` locked down (no user info, cookies, bodies, query params or AI inputs, since answers hold PAN and phone numbers). Unexpected failures are captured with the step that failed. A test event reached the Sentry project after deploy.

### 2026-12-27 - 17babcf
Added the Bank of Baroda RTGS/NEFT slip and the AIIMS attendant form with a form picker, and their questions in 22 languages. On the RTGS slip the amount in words is computed by code from the confirmed amount (Indian numbering) and can never be typed or spoken in. Account numbers are checked for 9 to 18 digits.

### 2026-12-27 - 36bae8b
Ran a synthetic eval over all 68 fields of the three forms in Telugu and Hindi against production (`scripts/eval_synthetic.mjs`, truth fixed in `eval/truth.json`). First run 49 of 68: it caught sentences written into short boxes. Text boxes now refuse sentence-like values, gender maps to Male, Female or Other. Second run: 61 exact, 5 name spelling variants, 2 address variants, 0 wrong numbers, dates or codes, median 2.2 s per field. 17 tests.

### 2026-12-27 - 012c204
Added `convex/lib/layout.ts`: given the label blocks from Sarvam's document reader and the labels the model chose, code decides each answer box (end of the label to the next label in the block, the next block on the line, or the empty box the reader saw beside it). Tested on real reader output for two forms; on the synthetic form with known boxes all 9 fields overlap the true blank (mean IoU about 0.8).

### 2026-12-27 - a19d667
"Use your own form": upload a photo of any blank form. Sarvam Doc AI Parse reads it, sarvam-105b names the blanks with kind and question (strict JSON schema), the layout code places boxes, and the form is stored in a new `customForms` table with the image in Convex file storage. Questions for each language are translated in a scheduled action and appear live. Production: synthetic form to 9 fields in about 5 s; the AIIMS form to 18 fields. 22 tests.
