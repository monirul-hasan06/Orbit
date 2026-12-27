import "./globals.css";
import { cookies } from "next/headers";
import LangToggle from "./LangToggle";
export const metadata = { title: "Orbit" };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const lang = (await cookies()).get("lang")?.value ?? "en";
  return <html lang={lang === "bn" ? "bn" : "en"}><body><div className="fixed right-3 top-3 z-50 rounded bg-white/90 p-1 shadow"><LangToggle lang={lang} /></div>{children}</body></html>;
}
