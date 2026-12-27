"use client";
import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";

async function compress(file: File) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * scale; c.height = img.height * scale;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no()), "image/webp", 0.7));
}

export default function Upload({ testerId, day }: { testerId: string; day: number }) {

  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [checks, setChecks] = useState([false, false]);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState("");
  const router = useRouter();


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
    catch { setMsg("Could not read this image."); }
  }

  async function send() {
    setBusy(true);
    const f = new FormData();
    f.set("file", new File([blob!], "proof.webp", { type: blob!.type }));
    f.set("tester_id", testerId); f.set("day", String(day)); f.set("note", note);
    try {
      const res = await fetch("/api/checkins", { method: "POST", body: f });
      if (res.ok) { setMsg("Submitted."); router.refresh(); }

      else setMsg((await res.json()).error);
    } catch { setMsg("No connection. Try again."); }
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <p className="font-semibold">Screenshot for day {day} <span className="text-sm font-normal">(today ends in {left})</span></p>
      {["I used the app for 2 to 3 minutes", "I tried today’s task or a feature"].map((label, i) => (
        <label key={label} className="flex gap-2"><input type="checkbox" checked={checks[i]} onChange={(e) => setChecks(checks.map((c, j) => (j === i ? e.target.checked : c)))} />{label}</label>
      ))}
      <input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />
      {url && <img src={url} alt="Preview of your screenshot" className="max-h-64 rounded-lg" />}
      <input className="input" placeholder="Short note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn" disabled={busy || !blob || !checks.every(Boolean)} onClick={send}>Submit screenshot</button>

      <p role="status">{msg}</p>
    </div>
  );
}
