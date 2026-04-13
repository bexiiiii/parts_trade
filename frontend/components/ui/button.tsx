import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "success";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
};

export function Button({ className, variant = "primary", ...props }: Props) {
  return (
    <button
      className={clsx(
        "rounded-xl px-4 py-2 text-sm font-semibold tracking-wide transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" &&
          "bg-gradient-to-b from-[#fb923c] to-[#f97316] text-white shadow-[0_10px_18px_rgba(249,115,22,0.28)] hover:brightness-95",
        variant === "secondary" &&
          "bg-gradient-to-b from-[#22a6b8] to-[#0b7285] text-white shadow-[0_8px_16px_rgba(11,114,133,0.25)] hover:brightness-95",
        variant === "success" &&
          "bg-gradient-to-b from-[#52c66f] to-[#2f9e44] text-white shadow-[0_8px_16px_rgba(47,158,68,0.25)] hover:brightness-95",
        variant === "ghost" && "border border-slate-200 bg-white text-ink hover:bg-slate-50",
        className
      )}
      {...props}
    />
  );
}
