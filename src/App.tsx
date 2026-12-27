import { useEffect, useRef, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import * as Sentry from "@sentry/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { languages, type Lang } from "../convex/lib/languages";
import { forms, type FormId } from "../convex/lib/forms";

type Route = { page: "home" } | { page: "fill" | "watch"; id: Id<"sessions"> };

function parse(hash: string): Route {
  const [, page, id] = hash.replace(/^#/, "").split("/");
  return (page === "fill" || page === "watch") && id ? { page, id: id as Id<"sessions"> } : { page: "home" };
}

export default function App() {
  const [route, setRoute] = useState(parse(location.hash));
  useEffect(() => {
    const on = () => setRoute(parse(location.hash));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return (
    <main className="mx-auto max-w-6xl p-4">
      <header className="mb-4 flex items-baseline gap-3">
        <a href="#/" className="text-2xl font-bold">Apni Kalam</a>
        <span className="text-stone-600">fill a paper form by speaking any Indian language or English</span>
      </header>
      {route.page === "home" ? <Home /> : <Form id={route.id} watch={route.page === "watch"} />}
    </main>
  );
}

function Home() {
  const create = useMutation(api.sessions.create);
  const uploadUrl = useMutation(api.digitize.uploadUrl);
  const digitize = useAction(api.digitize.digitize);
  const [formId, setFormId] = useState<string>("sbi_aof");
  const [custom, setCustom] = useState<{ id: string; label: string } | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const readForm = async (file: File) => {
    setReading("Reading your form with Sarvam's document reader..."); 
    try {
      const url = await uploadUrl();
      const { storageId } = await (await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file })).json();
      const r = await digitize({ imageId: storageId });
      setCustom({ id: r.formId, label: `Your form (${r.fields} fields found)` });
      setFormId(r.formId);
      setReading(null);
    } catch (e) {
      setReading(e instanceof ConvexError ? String(e.data) : "Could not read that photo. Try a flatter, brighter one.");
      Sentry.captureException(e, { tags: { step: "digitize" } });
    }
  };
  const start = async (lang: Lang) => {
    const id = await create({ formId, lang });
    location.hash = `#/fill/${id}`;
  };
  return (
    <div className="space-y-4">
      <p>Pick a form, then your language. The form asks one question at a time; answer aloud, hear it read back, then confirm.</p>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(forms) as FormId[]).map((f) => (
          <button key={f} onClick={() => setFormId(f)}
            className={`rounded border px-3 py-2 ${f === formId ? "border-orange-700 bg-orange-50 font-semibold" : "border-stone-300 bg-white"}`}>
            {forms[f].title}
          </button>
        ))}
        {custom && (
          <button onClick={() => setFormId(custom.id)}
            className={`rounded border px-3 py-2 ${custom.id === formId ? "border-orange-700 bg-orange-50 font-semibold" : "border-stone-300 bg-white"}`}>
            {custom.label}
          </button>
        )}
        <label className="cursor-pointer rounded border border-dashed border-stone-500 bg-white px-3 py-2">
          📷 Use your own form
          <input type="file" accept="image/png,image/jpeg" capture="environment" className="hidden"
            onChange={(e) => e.target.files?.[0] && void readForm(e.target.files[0])} />
        </label>
      </div>
      {reading && <p className="text-sm text-stone-700">{reading}</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {languages.map((l) => (
          <button key={l.code} className="rounded bg-orange-700 px-3 py-3 text-white" onClick={() => void start(l.code)}>
            <span className="block text-lg">{l.native}</span>
            <span className="block text-xs opacity-80">{l.name}{l.voice ? "" : " · text questions"}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Form({ id, watch }: { id: Id<"sessions">; watch: boolean }) {
  const data = useQuery(api.sessions.get, { sessionId: id });
  const flag = useMutation(api.sessions.flag);
  const [active, setActive] = useState(0);
  const askable = (i: number) => data?.fields[i]?.kind !== "derived";
  if (data === undefined) return <p>Loading...</p>;
  if (data === null) return <p>Session not found.</p>;
  const done = data.fields.filter((f) => f.answer?.confirmed).length;
  return (
    <div className="grid gap-4 md:grid-cols-[3fr_2fr]">
      <div className="relative self-start overflow-hidden rounded border border-stone-300 bg-white">
        <img src={data.image} alt={data.title} className="block w-full" />
        {data.fields.map((f, i) => {
          const [x0, y0, x1, y1] = f.box;
          const a = f.answer;
          return (
            <button
              key={f.key}
              title={a?.quote ? `You said: "${a.quote}"` : f.key}
              onClick={() => !watch && askable(i) && setActive(i)}
              className={`absolute flex items-center overflow-hidden px-1 text-left font-mono leading-none ${
                i === active && !watch ? "ring-2 ring-orange-600" : ""
              } ${a?.value ? (a.confirmed ? "bg-green-100/70 text-blue-900" : "bg-yellow-100/80 text-blue-900") : "bg-orange-200/30"}`}
              style={{ left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%`, fontSize: "clamp(7px, 1.1vw, 14px)" }}
            >
              {a?.value}
            </button>
          );
        })}
      </div>
      <aside className="space-y-3">
        <p className="text-sm text-stone-600">{data.title} · {done}/{data.fields.length} confirmed</p>
        {done > 0 && (
          <SafeToSign lang={data.session.lang as Lang} voice={data.voice} fields={data.fields} image={data.image} complete={done === data.fields.length} />
        )}
        {watch ? (
          <p>Watching live. Fields turn yellow when heard and green when the speaker confirms them. If something looks wrong, press ⚑ and they will be asked to check it again.</p>
        ) : (
          <>
            <Turn id={id} formTitle={data.title} lang={data.session.lang as Lang} voice={data.voice} confirmPhrase={data.confirmPhrase} field={data.fields[active]} onNext={() => {
              let n = (active + 1) % data.fields.length;
              while (!askable(n)) n = (n + 1) % data.fields.length;
              setActive(n);
            }} />
            <p className="text-sm">
              Share with family to watch live: <a className="underline" href={`#/watch/${id}`} target="_blank">watch link</a>
            </p>
          </>
        )}
        <ol className="space-y-1 text-sm">
          {data.fields.map((f, i) => (
            <li key={f.key} className={i === active && !watch ? "font-semibold" : ""}>
              {f.answer?.confirmed ? "✓" : f.answer?.value ? "•" : "○"} {f.key}
              {f.answer?.value && <span className="text-stone-600">: {f.answer.value}{f.answer.quote && ` ← "${f.answer.quote}"`}</span>}
              {f.answer?.flagged && <span className="ml-1 text-red-700">⚑ check again</span>}
              {watch && f.answer?.value && !f.answer.flagged && f.kind !== "derived" && (
                <button className="ml-2 text-xs text-red-700 underline" onClick={() => void flag({ sessionId: id, field: f.key })}>⚑ Ask to check</button>
              )}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

/** Draw confirmed values onto the blank form and download a print-ready PNG. */
async function downloadFilled(image: string, fields: FieldRow[]) {
  const img = new Image();
  img.crossOrigin = "anonymous"; // uploaded forms are served from Convex storage on another origin
  img.src = image;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  g.fillStyle = "#1e3a8a";
  for (const f of fields) {
    if (!f.answer?.confirmed || !f.answer.value) continue;
    const [x0, y0, x1, y1] = f.box;
    const h = (y1 - y0) * c.height;
    g.font = `${Math.round(h * 0.7)}px "Courier New", monospace`;
    g.textBaseline = "middle";
    g.fillText(f.answer.value, x0 * c.width + 4, (y0 * c.height) + h / 2, (x1 - x0) * c.width - 8);
  }
  // Proof page: every written value with the exact words it came from.
  const rows = fields.filter((f) => f.answer?.confirmed && f.answer.value);
  const line = 34, pad = 40;
  const out = document.createElement("canvas");
  out.width = c.width;
  out.height = c.height + pad * 3 + line * (rows.length + 2);
  const o = out.getContext("2d")!;
  o.fillStyle = "#fff"; o.fillRect(0, 0, out.width, out.height);
  o.drawImage(c, 0, 0);
  o.fillStyle = "#111"; o.textBaseline = "top";
  o.font = "bold 24px system-ui, sans-serif";
  let y = c.height + pad;
  o.fillText("Apni Kalam proof page: each value and the exact words it came from", pad, y);
  o.font = "20px system-ui, 'Noto Sans Telugu', 'Noto Sans Devanagari', sans-serif";
  y += line * 1.5;
  for (const f of rows) {
    const t = new Date(f.answer!._creationTime).toLocaleString("en-IN");
    o.fillText(`${f.key}: ${f.answer!.value}   said: "${f.answer!.quote ?? ""}"   (${f.kind === "derived" ? "computed by code" : f.answer!.source}, ${t})`, pad, y, out.width - pad * 2);
    y += line;
  }
  const a = document.createElement("a");
  a.href = out.toDataURL("image/png");
  a.download = "apni-kalam-filled-form.png";
  a.click();
}

type FieldRow = NonNullable<ReturnType<typeof useQuery<typeof api.sessions.get>>>["fields"][number];

/** Before signing, hear every filled value in your own language. Whoever holds the pen controls the form. */
function SafeToSign({ lang, voice, fields, image, complete }: { lang: Lang; voice: boolean; fields: FieldRow[]; image: string; complete: boolean }) {
  const speak = useAction(api.voice.speak);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const confirmed = fields.filter((f) => f.answer?.confirmed);
  const readAll = async () => {
    setBusy(true); setErr(null);
    try {
      // ponytail: one short TTS call per field, played in order; batch into fewer calls if latency hurts
      for (const f of confirmed) {
        const r = await speak({ text: `${f.ask.replace(/[?.।]+$/, "")}: ${f.answer!.value}`, lang });
        const audio = new Audio(`data:audio/wav;base64,${r.audio}`);
        await audio.play();
        await new Promise((res) => (audio.onended = res));
      }
    } catch (e) {
      setErr(e instanceof ConvexError ? String(e.data) : "Could not read the form aloud.");
    } finally { setBusy(false); }
  };
  return (
    <div className={`space-y-2 rounded border p-3 ${complete ? "border-green-700 bg-green-50" : "border-stone-300 bg-white"}`}>
      <p className="font-semibold">{complete ? "Form complete. Before you sign:" : "Check before you sign"}</p>
      <p className="text-sm">Hear every value read back in your language. Sign only if all of it is what you said.</p>
      <div className="flex flex-wrap gap-2">
        {voice && <button className="rounded border px-3 py-2" disabled={busy} onClick={() => void readAll()}>{busy ? "Reading..." : `🔊 Read all ${confirmed.length} values`}</button>}
        <button className="rounded bg-blue-900 px-3 py-2 text-white" onClick={() => void downloadFilled(image, fields)}>⬇ Download filled form</button>
      </div>
      {err && <p className="text-sm text-red-700">{err}</p>}
    </div>
  );
}

function Turn({ id, formTitle, lang, voice, confirmPhrase, field, onNext }: { id: Id<"sessions">; formTitle: string; lang: Lang; voice: boolean; confirmPhrase: string; field: FieldRow; onNext: () => void }) {
  const answer = useAction(api.voice.answer);
  const speak = useAction(api.voice.speak);
  const typeAnswer = useMutation(api.sessions.typeAnswer);
  const explainField = useAction(api.voice.explain);
  const [explained, setExplained] = useState<{ key: string; text: string } | null>(null);
  const confirm = useMutation(api.sessions.confirm);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [engine, setEngine] = useState<"latest" | "flash" | null>(null);
  const rec = useRef<MediaRecorder | null>(null);

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label); setErr(null);
    try { await fn(); } catch (e) { if (e instanceof ConvexError) setErr(String(e.data));
      else { setErr("Something went wrong. Try again or type the answer."); Sentry.captureException(e, { tags: { step: label } }); } } finally { setBusy(null); }
  };
  const play = (text: string) =>
    run("Speaking", async () => {
      const r = await speak({ text, lang });
      setEngine(r.engine);
      await new Audio(`data:audio/wav;base64,${r.audio}`).play();
    });

  const toggleRecord = async () => {
    if (rec.current) return rec.current.stop();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const r = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      rec.current = null;
      const blob = new Blob(chunks, { type: r.mimeType });
      void run("Listening", async () => answer({ sessionId: id, field: field.key, audio: await blob.arrayBuffer(), mime: r.mimeType }));
    };
    rec.current = r;
    r.start();
    setBusy("Recording");
    setTimeout(() => r.state === "recording" && r.stop(), 25000); // Saaras REST takes clips under 30 s
  };

  const a = field.answer;
  const readback = `${a?.value}. ${confirmPhrase}`;
  return (
    <div className="space-y-3 rounded border border-stone-300 bg-white p-4">
      <p className="text-xl" dir="auto">{field.ask}</p>
      <div className="flex flex-wrap gap-2">
        {voice && <button className="rounded border px-3 py-2" disabled={!!busy && busy !== "Recording"} onClick={() => void play(field.ask)}>🔊 Ask</button>}
        <button className="rounded bg-orange-700 px-4 py-2 text-white" disabled={!!busy && busy !== "Recording"} onClick={() => void toggleRecord()}>
          {busy === "Recording" ? "■ Stop" : "🎤 Answer"}
        </button>
      </div>
      <button className="text-sm underline" disabled={!!busy} onClick={() => void run("Explaining", async () => {
        const text = await explainField({ field: field.key, lang, formTitle });
        setExplained({ key: field.key, text });
        if (voice) await play(text);
      })}>❓ What does this mean?</button>
      {explained?.key === field.key && <p className="rounded bg-amber-50 p-2 text-sm" dir="auto">{explained.text}</p>}
      {busy && <p className="text-sm text-stone-600">{busy}...</p>}
      {engine && !busy && <p className="text-xs text-stone-500">Voice: {engine === "latest" ? "Sarvam's latest TTS model" : "Sarvam Bulbul v4 Flash"}</p>}
      {err && <p className="text-sm text-red-700">{err}</p>}
      {a?.flagged && <p className="rounded bg-red-50 p-2 text-sm text-red-800">⚑ Your family asked you to check this one again. Listen to the read-back before confirming.</p>}
      {field.rejected && <p className="text-sm text-red-700">Not written: {field.rejected.reason}. Please answer again.{field.rejected.transcript && ` Heard: "${field.rejected.transcript}"`}</p>}
      {a?.value && (
        <div className="space-y-2">
          <p>Heard <b>{a.value}</b> from "{a.quote}"</p>
          <div className="flex gap-2">
            {voice && <button className="rounded border px-3 py-2" onClick={() => void play(readback)}>🔁 Read back</button>}
            <button className="rounded bg-green-700 px-3 py-2 text-white" onClick={() => void confirm({ sessionId: id, field: field.key }).then(onNext)}>✓ Correct</button>
          </div>
        </div>
      )}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void typeAnswer({ sessionId: id, field: field.key, text: typed }); setTyped(""); }}>
        <input className="flex-1 rounded border px-2 py-1" placeholder="or type it" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button className="rounded border px-3">Type</button>
      </form>
    </div>
  );
}
