import Image from "next/image";
import Link from "next/link";

type Props = {
  size?: "small" | "medium" | "large";
  href?: string | null;
  className?: string;
};

const sizes = {
  small: { height: "h-8", text: "text-base" },
  medium: { height: "h-10", text: "text-lg" },
  large: { height: "h-16", text: "text-2xl" },
} as const;

export default function OrbitLogo({ size = "medium", href = "/", className = "" }: Props) {
  const style = sizes[size];
  const content = <>
    <span className={`${style.height} inline-flex items-center rounded-md bg-slate-50 p-0.5 dark:bg-white`}>
      <Image src="/orbit-logo.png" alt="" aria-hidden="true" width={1024} height={807} priority className="h-full w-auto object-contain" />
    </span>
    <span className={`${style.text} font-bold tracking-tight text-slate-950 dark:text-white`}>Orbit</span>
  </>;
  const classes = `inline-flex shrink-0 items-center gap-2 ${className}`;
  return href
    ? <Link href={href} aria-label="Orbit home" className={classes}>{content}</Link>
    : <div className={classes}>{content}</div>;
}
