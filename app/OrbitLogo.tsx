import Image from "next/image";
import Link from "next/link";

type Props = {
  size?: "small" | "medium" | "large";
  href?: string | null;
  className?: string;
};

const sizes = {
  small: "h-8",
  medium: "h-10",
  large: "h-16",
} as const;

export default function OrbitLogo({ size = "medium", href = "/", className = "" }: Props) {
  const height = sizes[size];
  const content = <>
    <Image src="/orbit-logo.png" alt="" aria-hidden="true" width={1024} height={1024} priority className={`${height} w-auto object-contain`} />
  </>;
  const classes = `inline-flex shrink-0 items-center gap-2 ${className}`;
  return href
    ? <Link href={href} aria-label="Orbit home" className={classes}>{content}</Link>
    : <div className={classes}>{content}</div>;
}
