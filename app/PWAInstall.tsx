"use client";

import { useEffect, useState } from "react";
import { tr } from "@/lib/lang";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function PWAInstall({ lang }: { lang: string }) {
  const L = tr(lang);
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [isAppleMobile, setIsAppleMobile] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then((registration) => registration.update()).catch(() => {});
    }
    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIsAppleMobile(/iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

    const beforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const appInstalled = () => { setInstalled(true); setPromptEvent(null); setHelpOpen(false); };
    window.addEventListener("beforeinstallprompt", beforeInstall);
    window.addEventListener("appinstalled", appInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", beforeInstall);
      window.removeEventListener("appinstalled", appInstalled);
    };
  }, []);

  if (installed) return null;

  async function install() {
    if (!promptEvent) { setHelpOpen((open) => !open); return; }
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  }

  return (
    <div className="relative">
      <button type="button" onClick={install} aria-expanded={helpOpen} aria-controls="orbit-install-help" className="rounded-lg px-2 py-1 text-sm font-semibold text-teal-900 underline decoration-teal-700/50 underline-offset-4 dark:text-teal-100">
        {L("Install Orbit")}
      </button>
      {helpOpen && <aside id="orbit-install-help" role="dialog" aria-label={L("Install Orbit")} className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
        <p>{isAppleMobile ? L("On iPhone or iPad, tap Share, then Add to Home Screen.") : L("Open your browser menu and choose Install app or Add to Home Screen.")}</p>
        <button type="button" onClick={() => setHelpOpen(false)} className="mt-2 font-semibold text-teal-800 underline dark:text-teal-300">{L("Close")}</button>
      </aside>}
    </div>
  );
}
