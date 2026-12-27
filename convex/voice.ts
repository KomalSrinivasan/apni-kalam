import { ConvexError, v } from "convex/values";
import { action, env } from "./_generated/server";
import { internal } from "./_generated/api";
import { checkValue, quoteInTranscript } from "./lib/checks";
import { field } from "./sessions";
import { lang } from "./schema";
import { language } from "./lib/languages";

const BASE = "https://api.sarvam.ai";

function key() {
  if (!env.SARVAM_API_KEY) throw new ConvexError("Voice is off right now. Type the answer instead.");
  return env.SARVAM_API_KEY;
}

async function sarvam(path: string, init: RequestInit) {
  const res = await fetch(BASE + path, { ...init, headers: { "api-subscription-key": key(), ...init.headers } });
  if (!res.ok) throw new Error(`Sarvam ${path} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return await res.json();
}

/** Saaras v4: one answer clip (under 30 s) to text in the speaker's script. */
async function transcribe(audio: ArrayBuffer, mime: string, language: string): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([audio], { type: mime }), "answer.webm");
  form.append("model", "saaras:v4");
  form.append("language_code", language);
  form.append("mode", "codemix");
  return ((await sarvam("/speech-to-text", { method: "POST", body: form })).transcript ?? "").trim();
}

/** sarvam-105b proposes a value plus the exact words it came from; plain code decides. */
async function propose(label: string, kind: string, transcript: string) {
  const body = {
    model: "sarvam-105b-conversations",
    temperature: 0,
    max_tokens: 300,
    messages: [
      {
        role: "system",
        content:
          "You fill one field of an Indian bank or hospital form from what a person said in an Indian language or English. " +
          "Return the value exactly as a clerk would write it in the box, in English: names transliterated in English letters, numbers as digits, dates as DD/MM/YYYY, " +
          "and other answers as the short English form answer of 1 to 5 words, never a sentence (say \"Son\" not \"I am his son\", \"Indian\" not \"Indian citizen\", \"Knee replacement\" not \"He had knee surgery\"). " +
          "For gender return Male, Female or Other. " +
          "quote must be copied exactly, character for character, from the transcript: the words the value came from. " +
          "If the transcript does not contain the answer, set found to false and leave value and quote empty. Never guess.",
      },
      { role: "user", content: `Field: ${label} (type: ${kind})\nTranscript: ${transcript}` },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "field_value",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["found", "value", "quote"],
          properties: { found: { type: "boolean" }, value: { type: "string" }, quote: { type: "string" } },
        },
      },
    },
  };
  const r = await sarvam("/v2/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return JSON.parse(r.choices[0].message.content) as { found: boolean; value: string; quote: string };
}

const TRANSLIT = new Set(["hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN"]);

/** Forms are filled in English letters: names are transliterated, other words translated. Plain ASCII passes through. */
async function toEnglish(kind: string, value: string, language: string) {
  if (/^[\x20-\x7E]*$/.test(value) || language === "en-IN") return value;
  if (kind === "name" && TRANSLIT.has(language)) {
    const r = await sarvam("/transliterate", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: value, source_language_code: language, target_language_code: "en-IN" }) });
    return (r.transliterated_text as string).replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const r = await sarvam("/translate", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ input: value, source_language_code: language, target_language_code: "en-IN", model: "sarvam-translate:v1" }) });
  return (r.translated_text as string).replace(/[.।]$/, "").trim(); // checkValue refuses anything sentence-like
}

export const answer = action({
  args: { sessionId: v.id("sessions"), field: v.string(), audio: v.bytes(), mime: v.string() },
  handler: async (ctx, { sessionId, field: label, audio, mime }) => {
    const t0 = Date.now();
    const session = await ctx.runQuery(internal.sessions.sessionForVoice, { sessionId });
    if (!session) throw new Error("no session");
    const f = field(session.formId, label);
    if (!(await ctx.runMutation(internal.sessions.takeCall, {}))) throw new ConvexError("Demo is busy, try again in a minute.");

    const transcript = await transcribe(audio, mime, session.lang);
    const p = transcript ? await propose(label, f.kind, transcript) : { found: false, value: "", quote: "" };
    let verdict: { value?: string; quote?: string; reason?: string };
    if (!p.found) verdict = { reason: "answer not heard" };
    else if (!quoteInTranscript(p.quote, transcript)) verdict = { reason: "model quoted words that were not said" };
    else {
      const c = checkValue(f.kind, await toEnglish(f.kind, p.value, session.lang));
      verdict = c.ok ? { value: c.value, quote: p.quote } : { reason: c.reason };
    }
    await ctx.runMutation(internal.sessions.record, { sessionId, field: label, transcript, ms: Date.now() - t0, ...verdict });
  },
});

/** Speak a question or read-back. Tries Sarvam's latest TTS model, falls back to Bulbul v4 Flash. */
export const speak = action({
  args: { text: v.string(), lang },
  handler: async (ctx, { text, lang }): Promise<{ audio: string; engine: "latest" | "flash" }> => {
    const l = language(lang);
    if (!l?.voice) throw new ConvexError("Spoken questions are not available in this language yet. Read the question on screen.");
    if (!(await ctx.runMutation(internal.sessions.takeCall, {}))) throw new ConvexError("Demo is busy, try again in a minute.");
    const tts = (model: string, speaker: string, limit: number) =>
      sarvam("/text-to-speech", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: text.slice(0, limit), language_code: lang, model, speaker }),
      });
    if (env.SARVAM_TTS_BETA_MODEL && l.betaVoice) {
      try {
        return { audio: (await tts(env.SARVAM_TTS_BETA_MODEL, l.betaVoice, 500)).audios[0], engine: "latest" };
      } catch (e) {
        console.warn("latest TTS failed, using Flash", String(e).slice(0, 200));
      }
    }
    return { audio: (await tts("bulbul:v4-flash", l.voice, 2500)).audios[0], engine: "flash" };
  },
});

/** Explain a form field in plain words, in the user's language, for people who do not know what it asks. */
export const explain = action({
  args: { field: v.string(), lang, formTitle: v.optional(v.string()) },
  handler: async (ctx, { field: label, lang, formTitle }): Promise<string> => {
    const l = language(lang);
    if (!l) throw new ConvexError("unsupported language");
    if (!(await ctx.runMutation(internal.sessions.takeCall, {}))) throw new ConvexError("Demo is busy, try again in a minute.");
    const r = await sarvam("/v2/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: "sarvam-105b-conversations",
        temperature: 0.3,
        max_tokens: 200,
        messages: [
          { role: "system", content: `You help someone with little schooling fill an Indian form. Explain what the field asks in two short, simple sentences in ${l.name}, written in ${l.name} script, with one example answer. No English except the field name.` },
          { role: "user", content: `Field "${label.replace(/#\d+$/, "")}" on the form: ${(formTitle ?? "an Indian bank form").slice(0, 80)}` },
        ],
      }),
    });
    return (r.choices[0].message.content as string).trim();
  },
});
