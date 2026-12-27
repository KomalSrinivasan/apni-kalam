import { ConvexError, v } from "convex/values";
import { action, internalAction, internalMutation, internalQuery, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { answerBox, type Block, type Box } from "./lib/layout";
import { key, sarvam } from "./voice";
import { fieldKind } from "./schema";

const KINDS = ["name", "text", "number", "date", "mobile", "pan", "pin", "ifsc", "aadhaar", "account", "gender"];

export const uploadUrl = mutation({ args: {}, handler: async (ctx) => await ctx.storage.generateUploadUrl() });

/** Sarvam's document reader: one page image in, text blocks with their positions out. */
async function readPage(image: Blob): Promise<Block[]> {
  const form = new FormData();
  form.append("file", image, image.type === "image/png" ? "form.png" : "form.jpg");
  form.append("language", "en-IN");
  form.append("output_format", "json");
  const res = await fetch("https://api.sarvam.ai/doc-ai/v1/job/parse", { method: "POST", headers: { "api-subscription-key": key() }, body: form });
  if (!res.ok) throw new ConvexError(`Could not read the form (${res.status}). Try a clearer photo.`);
  const { job_id } = await res.json();
  for (let i = 0; i < 45; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const st = await (await fetch(`https://api.sarvam.ai/doc-ai/v1/job/${job_id}/status`, { headers: { "api-subscription-key": key() } })).json();
    if (["failed", "rejected"].includes(st.status)) throw new ConvexError("The document reader could not read this photo. Try a flatter, brighter photo.");
    if (["completed", "partially_completed"].includes(st.status)) break;
  }
  const out = await (await fetch(`https://api.sarvam.ai/doc-ai/v1/job/${job_id}/results`, { headers: { "api-subscription-key": key() } })).json();
  const page = out?.documents?.[0]?.pages?.[0];
  if (!page?.blocks?.length) throw new ConvexError("No text found on this photo.");
  return page.blocks.map((b: { block_id: string; text: string; bbox_norm: number[] }) => ({ id: b.block_id, text: b.text, box: b.bbox_norm as Box }));
}

type Pick = { block_id: string; label: string; kind: string; question: string };

/** sarvam-105b names the blanks a person fills in; it never places them. */
async function pickFields(blocks: Block[]): Promise<{ title: string; fields: Pick[] }> {
  const list = blocks.map((b) => `${b.id} [${b.box.map((n) => n.toFixed(3)).join(",")}] ${b.text.replace(/\n/g, " / ").slice(0, 160)}`).join("\n");
  const r = await sarvam("/v2/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-105b-conversations",
      temperature: 0,
      max_tokens: 2500,
      messages: [
        {
          role: "system",
          content:
            "You look at the text blocks of a blank Indian form (id, [x0,y0,x1,y1] page position, text) and list the blanks the applicant fills in. " +
            "For each: block_id, label copied exactly as it appears in that block's text (one block can hold several labels, like 'Age: Sex:'), " +
            `kind (one of ${KINDS.join(", ")}), and a short, simple English question to ask the applicant. ` +
            "Skip signatures, photos, office-use-only boxes, staff or bank fields, instructions, terms and checkbox lists. Also return a short title for the form.",
        },
        { role: "user", content: list },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "form_fields",
          strict: true,
          schema: {
            type: "object", additionalProperties: false, required: ["title", "fields"],
            properties: {
              title: { type: "string" },
              fields: {
                type: "array",
                items: {
                  type: "object", additionalProperties: false, required: ["block_id", "label", "kind", "question"],
                  properties: { block_id: { type: "string" }, label: { type: "string" }, kind: { type: "string", enum: KINDS }, question: { type: "string" } },
                },
              },
            },
          },
        },
      },
    }),
  });
  return JSON.parse(r.choices[0].message.content);
}

