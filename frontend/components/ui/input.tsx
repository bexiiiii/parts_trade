import clsx from "clsx";
import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  hasError?: boolean;
};

export function Input({ className, hasError, ...props }: Props) {
  return (
    <input
      className={clsx(
        "h-11 w-full rounded-xl border bg-white/95 px-3 text-sm text-slate-800 outline-none transition focus:ring-2 focus:ring-blue-100",
        hasError ? "border-red-500 focus:border-red-500" : "border-slate-200 focus:border-accent",
        className
      )}
      {...props}
    />
  );
}
