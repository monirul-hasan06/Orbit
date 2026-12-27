"use client";
import { useState } from "react";
import { tr } from "@/lib/lang";
export default function CopyButton({ text, lang }: { text: string; lang: string }) {
  const [done, setDone] = useState(false);
  const L = tr(lang);
  return <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(text).then(() => setDone(true))}>{done ? L("Copied") : L("Copy approved Gmail list")}</button>;
}
