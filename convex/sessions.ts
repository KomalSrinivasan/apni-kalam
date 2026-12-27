import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, query, type QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { FormField } from "./lib/forms";
import { lang } from "./schema";
import { forms, type FormId } from "./lib/forms";
import { amountInWords, checkValue } from "./lib/checks";
import { language } from "./lib/languages";
import questions from "./lib/questions.json";
import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";

const limiter = new RateLimiter(components.rateLimiter, {
  // ponytail: one global bucket; per-session keys if one demo user starves others
  sarvamCalls: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 20 },
});

const Q = questions as Record<string, Record<string, string>>;

/** A built-in form, or one read from an uploaded photo. questions: field key -> question in `lang` (English fallback). */
export async function loadForm(ctx: QueryCtx, formId: string, lang: string) {
  if (formId in forms) {
    const f = forms[formId as FormId];
    return { title: f.title, image: f.image as string, fields: f.fields as FormField[], q: Q[lang] ?? Q["en-IN"], custom: false };
  }
  const id = ctx.db.normalizeId("customForms", formId);
  const doc = id && (await ctx.db.get("customForms", id));
  if (!doc) return null;
  const q: Record<string, string> = { _confirm: (Q[lang] ?? Q["en-IN"])._confirm, ...doc.questions["en-IN"], ...(doc.questions[lang] ?? {}) };
  return { title: doc.title, image: (await ctx.storage.getUrl(doc.imageId)) ?? "", fields: doc.fields as FormField[], q, custom: !doc.questions[lang] };
}

export async function getField(ctx: QueryCtx, formId: string, key: string) {
  const f = (await loadForm(ctx, formId, "en-IN"))?.fields.find((x) => x.key === key);
  if (!f) throw new Error(`unknown field ${formId}/${key}`);
  return f;
}

export const create = mutation({
  args: { formId: v.string(), lang },
  handler: async (ctx, { formId, lang }) => {
    if (!language(lang)) throw new Error("unsupported language");
    const form = await loadForm(ctx, formId, lang);
    if (!form) throw new Error("unknown form");
    // An uploaded form has English questions only; translate them into this language in the background.
    if (form.custom && lang !== "en-IN") await ctx.scheduler.runAfter(0, internal.digitize.translateQuestions, { formId, lang });
    return await ctx.db.insert("sessions", { formId, lang });
  },
});

export const get = query({
  args: { sessionId: v.id("sessions") },
  handler: async (ctx, { sessionId }) => {
    const session = await ctx.db.get("sessions", sessionId);
    if (!session) return null;
    const form = await loadForm(ctx, session.formId, session.lang);
    if (!form) return null;
    const q = form.q;
    const fields = await Promise.all(
      form.fields.map(async (f) => {
        // ponytail: scans this field's attempts newest-first; fine for tens of retries per field
        const attempts = await ctx.db
          .query("answers")
          .withIndex("by_session_field", (q) => q.eq("sessionId", sessionId).eq("field", f.key))
          .order("desc")
          .take(20);
        const answer = attempts.find((a) => a.value) ?? null;
        const rejected = attempts[0] && !attempts[0].value ? attempts[0] : null;
        return { ...f, ask: q[f.key] ?? f.key, answer, rejected };
      }),
    );
    // Derived fields are written by code, never by the model: amount in words follows the confirmed Amount.
    const amount = fields.find((f) => f.key === "Amount")?.answer;
    for (const f of fields) {
      if (f.kind !== "derived" || !amount?.value) continue;
      const words = amountInWords(Number(amount.value));
      if (words) f.answer = { ...amount, value: words, quote: `computed from ${amount.value}`, source: "typed" as const };
    }
    return { session, title: form.title, image: form.image, fields, confirmPhrase: q._confirm, voice: !!language(session.lang)?.voice };
  },
});

/** Typed fallback: same checks as voice, so typed values obey the same rules. */
export const typeAnswer = mutation({
  args: { sessionId: v.id("sessions"), field: v.string(), text: v.string() },
  handler: async (ctx, { sessionId, field: key, text }) => {
    const session = await ctx.db.get("sessions", sessionId);
    if (!session) throw new Error("no session");
    const f = await getField(ctx, session.formId, key);
    if (f.kind === "derived") throw new Error("derived fields are computed");
    const r = checkValue(f.kind, text);
    await ctx.db.insert("answers", {
      sessionId, field: key, transcript: text, source: "typed", confirmed: false,
      ...(r.ok ? { value: r.value, quote: text } : { reason: r.reason }),
    });
  },
});

export const confirm = mutation({
  args: { sessionId: v.id("sessions"), field: v.string() },
  handler: async (ctx, { sessionId, field: key }) => {
    const attempts = await ctx.db
      .query("answers")
      .withIndex("by_session_field", (q) => q.eq("sessionId", sessionId).eq("field", key))
      .order("desc")
      .take(20);
    const latest = attempts.find((a) => a.value);
    if (latest) await ctx.db.patch("answers", latest._id, { confirmed: true, flagged: false });
  },
});

export const record = internalMutation({
  args: {
    sessionId: v.id("sessions"), field: v.string(), transcript: v.string(),
    value: v.optional(v.string()), quote: v.optional(v.string()), reason: v.optional(v.string()), ms: v.number(),
  },
  handler: async (ctx, a) => {
    await ctx.db.insert("answers", { ...a, source: "voice", confirmed: false });
  },
});

export const takeCall = internalMutation({
  args: {},
  handler: async (ctx) => {
    const { ok } = await limiter.limit(ctx, "sarvamCalls");
    return ok;
  },
});

export const sessionForVoice = internalQuery({
  args: { sessionId: v.id("sessions"), field: v.string() },
  handler: async (ctx, { sessionId, field: key }) => {
    const session = await ctx.db.get("sessions", sessionId);
    return session && { session, field: await getField(ctx, session.formId, key) };
  },
});

/** A relative on the watch link asks for a field to be checked again: it is unconfirmed and marked. */
export const flag = mutation({
  args: { sessionId: v.id("sessions"), field: v.string() },
  handler: async (ctx, { sessionId, field: key }) => {
    const attempts = await ctx.db
      .query("answers")
      .withIndex("by_session_field", (q) => q.eq("sessionId", sessionId).eq("field", key))
      .order("desc")
      .take(20);
    const latest = attempts.find((a) => a.value);
    if (latest) await ctx.db.patch("answers", latest._id, { confirmed: false, flagged: true });
  },
});
