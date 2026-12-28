"use client";
import { useEffect, useRef, useState } from "react";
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
  const photosRef = useRef(photos);
  photosRef.current = photos;
  const [submissionRef, setSubmissionRef] = useState("");
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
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
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    try { const added = await Promise.all(Array.from(files).slice(0, 10).map(async (file, i) => { const b = await compress(file); return { file: new File([b], `orbit-day-${day}-${i + 1}.jpg`, { type: "image/jpeg" }), url: URL.createObjectURL(b) }; })); setPhotos((old) => [...old, ...added].slice(0, 10)); setMsg(""); }
    catch { setMsg(L("Could not read this image.")); }
  }
  async function send() {
    setBusy(true);
    const reference = submissionRef || Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
    setSubmissionRef(reference);
    const text = `Orbit daily check-in\nReference: ${reference}\nTester: ${testerName}\nApp: ${appName}\nDay: ${day}\nPhotos: ${photos.length}${note ? `\nNote: ${note}` : ""}`;
    if (!awaitingConfirmation) {
      try {
        if (navigator.share && navigator.canShare?.({ files: photos.map((p) => p.file) })) {
          await navigator.share({ title: "Orbit check-in", text: `${text}\nPlease send to the admin WhatsApp number: +${whatsapp}`, files: photos.map((p) => p.file) });
          setMsg(L("WhatsApp share completed. Saving your check-in."));
        } else {
          window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
          setAwaitingConfirmation(true);
          setMsg(L("WhatsApp opened. Attach the selected photos, send them, then return here and confirm."));
          setBusy(false);
          return;
        }
      } catch (error) {
        setMsg(error instanceof DOMException && error.name === "AbortError" ? L("WhatsApp sharing was cancelled. Your check-in was not recorded.") : L("Could not open WhatsApp. Try again."));
        setBusy(false);
        return;
      }
    }
    try {
      const payload = new FormData();
      payload.set("tester_id", testerId); payload.set("day", String(day)); payload.set("note", note); payload.set("answer", answer); payload.set("photo_count", String(photos.length)); payload.set("submission_ref", reference);
      const res = await fetch("/api/checkins", { method: "POST", body: payload });
      if (!res.ok) { setMsg(`${L("WhatsApp was opened, but Orbit could not save this check-in.")} ${L("Keep this reference for retry:")} ${reference}`); setBusy(false); return; }
      try { localStorage.removeItem(`note-${testerId}`); } catch {}
      setAwaitingConfirmation(false);
      setSubmissionRef("");
      router.refresh();
    } catch { setMsg(`${L("WhatsApp was opened, but Orbit could not save this check-in.")} ${L("Keep this reference for retry:")} ${reference}`); }
    setBusy(false);
  }

  function removePhoto(index: number) {
    const selected = photos[index];
    if (selected) URL.revokeObjectURL(selected.url);
    setPhotos((old) => old.filter((_, n) => n !== index));
  }

  return (
    <div className="space-y-2">
      <p className="font-semibold">{L("WhatsApp check-in for day")} {day} <span className="text-sm font-normal">({L("today ends in")} {left})</span></p>
      {["I used the app for 2 to 3 minutes", "I tried today’s task or a feature"].map((label, i) => (
        <label key={label} className="flex gap-2"><input type="checkbox" checked={checks[i]} onChange={(e) => setChecks(checks.map((c, j) => (j === i ? e.target.checked : c)))} />{L(label)}</label>
      ))}
      <input type="file" accept="image/*" multiple onChange={(e) => { void pick(e.target.files); e.currentTarget.value = ""; }} />
      <p className="text-sm">{L("Select up to 10 photos. Review them for private information before sharing.")}</p>
      <div className="flex flex-wrap gap-2">{photos.map((p, i) => <div key={p.url} className="relative"><img src={p.url} alt={`${L("Preview of your screenshot")} ${i + 1}`} className="h-28 rounded object-cover" /><button type="button" className="absolute right-1 top-1 rounded bg-black px-2 text-white" onClick={() => removePhoto(i)} aria-label={L("Remove photo")}>×</button></div>)}</div>
      <input className="input" placeholder={L("Short note (optional)")} value={note} onChange={(e) => { setNote(e.target.value); try { localStorage.setItem(`note-${testerId}`, e.target.value); } catch {} }} />
      {question && <label className="block">{question}<input className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>}
      <button className="btn" disabled={busy || !photos.length || !checks.every(Boolean) || !whatsapp} onClick={send}>{L(awaitingConfirmation ? "I sent the photos in WhatsApp" : "Send photos via WhatsApp")}</button>
      <p role="status">{msg}</p>
    </div>
  );
}
