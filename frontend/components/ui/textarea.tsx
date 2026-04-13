import clsx from "clsx";
import type { TextareaHTMLAttributes } from "react";

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  hasError?: boolean;
};

export function Textarea({ className, hasError, ...props }: Props) {
  return (
    <textarea
      className={clsx(
        "min-h-28 w-full rounded-xl border bg-white/95 px-3 py-2 text-sm text-slate-800 outline-none transition focus:ring-2 focus:ring-blue-100",
        hasError ? "border-red-500 focus:border-red-500" : "border-slate-200 focus:border-accent",
        className
      )}
      {...props}
    />
  );
}
