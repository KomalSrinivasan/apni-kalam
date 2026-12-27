import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const lang = v.string(); // checked against lib/languages.ts

export const fieldKind = v.union(
  v.literal("name"), v.literal("text"), v.literal("number"), v.literal("date"), v.literal("mobile"), v.literal("pan"),
  v.literal("pin"), v.literal("ifsc"), v.literal("aadhaar"), v.literal("account"), v.literal("gender"), v.literal("derived"),
);

export default defineSchema({
  // Forms read from an uploaded photo by Sarvam's document reader. questions: language -> field key -> question.
  customForms: defineTable({
    title: v.string(),
    imageId: v.id("_storage"),
    fields: v.array(v.object({ key: v.string(), kind: fieldKind, box: v.array(v.number()) })),
    questions: v.record(v.string(), v.record(v.string(), v.string())),
  }),
  sessions: defineTable({ formId: v.string(), lang }),
  // One row per accepted or rejected attempt; the latest per field is what the form shows.
  answers: defineTable({
    sessionId: v.id("sessions"),
    field: v.string(),
    transcript: v.string(),
    value: v.optional(v.string()),
    quote: v.optional(v.string()),
    reason: v.optional(v.string()),
    source: v.union(v.literal("voice"), v.literal("typed")),
    confirmed: v.boolean(),
    flagged: v.optional(v.boolean()), // a watching relative asked for this field to be checked again
    ms: v.optional(v.number()),
  }).index("by_session_field", ["sessionId", "field"]),
});
