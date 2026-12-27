"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useFormStatus } from "react-dom";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  children: ReactNode;
  pendingText?: string;
};

export default function LoadingButton({ children, pendingText = "Working…", className = "btn", disabled, type = "submit", ...props }: Props) {
  const { pending } = useFormStatus();
  return (
    <button {...props} type={type} disabled={disabled || pending} aria-busy={pending} className={className}>
      <span className="inline-flex items-center justify-center gap-2">
        {pending && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}
        {pending ? pendingText : children}
      </span>
    </button>
  );
}
