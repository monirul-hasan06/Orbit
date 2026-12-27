"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase";

export default function Reset() {
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  async function save() {
    const { error } = await browserClient().auth.updateUser({ password });
    setMsg(error ? error.message : "Password saved.");
  }
  return (
    <main className="wrap">
      <h1 className="text-2xl font-bold">Set a new password</h1>
      <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn" onClick={save}>Save password</button>
      <p role="status">{msg}</p>
    </main>
  );
}
