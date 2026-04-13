"use client";

import { BellIcon, UserCircleIcon } from "@heroicons/react/24/outline";

import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";

type Props = {
  title: string;
  roleLabel: string;
  userName: string;
  onOpenNotifications: () => void;
  onOpenProfile?: () => void;
  onLogout: () => void;
  action?: React.ReactNode;
};

export function AppHeader({
  title,
  roleLabel,
  userName,
  onOpenNotifications,
  onOpenProfile,
  onLogout,
  action
}: Props) {
  return (
    <header className="panel mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 w-full items-center gap-4 sm:w-auto">
        <Logo />
        <h1 className="truncate text-lg font-extrabold text-ink sm:text-xl">{title}</h1>
      </div>

      <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
        <div className="chip">
          {roleLabel} • {userName}
        </div>
        <Button variant="ghost" className="h-10 w-10 px-0" onClick={onOpenNotifications} aria-label="Уведомления">
          <BellIcon className="h-5 w-5" />
        </Button>
        <Button variant="ghost" className="h-10 w-10 px-0" onClick={onOpenProfile ?? (() => undefined)} aria-label="Профиль">
          <UserCircleIcon className="h-5 w-5" />
        </Button>
        {action}
        <Button variant="ghost" onClick={onLogout} className="font-bold">
          Выйти
        </Button>
      </div>
    </header>
  );
}
