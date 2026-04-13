"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { useToast } from "@/components/ui/toast";
import { authLogin } from "@/lib/api";
import { getAuth, setAuth } from "@/lib/auth";

export default function AdminLoginPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    const auth = getAuth();
    if (auth?.user.role === "admin") {
      router.replace("/admin");
    }
  }, [router]);

  const submit = async () => {
    if (!phone || password.length < 6) {
      pushToast("Проверьте номер телефона и пароль");
      return;
    }

    try {
      const payload = await authLogin(phone, password);
      if (payload.user.role !== "admin") {
        pushToast("Доступ только для администратора");
        return;
      }
      setAuth(payload);
      router.push("/admin");
    } catch {
      pushToast("Не удалось войти");
    }
  };

  return (
    <main className="page-shell flex min-h-screen items-center justify-center py-8">
      <section className="panel w-full max-w-md p-6">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="mb-4 text-center text-2xl font-bold text-ink">Вход в админ панель</h1>
        <div className="space-y-3">
          <PhoneInput placeholder="Номер телефона" value={phone} onChange={setPhone} />
          <Input
            type="password"
            placeholder="Пароль"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button className="w-full" onClick={submit}>
            Войти
          </Button>
        </div>
      </section>
    </main>
  );
}
