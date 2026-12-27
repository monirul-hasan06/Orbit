"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(mode: "in" | "up" | "reset" | "google") {
    setBusy(true); setMsg("");
    const auth = browserClient().auth;
    const callback = `${location.origin}/auth/callback`;
    const { error } =
      mode === "in" ? await auth.signInWithPassword({ email, password })
      : mode === "up" ? await auth.signUp({ email, password, options: { emailRedirectTo: callback } })
      : mode === "reset" ? await auth.resetPasswordForEmail(email, { redirectTo: `${callback}?next=/reset` })
      : await auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback } });
    setBusy(false);
    if (error) {
      const googleProviderDisabled =
        mode === "google" && error.message.toLowerCase().includes("provider is not enabled");
      setMsg(
        googleProviderDisabled
          ? "Google sign-in is not enabled for this Supabase project. Enable Google under Authentication > Sign In / Providers and add your OAuth client ID and secret."
          : error.message,
      );
    }
    else if (mode === "in") location.href = "/dashboard";
    else if (mode !== "google") setMsg("Check your email for the link.");
  }

  return (
    <main className="wrap">
      <h1 className="text-2xl font-bold">Log in</h1>
      <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="input" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn" disabled={busy} onClick={() => run("in")}>Log in</button>
      <button className="btn" disabled={busy} onClick={() => run("up")}>Create account</button>
      <button className="btn" disabled={busy} onClick={() => run("google")}>Continue with Google</button>
      <button className="underline text-sm" disabled={busy} onClick={() => run("reset")}>Forgot password</button>
      <p role="status">{msg}</p>
    </main>
  );
}
