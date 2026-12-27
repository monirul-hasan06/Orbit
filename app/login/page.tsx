"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase";
import { tr } from "@/lib/lang";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState("en");
  useEffect(() => { if (document.cookie.includes("lang=bn")) setLang("bn"); }, []);
  const L = tr(lang);

  async function run(mode: "in" | "up" | "reset" | "google") {
    setBusy(true); setMsg("");
    const auth = browserClient().auth;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") || location.origin;
    const callback = `${siteUrl}/auth/callback`;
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
          ? L("Google sign-in is not enabled for this Supabase project. Enable Google under Authentication > Sign In / Providers and add your OAuth client ID and secret.")
          : error.message,
      );
    }
    else if (mode === "in") location.href = "/auth/landing";
    else if (mode !== "google") setMsg(L("Check your email for the link."));
  }

  return (
    <main className="wrap max-w-md pt-16">
      <section className="panel space-y-3">
      <h1 className="text-2xl font-bold">{L("Log in")}</h1>
      <p className="text-sm text-slate-600 dark:text-slate-300">{L("Sign in to manage your tests or continue your tester application.")}</p>
      <label className="field-label">{L("Email")}<input className="input" type="email" placeholder={L("Email")} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field-label">{L("Password")}<input className="input" type="password" placeholder={L("Password")} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <div className="mt-5 flex flex-col gap-3">
        <button className="btn w-full" disabled={busy} onClick={() => run("in")}>{L("Log in")}</button>
        <button className="btn w-full" disabled={busy} onClick={() => run("up")}>{L("Create account")}</button>
        <button className="btn w-full" disabled={busy} onClick={() => run("google")}>{L("Continue with Google")}</button>
        <button className="mx-auto text-sm underline" disabled={busy} onClick={() => run("reset")}>{L("Forgot password")}</button>
      </div>
      <p role="status">{msg}</p>
      </section>
    </main>
  );
}
