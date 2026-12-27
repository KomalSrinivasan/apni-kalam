// Synthetic speech eval over every field of every form for two fictional personas.
// For each truth value: sarvam-105b writes how a person would say it aloud, Bulbul speaks it, the audio goes
// through the deployment's real answer action, and the written value is compared to truth.
// Run from repo root: CONVEX_URL=https://<deployment>.convex.cloud node scripts/eval_synthetic.mjs
// Truth: eval/truth.json (written before any run). Results: eval/results-synthetic.json
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";
import fs from "node:fs";

const key = fs.readFileSync(process.env.HOME + "/.config/sarvam/sarvam.env", "utf8").match(/^SARVAM_API_KEY=(sk\S+)/m)[1].replace(/["']/g, "");
const c = new ConvexHttpClient(process.env.CONVEX_URL ?? fs.readFileSync(".env.local", "utf8").match(/^VITE_CONVEX_URL=(\S+)/m)[1]);
const truth = JSON.parse(fs.readFileSync("eval/truth.json", "utf8"));
const PERSONA = { lakshmi: { lang: "te-IN", voice: "kavitha_te_conversation" }, suresh: { lang: "hi-IN", voice: "aarti_hi_customer" } };
const LANG = { "te-IN": "Telugu", "hi-IN": "Hindi" };

const sarvam = async (path, body) => {
  const r = await fetch("https://api.sarvam.ai" + path, { method: "POST", headers: { "api-subscription-key": key, "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${path} ${r.status} ${(await r.text()).slice(0, 150)}`);
  return r.json();
};
const sayIt = async (field, value, lang) =>
  (await sarvam("/v2/chat/completions", {
    model: "sarvam-105b-conversations", temperature: 0.4, max_tokens: 120,
    messages: [{ role: "user", content: `Write one short sentence a person would say aloud in ${LANG[lang]} (${LANG[lang]} script) to answer the form question "${field}" with the answer "${value}". Say numbers the way people speak them. Only the sentence.` }],
  })).choices[0].message.content.trim();

const norm = (label, v) => {
  v = (v ?? "").trim().toLowerCase();
  if (/date|birth/i.test(label)) { const p = v.match(/\d+/g) ?? []; return p.slice(0, 2).map((x) => x.padStart(2, "0")).join("") + (p[2] ?? ""); }
  if (/mob|contact|tel|a\/c|amount|income|age|dependents|id proof/i.test(label)) return v.replace(/\D/g, "");
  return v.replace(/[^a-z0-9]+/g, " ").trim();
};

const rows = [];
for (const [persona, { lang, voice }] of Object.entries(PERSONA)) {
  for (const [form, values] of Object.entries(truth.personas[persona])) {
    const derived = new Set(truth.derived[form] ?? []);
    const sessionId = await c.mutation(api.sessions.create, { formId: form, lang });
    for (const [field, want] of Object.entries(values)) {
      if (derived.has(field)) continue;
      const row = { persona, lang, form, field, want };
      try {
        row.said = await sayIt(field.replace(/#\d$/, ""), want, lang);
        const wav = Buffer.from((await sarvam("/text-to-speech", { text: row.said, language_code: lang, model: "bulbul:v4-flash", speaker: voice })).audios[0], "base64");
        const t0 = Date.now();
        await c.action(api.voice.answer, { sessionId, field, audio: wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength), mime: "audio/wav" });
        row.ms = Date.now() - t0;
        const f = (await c.query(api.sessions.get, { sessionId })).fields.find((x) => x.key === field);
        const latest = f.rejected && (!f.answer || f.rejected._creationTime > f.answer._creationTime) ? null : f.answer;
        row.got = latest?.value ?? null;
        row.reason = latest ? undefined : f.rejected?.reason;
        row.heard = latest?.transcript ?? f.rejected?.transcript;
        row.outcome = row.got == null ? "refused" : norm(field, row.got) === norm(field, want) ? "correct" : "wrong";
      } catch (e) { row.outcome = "error"; row.reason = String(e).slice(0, 200); }
      rows.push(row);
      console.log(row.outcome.padEnd(8), lang, form, field, "|", row.got ?? row.reason);
    }
  }
}
const count = (o) => rows.filter((r) => r.outcome === o).length;
const ms = rows.filter((r) => r.ms).map((r) => r.ms).sort((a, b) => a - b);
const summary = { when: new Date().toISOString(), deployment: c.address, fields: rows.length, correct: count("correct"), wrong: count("wrong"), refused: count("refused"), error: count("error"), median_ms: ms[Math.floor(ms.length / 2)] };
fs.writeFileSync("eval/results-synthetic.json", JSON.stringify({ summary, rows }, null, 1));
console.log(summary);
