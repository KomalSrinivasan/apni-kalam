# For judges

## 1 minute

1. Open https://valuable-mandrill-612.convex.site and pick తెలుగు (or any language).
2. Press 🎤 Answer and say a mobile number in that language. Watch it land in the Mobile box. Hover it to see the words it came from.
3. Type `12345` in the same field. It is refused with the reason, and the earlier value stays.

## 5 minutes

1. Open the watch link in a second tab, then fill two or three fields in the first. The second tab updates live (Convex subscription, `convex/sessions.ts` `get`).
2. Press 🔊 Ask and 🔁 Read back. The small label shows which voice engine spoke.
3. Confirm a few fields, then press "Read all values" and "Download filled form".
4. Read `convex/lib/checks.ts` (the rules that decide what gets written) and `tests/` (10 tests: `npm test`).
5. `node scripts/voice_e2e.mjs` reproduces the results table in the README against any deployment (`CONVEX_URL=...`).
