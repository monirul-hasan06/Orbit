import "./globals.css";
export const metadata = { title: "Tester Portal" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
