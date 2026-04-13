"use client";

import { ArrowLongRightIcon, ChatBubbleLeftRightIcon, ClipboardDocumentListIcon, StarIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AuthModal } from "@/components/layout/auth-modal";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { BUYER_CITIES } from "@/lib/constants";
import { getAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [region, setRegion] = useState("Весь Казахстан");

  useEffect(() => {
    const auth = getAuth();
    if (!auth) return;
    if (auth.user.role === "buyer") router.replace("/buyer");
    if (auth.user.role === "seller") router.replace("/seller");
    if (auth.user.role === "admin") router.replace("/admin");
  }, [router]);

  const onAuthed = (role: Role) => {
    setAuthOpen(false);
    if (role === "buyer") router.push("/buyer");
    else if (role === "seller") router.push("/seller");
    else router.push("/admin");
  };

  return (
    <main className="min-h-screen w-full">
      <div className="min-h-screen w-full overflow-hidden border-y border-white/60 bg-[#eef4f5]">
        <header className="bg-white py-4">
          <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
            <Logo />
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setAuthMode("register");
                  setAuthOpen(true);
                }}
              >
                Регистрация
              </Button>
              <Button
                onClick={() => {
                  setAuthMode("login");
                  setAuthOpen(true);
                }}
              >
                Вход
              </Button>
            </div>
          </div>
        </header>

        <section className="relative min-h-[calc(100vh-84px)] overflow-hidden py-6 sm:py-8">
          <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-[#ffd9bf]/55 blur-3xl" />
          <div className="pointer-events-none absolute -right-16 top-0 h-72 w-72 rounded-full bg-[#cce9ee]/70 blur-3xl" />

          <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="mb-6 grid gap-2 rounded-[30px] border border-white/80 bg-white p-2 shadow-soft md:grid-cols-[2fr_1fr_auto]">
              <Input placeholder="Что вы ищете?" />
              <Select value={region} onChange={(event) => setRegion(event.target.value)}>
                {BUYER_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </Select>
              <Button className="h-11 px-8 sm:min-w-40">Поиск</Button>
            </div>

            <div className="relative mx-auto max-w-4xl text-center">
              <h1 className="text-3xl font-extrabold leading-tight text-[#1c3550] sm:text-5xl">
                Один запрос, все цены на то, что нужно
              </h1>
              <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
                Создайте заявку один раз и получите предложения от проверенных продавцов.
              </p>
            </div>

            <div className="relative mx-auto mt-8 flex max-w-5xl flex-col gap-3 rounded-3xl border border-white/80 bg-white/95 p-4 sm:flex-row sm:items-center sm:justify-center">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-[#d9eef2] p-3 text-accent">
                  <ClipboardDocumentListIcon className="h-8 w-8" />
                </div>
                <span className="text-lg font-bold text-ink">Создай заявку</span>
              </div>
              <ArrowLongRightIcon className="hidden h-6 w-6 text-slate-300 sm:block" />
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-[#d9eef2] p-3 text-accent">
                  <ChatBubbleLeftRightIcon className="h-8 w-8" />
                </div>
                <span className="text-lg font-bold text-ink">Получи предложения</span>
              </div>
              <ArrowLongRightIcon className="hidden h-6 w-6 text-slate-300 sm:block" />
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-[#d9eef2] p-3 text-accent">
                  <StarIcon className="h-8 w-8" />
                </div>
                <span className="text-lg font-bold text-ink">Выбери лучшее</span>
              </div>
            </div>

            <div className="mt-6 text-center">
              <Button
                className="h-12 px-10 text-base font-extrabold"
                onClick={() => {
                  setAuthMode("register");
                  setAuthOpen(true);
                }}
              >
                Создать заявку
              </Button>
            </div>

            <div className="relative mt-8 grid gap-4 md:grid-cols-3">
              <article className="tile p-5 shadow-soft">
                <h3 className="mb-2 text-xl font-bold text-[#1c3550]">Любые товары и услуги</h3>
                <p className="text-sm text-slate-600">Найдите все, что нужно, без длинного ручного поиска.</p>
              </article>
              <article className="tile p-5 shadow-soft">
                <h3 className="mb-2 text-xl font-bold text-[#1c3550]">Сравнивай цены</h3>
                <p className="text-sm text-slate-600">Получайте несколько откликов и выбирайте выгодное предложение.</p>
              </article>
              <article className="tile p-5 shadow-soft">
                <h3 className="mb-2 text-xl font-bold text-[#1c3550]">Экономь время</h3>
                <p className="text-sm text-slate-600">Один запрос запускает отклики сразу от множества продавцов.</p>
              </article>
            </div>
          </div>
        </section>
      </div>

      <AuthModal mode={authMode} open={authOpen} onClose={() => setAuthOpen(false)} onAuthed={onAuthed} />
    </main>
  );
}
