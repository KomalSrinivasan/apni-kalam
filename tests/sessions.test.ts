// @vitest-environment edge-runtime
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

test("a rejected retry never erases a confirmed value", async () => {
  const t = convexTest(schema, modules);
  const sessionId = await t.mutation(api.sessions.create, { formId: "sbi_aof", lang: "te-IN" });
  await t.mutation(api.sessions.typeAnswer, { sessionId, field: "Mobile No.", text: "98490 12345" });
  await t.mutation(api.sessions.confirm, { sessionId, field: "Mobile No." });
  await t.mutation(api.sessions.typeAnswer, { sessionId, field: "Mobile No.", text: "12345" });

  const data = await t.query(api.sessions.get, { sessionId });
  const mobile = data!.fields.find((f) => f.key === "Mobile No.")!;
  expect(mobile.answer).toMatchObject({ value: "9849012345", confirmed: true });
  expect(mobile.rejected?.reason).toMatch(/10 digits/);
});

test("unknown forms and fields are refused", async () => {
  const t = convexTest(schema, modules);
  await expect(t.mutation(api.sessions.create, { formId: "nope", lang: "hi-IN" })).rejects.toThrow();
  const sessionId = await t.mutation(api.sessions.create, { formId: "sbi_aof", lang: "hi-IN" });
  await expect(t.mutation(api.sessions.typeAnswer, { sessionId, field: "Nope", text: "x" })).rejects.toThrow();
});

test("a relative's flag unconfirms the field until the speaker confirms again", async () => {
  const t = convexTest(schema, modules);
  const sessionId = await t.mutation(api.sessions.create, { formId: "sbi_aof", lang: "te-IN" });
  await t.mutation(api.sessions.typeAnswer, { sessionId, field: "PAN", text: "AKLPG4821Q" });
  await t.mutation(api.sessions.confirm, { sessionId, field: "PAN" });
  await t.mutation(api.sessions.flag, { sessionId, field: "PAN" });
  let pan = (await t.query(api.sessions.get, { sessionId }))!.fields.find((f) => f.key === "PAN")!;
  expect(pan.answer).toMatchObject({ confirmed: false, flagged: true });
  await t.mutation(api.sessions.confirm, { sessionId, field: "PAN" });
  pan = (await t.query(api.sessions.get, { sessionId }))!.fields.find((f) => f.key === "PAN")!;
  expect(pan.answer).toMatchObject({ confirmed: true, flagged: false });
});

test("RTGS amount in words is written by code from the amount, and cannot be typed", async () => {
  const t = convexTest(schema, modules);
  const sessionId = await t.mutation(api.sessions.create, { formId: "bob_rtgs", lang: "hi-IN" });
  await t.mutation(api.sessions.typeAnswer, { sessionId, field: "Amount", text: "2,50,000" });
  const words = (await t.query(api.sessions.get, { sessionId }))!.fields.find((f) => f.key === "Total amount in words")!;
  expect(words.answer?.value).toBe("Two lakh fifty thousand rupees only");
  await expect(t.mutation(api.sessions.typeAnswer, { sessionId, field: "Total amount in words", text: "Ten lakh" })).rejects.toThrow();
});
