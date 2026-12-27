"use client";
import { useEffect, useState } from "react";
import { tr } from "@/lib/lang";
import { useRouter } from "next/navigation";

async function compress(file: File) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * scale; c.height = img.height * scale;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no()), "image/webp", 0.7));
}

export default function Upload({ testerId, day, lang, question }: { testerId: string; day: number; lang: string; question: string }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [checks, setChecks] = useState([false, false]);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState("");
  const router = useRouter();
  const L = tr(lang);
  const [answer, setAnswer] = useState("");
  useEffect(() => { try { setNote(localStorage.getItem(`note-${testerId}`) ?? ""); } catch {} }, [testerId]);

  useEffect(() => {
    const tick = () => {
      const s = 86400 - (Math.floor(Date.now() / 1000 + 6 * 3600) % 86400);
      setLeft(`${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`);
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  async function pick(file?: File) {
    if (!file) return;
    try { const b = await compress(file); setBlob(b); setUrl(URL.createObjectURL(b)); setMsg(""); }
    catch { setMsg(L("Could not read this image.")); }
  }
  async function cover(e: React.MouseEvent<HTMLImageElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const img = await createImageBitmap(blob!);
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    const x = ((e.clientX - box.left) / box.width) * c.width, y = ((e.clientY - box.top) / box.height) * c.height;
    g.fillRect(x - c.width * 0.2, y - c.height * 0.025, c.width * 0.4, c.height * 0.05);
    c.toBlob((b) => { if (b) { setBlob(b); setUrl(URL.createObjectURL(b)); } }, "image/webp", 0.8);
  }
  async function send() {
    setBusy(true);
    const f = new FormData();
    f.set("file", new File([blob!], "proof.webp", { type: blob!.type }));
    f.set("tester_id", testerId); f.set("day", String(day)); f.set("note", note); f.set("answer", answer);
    try {
      const res = await fetch("/api/checkins", { method: "POST", body: f });
      if (res.ok) { try { localStorage.removeItem(`note-${testerId}`); } catch {} setMsg(L("Submitted.")); router.refresh(); }
      else setMsg(L((await res.json()).error));
    } catch { setMsg(L("No connection. Try again.")); }
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <p className="font-semibold">{L("Screenshot for day")} {day} <span className="text-sm font-normal">({L("today ends in")} {left})</span></p>
      {["I used the app for 2 to 3 minutes", "I tried today’s task or a feature"].map((label, i) => (
        <label key={label} className="flex gap-2"><input type="checkbox" checked={checks[i]} onChange={(e) => setChecks(checks.map((c, j) => (j === i ? e.target.checked : c)))} />{L(label)}</label>
      ))}
      <input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />
      {url && <><img src={url} onClick={cover} alt={L("Preview of your screenshot")} className="max-h-96 rounded-lg" /><p className="text-sm">{L("Tap anything private to cover it. Choose the image again to undo.")}</p></>}
      <input className="input" placeholder={L("Short note (optional)")} value={note} onChange={(e) => { setNote(e.target.value); try { localStorage.setItem(`note-${testerId}`, e.target.value); } catch {} }} />
      {question && <label className="block">{question}<input className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>}
      <button className="btn" disabled={busy || !blob || !checks.every(Boolean)} onClick={send}>{L("Submit screenshot")}</button>
      <p role="status">{msg}</p>
    </div>
  );
}
