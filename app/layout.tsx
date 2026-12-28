import "./globals.css";
import { cookies } from "next/headers";
import type { Metadata, Viewport } from "next";
import LangToggle from "./LangToggle";
import PWAInstall from "./PWAInstall";
import OrbitLogo from "./OrbitLogo";
import ThemeToggle from "./ThemeToggle";

export const metadata: Metadata = {
  title: "Orbit",
  description: "Manage closed tests, daily check-ins, and tester payouts.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Orbit" },
};
export const viewport: Viewport = { themeColor: "#0f766e", colorScheme: "light dark" };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const lang = cookieStore.get("lang")?.value ?? "en";
  const savedTheme = cookieStore.get("theme")?.value;
  const theme = savedTheme === "dark" || savedTheme === "light" ? savedTheme : "";
  const systemThemeScript = "(()=>{const dark=window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',dark)})()";
  return <html lang={lang === "bn" ? "bn" : "en"} className={theme || undefined} suppressHydrationWarning><head>{!theme && <script dangerouslySetInnerHTML={{ __html: systemThemeScript }} />}</head><body>
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90 print:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <OrbitLogo size="small" lang={lang} />
        <div className="flex shrink-0 items-center gap-1"><PWAInstall lang={lang} /><ThemeToggle lang={lang} /><LangToggle lang={lang} /></div>
      </div>
    </header>
    {children}
  </body></html>;
}
