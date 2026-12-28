"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { review } from "../actions";
import { tr } from "@/lib/lang";

type Item = { id: string; url: string; title: string; reference: string; note: string; duplicate: boolean };

export default function Lightbox({ items }: { items: Item[] }) {
  const [list] = useState(items);
  const [i, setI] = useState(0);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState("en");
  useEffect(() => { if (document.cookie.includes("lang=bn")) setLang("bn"); }, []);
  const L = tr(lang);
  const item = list[i];
  const next = useCallback(() => { setI((n) => n + 1); setReason(""); setError(""); }, []);
  const decide = useCallback(async (status: "verified" | "rejected") => {
    if (!item || busy) return;
    setBusy(true);
    try { const e = await review(item.id, status, reason); if (e) setError(e); else next(); }
    catch { setError("Could not save. Try again."); }
    setBusy(false);
  }, [item, busy, reason, next]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
      if (e.key.toLowerCase() === "a") decide("verified");
      if (e.key.toLowerCase() === "r") decide("rejected");
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [decide, next]);

  return (
    <main className="wrap">
      <Link href="/admin" className="underline">{L("Back to admin")}</Link>
      {!item ? <p>{L("No more pending check-ins in this batch. Reload to check for more.")}</p> : <>
        <h1 className="font-bold">{item.title} ({i + 1}/{list.length})</h1>
        {item.reference && <p className="font-mono text-sm">{L("WhatsApp reference")}: {item.reference}</p>}
        {item.duplicate && <p className="font-semibold text-red-600">{L("This exact image was submitted before.")}</p>}
        {item.url ? <img src={item.url} alt={item.title} className="mx-auto max-h-[60vh]" /> : <p className="rounded border p-4">{L("Review the photos in the admin WhatsApp chat, then choose a decision here.")}</p>}
        <p>{item.note}</p>
        <input className="input" placeholder={L("Reason if rejecting")} value={reason} onChange={(e) => setReason(e.target.value)} />
        <button className="btn" disabled={busy} onClick={() => decide("verified")}>{L("Approve (A)")}</button>
        <button className="btn" disabled={busy} onClick={() => decide("rejected")}>{L("Reject (R)")}</button>
        <button className="underline" onClick={next}>{L("Skip (right arrow)")}</button>
        <p role="status">{error}</p>
      </>}
    </main>
  );
}
