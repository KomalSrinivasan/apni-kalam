// Turn a photo of a blank form into a fillable form on a deployment and print its fields.
// Run from repo root: CONVEX_URL=https://<deployment>.convex.cloud node scripts/digitize_form.mjs <form.png|jpg>
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";
import fs from "node:fs";
const c = new ConvexHttpClient(process.env.CONVEX_URL ?? fs.readFileSync(".env.local", "utf8").match(/^VITE_CONVEX_URL=(\S+)/m)[1]);
const file = process.argv[2];
const url = await c.mutation(api.digitize.uploadUrl, {});
const type = file.endsWith(".png") ? "image/png" : "image/jpeg";
const { storageId } = await (await fetch(url, { method: "POST", headers: { "Content-Type": type }, body: fs.readFileSync(file) })).json();
const t0 = Date.now();
const r = await c.action(api.digitize.digitize, { imageId: storageId });
const s = await c.mutation(api.sessions.create, { formId: r.formId, lang: "en-IN" });
const d = await c.query(api.sessions.get, { sessionId: s });
console.log(`${d.title}: ${r.fields} fields in ${Date.now() - t0} ms`);
for (const f of d.fields) console.log(" ", f.kind.padEnd(7), f.key.padEnd(30), f.box.map((n) => n.toFixed(3)).join(","), "|", f.ask);
