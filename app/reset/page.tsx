"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase";
import { tr } from "@/lib/lang";

export default function Reset() {
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [lang, setLang] = useState("en");
  useEffect(() => { if (document.cookie.includes("lang=bn")) setLang("bn"); }, []);
  const L = tr(lang);
  async function save() {
    const { error } = await browserClient().auth.updateUser({ password });
    setMsg(error ? error.message : L("Password saved."));
  }
  return (
    <main className="wrap">
      <h1 className="text-2xl font-bold">{L("Set a new password")}</h1>
      <label className="field-label">{L("New password")}<input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <button className="btn" onClick={save}>{L("Save password")}</button>
      <p role="status">{msg}</p>
    </main>
  );
}
