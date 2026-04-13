"use client";

import { useMemo, useState } from "react";

import { authLogin, authRegister } from "@/lib/api";
import { setAuth } from "@/lib/auth";
import { CATEGORIES, KZ_CITIES } from "@/lib/constants";
import type { Role } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PhoneInput } from "@/components/ui/phone-input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

const PHONE_REGEX = /^\+?\d{8,15}$/;

type Props = {
  open: boolean;
  mode: "login" | "register";
  onClose: () => void;
  onAuthed: (role: Role) => void;
};

type RegisterState = {
  role: Role;
  name: string;
  phone: string;
  whatsapp_phone: string;
  password: string;
  city: string;
  categories: string[];
};

export function AuthModal({ open, mode, onClose, onAuthed }: Props) {
  const { pushToast } = useToast();
  const [role, setRole] = useState<Role>("buyer");

  const [loginPhone, setLoginPhone] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [form, setForm] = useState<RegisterState>({
    role: "buyer",
    name: "",
    phone: "",
    whatsapp_phone: "",
    password: "",
    city: "",
    categories: []
  });

  const errors = useMemo(() => {
    const current: Record<string, boolean> = {};
    if (mode === "login") {
      current.loginPhone = !PHONE_REGEX.test(loginPhone);
      current.loginPassword = loginPassword.length < 6;
      return current;
    }

    current.name = form.name.trim().length < 2;
    current.phone = !PHONE_REGEX.test(form.phone);
    current.whatsapp_phone = !PHONE_REGEX.test(form.whatsapp_phone);
    current.password = form.password.length < 6;

    if (role === "seller") {
      current.city = form.city.trim().length < 2;
      current.categories = form.categories.length === 0;
    }

    return current;
  }, [form, loginPassword, loginPhone, mode, role]);

  const submitLogin = async () => {
    if (errors.loginPhone || errors.loginPassword) {
      pushToast("Проверь номер телефона и пароль");
      return;
    }

    try {
      const payload = await authLogin(loginPhone, loginPassword);
      setAuth(payload);
      onAuthed(payload.user.role);
    } catch {
      pushToast("Не удалось войти. Проверьте данные");
    }
  };

  const submitRegister = async () => {
    const hasError = Object.values(errors).some(Boolean);
    if (hasError) {
      pushToast("Заполните обязательные поля", "error");
      return;
    }

    try {
      const payload = await authRegister({
        role,
        name: form.name,
        phone: form.phone,
        whatsapp_phone: form.whatsapp_phone,
        password: form.password,
        city: role === "seller" ? form.city : null,
        categories: role === "seller" ? form.categories : []
      });
      setAuth(payload);
      onAuthed(payload.user.role);
    } catch {
      pushToast("Не удалось зарегистрироваться", "error");
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={mode === "login" ? "Вход" : "Регистрация"}>
      {mode === "login" ? (
        <div className="space-y-3">
          <PhoneInput
            placeholder="Номер телефона"
            value={loginPhone}
            onChange={setLoginPhone}
            hasError={errors.loginPhone}
          />
          <Input
            type="password"
            placeholder="Пароль"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            hasError={errors.loginPassword}
          />
          <Button className="h-11 w-full" onClick={submitLogin}>
            Войти
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
            <Button
              variant={role === "buyer" ? "secondary" : "ghost"}
              className="h-10"
              onClick={() => {
                setRole("buyer");
                setForm((prev) => ({ ...prev, role: "buyer", city: "", categories: [] }));
              }}
            >
              Покупатель
            </Button>
            <Button
              variant={role === "seller" ? "secondary" : "ghost"}
              className="h-10"
              onClick={() => {
                setRole("seller");
                setForm((prev) => ({ ...prev, role: "seller" }));
              }}
            >
              Продавец
            </Button>
          </div>

          <Input
            placeholder={role === "seller" ? "Имя магазина" : "Имя"}
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            hasError={errors.name}
          />
          <PhoneInput
            placeholder="Номер телефона"
            value={form.phone}
            onChange={(value) => setForm((prev) => ({ ...prev, phone: value }))}
            hasError={errors.phone}
          />
          <PhoneInput
            placeholder="Номер WhatsApp"
            value={form.whatsapp_phone}
            onChange={(value) => setForm((prev) => ({ ...prev, whatsapp_phone: value }))}
            hasError={errors.whatsapp_phone}
          />
          <Input
            type="password"
            placeholder="Пароль"
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
            hasError={errors.password}
          />

          {role === "seller" ? (
            <>
              <Select
                value={form.city}
                onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                hasError={errors.city}
              >
                <option value="">Выберите город</option>
                {KZ_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </Select>

              <div className={`rounded-xl border p-3 ${errors.categories ? "border-red-500" : "border-slate-200"}`}>
                <p className="mb-2 text-sm font-semibold text-slate-700">Категории автозапчастей</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CATEGORIES.map((item) => {
                    const checked = form.categories.includes(item);
                    return (
                      <label key={item} className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setForm((prev) => ({
                              ...prev,
                              categories: checked
                                ? prev.categories.filter((c) => c !== item)
                                : [...prev.categories, item]
                            }));
                          }}
                        />
                        {item}
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          ) : null}

          <Button className="h-11 w-full" onClick={submitRegister}>
            Зарегистрироваться
          </Button>
        </div>
      )}
    </Modal>
  );
}
