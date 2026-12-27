import "./globals.css";
import { cookies } from "next/headers";
import type { Metadata, Viewport } from "next";
import LangToggle from "./LangToggle";
import PWAInstall from "./PWAInstall";

export const metadata: Metadata = {
  title: "Orbit",
  description: "Manage closed tests, daily check-ins, and tester payouts.",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Orbit" },
};
export const viewport: Viewport = { themeColor: "#0f766e" };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const lang = (await cookies()).get("lang")?.value ?? "en";
  return <html lang={lang === "bn" ? "bn" : "en"}><body><div className="fixed right-3 top-3 z-50 flex items-center gap-1 rounded-lg bg-white/95 p-1 shadow dark:bg-slate-900/95"><PWAInstall lang={lang} /><LangToggle lang={lang} /></div>{children}</body></html>;
}
