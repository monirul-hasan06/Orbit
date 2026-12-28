"use client";
import { useEffect, useState } from "react";
import { tr } from "@/lib/lang";

export default function Onboarding({ role }: { role: "tester" | "admin" }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("en");
  useEffect(() => {
    if (document.cookie.includes("lang=bn")) setLang("bn");
    try { setOpen(localStorage.getItem(`orbit-tour-${role}`) !== "done"); } catch { setOpen(true); }
  }, [role]);
  const L = tr(lang);
  if (!open) return <button className="underline text-sm" onClick={() => setOpen(true)}>{L("Show getting started")}</button>;
  const done = () => { try { localStorage.setItem(`orbit-tour-${role}`, "done"); } catch {} setOpen(false); };
  return <aside aria-label="Getting started" className="rounded-xl border border-teal-600 bg-teal-50 p-4 text-slate-950">
    <h2 className="font-bold">{L(role === "admin" ? "Admin quick start" : "Tester quick start")}</h2>
    {role === "admin" ? <ol className="list-decimal pl-5"><li>{L("Add or open an app.")}</li><li>{L("Review applications and WhatsApp check-ins.")}</li><li>{L("Verify days, mark completion, then record payouts.")}</li></ol> : <ol className="list-decimal pl-5"><li>{L("Apply to a test and wait for approval.")}</li><li>{L("Opt in through Google Play.")}</li><li>{L("Select your daily photos, send them to the admin through WhatsApp, then check your balance and status.")}</li></ol>}
    <button className="mt-2 underline" onClick={done}>{L("Got it")}</button>
  </aside>;
}
