"use client";

import { XMarkIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

type Props = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

export function Modal({ open, title, onClose, children }: Props) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:items-center sm:px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[92vh] overflow-hidden rounded-t-3xl border border-white/80 bg-white p-4 shadow-[0_22px_55px_rgba(25,34,56,0.26)] sm:max-w-2xl sm:rounded-3xl sm:p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          <Button variant="ghost" className="px-2 py-2" onClick={onClose} aria-label="Закрыть">
            <XMarkIcon className="h-5 w-5" />
          </Button>
        </div>
        <div className="max-h-[calc(92vh-84px)] overflow-y-auto pr-1">{children}</div>
      </div>
    </div>
  );
}
