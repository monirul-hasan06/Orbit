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
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no()), "image/jpeg", 0.78));
}

export default function Upload({ testerId, day, lang, question, testerName, appName, whatsapp }: { testerId: string; day: number; lang: string; question: string; testerName: string; appName: string; whatsapp: string }) {
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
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
  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), [photos]);

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    try { const added = await Promise.all(Array.from(files).slice(0, 10).map(async (file, i) => { const b = await compress(file); return { file: new File([b], `orbit-day-${day}-${i + 1}.jpg`, { type: "image/jpeg" }), url: URL.createObjectURL(b) }; })); setPhotos((old) => [...old, ...added].slice(0, 10)); setMsg(""); }
    catch { setMsg(L("Could not read this image.")); }
  }
  async function send() {
    setBusy(true);
    try {
      const text = `Orbit daily check-in\nTester: ${testerName}\nApp: ${appName}\nDay: ${day}\nPhotos: ${photos.length}${note ? `\nNote: ${note}` : ""}`;
      if (navigator.share && navigator.canShare?.({ files: photos.map((p) => p.file) })) {
        await navigator.share({ title: "Orbit check-in", text: `${text}\nPlease send to the admin WhatsApp number: +${whatsapp}`, files: photos.map((p) => p.file) });
        setMsg(L("WhatsApp share opened. Send the photos to the admin number shown above."));
      } else {
        window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
        setMsg(L("WhatsApp opened. Attach the selected photos in the chat and send."));
      }
      const payload = new FormData();
      payload.set("tester_id", testerId); payload.set("day", String(day)); payload.set("note", note); payload.set("answer", answer); payload.set("photo_count", String(photos.length));
      const res = await fetch("/api/checkins", { method: "POST", body: payload });
      if (!res.ok) { setMsg(L((await res.json()).error)); setBusy(false); return; }
      try { localStorage.removeItem(`note-${testerId}`); } catch {}
      router.refresh();
    } catch (error) { setMsg(error instanceof DOMException && error.name === "AbortError" ? L("WhatsApp sharing was cancelled. Your check-in was not recorded.") : L("Could not open WhatsApp. Try again.")); }
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <p className="font-semibold">{L("Screenshot for day")} {day} <span className="text-sm font-normal">({L("today ends in")} {left})</span></p>
      {["I used the app for 2 to 3 minutes", "I tried today’s task or a feature"].map((label, i) => (
        <label key={label} className="flex gap-2"><input type="checkbox" checked={checks[i]} onChange={(e) => setChecks(checks.map((c, j) => (j === i ? e.target.checked : c)))} />{L(label)}</label>
      ))}
      <input type="file" accept="image/*" multiple onChange={(e) => { void pick(e.target.files); e.currentTarget.value = ""; }} />
      <p className="text-sm">{L("Select up to 10 photos. Review them for private information before sharing.")}</p>
      <div className="flex flex-wrap gap-2">{photos.map((p, i) => <div key={p.url} className="relative"><img src={p.url} alt={`${L("Preview of your screenshot")} ${i + 1}`} className="h-28 rounded object-cover" /><button type="button" className="absolute right-1 top-1 rounded bg-black px-2 text-white" onClick={() => setPhotos((old) => old.filter((_, n) => n !== i))} aria-label={L("Remove photo")}>×</button></div>)}</div>
      <input className="input" placeholder={L("Short note (optional)")} value={note} onChange={(e) => { setNote(e.target.value); try { localStorage.setItem(`note-${testerId}`, e.target.value); } catch {} }} />
      {question && <label className="block">{question}<input className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>}
      <button className="btn" disabled={busy || !photos.length || !checks.every(Boolean) || !whatsapp} onClick={send}>{L("Send photos via WhatsApp")}</button>
      <p role="status">{msg}</p>
    </div>
  );
}
