"use client";

import { useEffect, useState } from "react";

export default function ThemeToggle({ lang }: { lang: string }) {
  const [dark, setDark] = useState(false);

  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);

  const toggle = () => {
    const nextDark = !dark;
    document.documentElement.classList.toggle("dark", nextDark);
    document.documentElement.classList.toggle("light", !nextDark);
    document.cookie = `theme=${nextDark ? "dark" : "light"};path=/;max-age=31536000;SameSite=Lax`;
    setDark(nextDark);
  };

  const label = dark ? (lang === "bn" ? "লাইট" : "Light") : (lang === "bn" ? "ডার্ক" : "Dark");
  return <button type="button" onClick={toggle} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} className="rounded-lg px-2 py-1 text-sm font-semibold underline underline-offset-4">{label}</button>;
}