/** Photo of a blank form in, a fillable form out. */
export const digitize = action({
  args: { imageId: v.id("_storage") },
  handler: async (ctx, { imageId }): Promise<{ formId: Id<"customForms">; fields: number }> => {
    if (!(await ctx.runMutation(internal.sessions.takeCall, {}))) throw new ConvexError("Demo is busy, try again in a minute.");
    const image = await ctx.storage.get(imageId);
    if (!image) throw new ConvexError("Upload failed, try again.");
    if (image.size > 5_000_000 || !/^image\/(png|jpe?g)$/.test(image.type)) throw new ConvexError("Use a PNG or JPG photo under 5 MB.");
    const blocks = await readPage(image);
    const { title, fields: raw } = await pickFields(blocks);
    // The model sometimes merges labels that share a block ("Age: Sex"); split them so each blank gets its own box.
    const picks: Pick[] = raw.flatMap((p) => {
      const parts = p.label.split(/:\s+/).map((x) => x.replace(/[:\s]+$/, "")).filter(Boolean);
      if (parts.length < 2) return [p];
      return parts.map((label) => ({
        ...p, label,
        kind: /^(sex|gender)$/i.test(label) ? "gender" : /^age$/i.test(label) ? "number" : p.kind,
        question: `What is the ${label.toLowerCase()}?`,
      }));
    });
    const byBlock = new Map<string, Pick[]>();
    for (const p of picks) byBlock.set(p.block_id, [...(byBlock.get(p.block_id) ?? []), p]);
    const seen = new Map<string, number>();
    const fields: { key: string; kind: (typeof KINDS)[number]; box: number[] }[] = [];
    const questions: Record<string, string> = {};
    for (const p of picks) {
      const block = blocks.find((b) => b.id === p.block_id);
      const others = (byBlock.get(p.block_id) ?? []).filter((o) => o !== p).map((o) => o.label);
      const box = block && answerBox(block, p.label, others, blocks);
      if (!box) continue; // the model named something with no blank next to it
      const base = p.label.replace(/[:.\s_]+$/, "").replace(/^\d+[.)]\s*/, "").trim();
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      const k = n === 1 ? base : `${base}#${n}`;
      fields.push({ key: k, kind: p.kind, box });
      questions[k] = p.question;
    }
    if (!fields.length) throw new ConvexError("No fill-in blanks found. Try a photo of the whole form, straight on.");
    const formId = await ctx.runMutation(internal.digitize.save, {
      title: title.slice(0, 80) || "Uploaded form", imageId, fields: fields as never, questions: { "en-IN": questions },
    });
    return { formId, fields: fields.length };
  },
});

export const save = internalMutation({
  args: {
    title: v.string(), imageId: v.id("_storage"),
    fields: v.array(v.object({ key: v.string(), kind: fieldKind, box: v.array(v.number()) })),
    questions: v.record(v.string(), v.record(v.string(), v.string())),
  },
  handler: async (ctx, a) => await ctx.db.insert("customForms", a),
});

/** Questions of an uploaded form, translated once per language with Sarvam Translate. */
export const translateQuestions = internalAction({
  args: { formId: v.string(), lang: v.string() },
  handler: async (ctx, { formId, lang }) => {
    const en = await ctx.runQuery(internal.digitize.englishQuestions, { formId, lang });
    if (!en) return; // already translated, or not an uploaded form
    const out: Record<string, string> = {};
    for (const [k, q] of Object.entries(en)) {
      const r = await sarvam("/translate", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: q, source_language_code: "en-IN", target_language_code: lang, model: "sarvam-translate:v1", mode: "formal" }),
      });
      out[k] = r.translated_text;
    }
    await ctx.runMutation(internal.digitize.setQuestions, { formId, lang, questions: out });
  },
});

export const englishQuestions = internalQuery({
  args: { formId: v.string(), lang: v.string() },
  handler: async (ctx, { formId, lang }) => {
    const id = ctx.db.normalizeId("customForms", formId);
    const doc = id && (await ctx.db.get("customForms", id));
    return doc && !doc.questions[lang] ? doc.questions["en-IN"] : null;
  },
});

export const setQuestions = internalMutation({
  args: { formId: v.string(), lang: v.string(), questions: v.record(v.string(), v.string()) },
  handler: async (ctx, { formId, lang, questions }) => {
    const id = ctx.db.normalizeId("customForms", formId);
    const doc = id && (await ctx.db.get("customForms", id));
    if (doc) await ctx.db.patch("customForms", doc._id, { questions: { ...doc.questions, [lang]: questions } });
  },
});
