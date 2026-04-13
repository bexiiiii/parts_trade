import clsx from "clsx";
import type { SelectHTMLAttributes } from "react";

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  hasError?: boolean;
};

export function Select({ className, hasError, children, ...props }: Props) {
  return (
    <select
      className={clsx(
        "h-11 w-full rounded-xl border bg-white/95 px-3 text-sm text-slate-800 outline-none transition focus:ring-2 focus:ring-blue-100",
        hasError ? "border-red-500 focus:border-red-500" : "border-slate-200 focus:border-accent",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}
