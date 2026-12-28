"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

type Props = {
  size?: "small" | "medium" | "large";
  href?: string | null;
  className?: string;
  lang?: string;
};

const sizes = {
  small: "h-8",
  medium: "h-10",
  large: "h-16",
} as const;

export default function OrbitLogo({ size = "medium", href = "/", className = "", lang = "en" }: Props) {
  const clicks = useRef<number[]>([]);
  const [showAdmin, setShowAdmin] = useState(false);
  const height = sizes[size];
  const content = <>
    <Image src="/orbit-logo.png" alt="" aria-hidden="true" width={1024} height={1024} priority className={`${height} w-auto object-contain`} />
  </>;
  const classes = `inline-flex shrink-0 items-center gap-2 ${className}`;
  const logo = href
    ? <Link href={href} aria-label="Orbit home" className={classes} onClick={() => {
        const now = Date.now();
        clicks.current = [...clicks.current.filter((time) => now - time <= 5000), now];
        if (clicks.current.length >= 10) {
          setShowAdmin(true);
          clicks.current = [];
        }
      }}>{content}</Link>
    : <div className={classes}>{content}</div>;
  return <span className="inline-flex items-center gap-3">{logo}{showAdmin && <Link href="/admin" className="text-sm font-semibold text-teal-800 underline underline-offset-4 dark:text-teal-300">{lang === "bn" ? "অ্যাডমিন লগইন" : "Admin login"}</Link>}</span>;
}
