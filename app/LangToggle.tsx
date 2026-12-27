"use client";
export default function LangToggle({ lang }: { lang: string }) {
  return <button className="underline text-sm" onClick={() => { document.cookie = `lang=${lang === "bn" ? "en" : "bn"};path=/;max-age=31536000`; location.reload(); }}>{lang === "bn" ? "English" : "বাংলা"}</button>;
}
