"use client";

import { BellAlertIcon, CameraIcon, MapPinIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { WhatsAppIcon } from "@/components/icons/whatsapp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { clearAuth, getAuth } from "@/lib/auth";
import { BUYER_CITIES, CATEGORIES } from "@/lib/constants";
import type { NotificationItem, PartRequest, RequestResponse } from "@/lib/types";
import { connectNotifications } from "@/lib/ws";

type WsPayload = {
  id?: number;
  text?: string;
  is_read?: boolean;
  created_at?: string;
  event_type?: string;
  data?: {
    request_id?: number;
    response_id?: number;
  };
};

function formatPrice(value: number) {
  return `${Math.round(value).toLocaleString("ru-RU")} ₸`;
}

function remainingText(expiresAt: string) {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return "Истекла";
  const total = Math.floor(diff / 1000);
  const hours = Math.floor(total / 3600)
    .toString()
    .padStart(2, "0");
  const minutes = Math.floor((total % 3600) / 60)
    .toString()
    .padStart(2, "0");
  return `Осталось: ${hours}:${minutes}`;
}

function waLink(phone: string | null | undefined) {
  if (!phone) return "#";
  const normalized = phone.replace(/[^\d]/g, "");
  return `https://wa.me/${normalized}`;
}

export default function BuyerPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [ready, setReady] = useState(false);
  const [requests, setRequests] = useState<PartRequest[]>([]);
  const [responses, setResponses] = useState<RequestResponse[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [openCreate, setOpenCreate] = useState(false);
  const [openNotifications, setOpenNotifications] = useState(false);
  const [openSellerProfile, setOpenSellerProfile] = useState(false);

  const [sellerProfile, setSellerProfile] = useState<null | {
    shop_name: string;
    city: string;
    rating_avg: number;
    whatsapp_phone: string;
    reviews: { id: number; rating: number; comment: string; created_at: string }[];
  }>(null);

  const [form, setForm] = useState<{ title: string; category: string; city: string; description: string }>({
    title: "",
    category: CATEGORIES[0],
    city: BUYER_CITIES[0],
    description: ""
  });
  const [files, setFiles] = useState<File[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const selectedRequestRef = useRef<number | null>(null);

  const userName = useMemo(() => getAuth()?.user?.name ?? "Покупатель", []);

  const loadRequests = async () => {
    const data = await api<PartRequest[]>("/requests", { auth: true });
    setRequests(data);
  };

  const loadNotifications = async () => {
    const data = await api<NotificationItem[]>("/notifications", { auth: true });
    setNotifications(data);
  };

  const loadResponses = async (requestId: number) => {
    const data = await api<RequestResponse[]>(`/requests/${requestId}/responses`, { auth: true });
    setResponses(data);
    setSelectedRequest(requestId);
  };

  useEffect(() => {
    selectedRequestRef.current = selectedRequest;
  }, [selectedRequest]);

  useEffect(() => {
    const auth = getAuth();
    if (!auth) {
      router.replace("/");
      return;
    }
    if (auth.user.role !== "buyer") {
      router.replace(auth.user.role === "seller" ? "/seller" : "/admin");
      return;
    }

    Promise.all([loadRequests(), loadNotifications()])
      .catch(() => pushToast("Не удалось загрузить данные"))
      .finally(() => setReady(true));
  }, [router, pushToast]);

  useEffect(() => {
    if (!ready) return;
    const disconnect = connectNotifications((payload: WsPayload) => {
      const eventType = payload.event_type ?? "notification";
      const requestId = payload.data?.request_id;

      if (payload.id && payload.text) {
        setNotifications((prev) => [payload as NotificationItem, ...prev]);
      }
      if (payload.text) {
        pushToast(payload.text, "success");
      }

      if (eventType === "new_response") {
        void loadRequests();
        if (typeof requestId === "number" && selectedRequestRef.current === requestId) {
          void loadResponses(requestId);
        }
      }

      if (eventType === "request_closed") {
        void loadRequests();
        if (typeof requestId === "number" && selectedRequestRef.current === requestId) {
          void loadResponses(requestId);
        }
      }
    });
    return disconnect;
  }, [ready, pushToast]);

  const activeRequests = requests.filter(
    (item) => item.status === "active" && new Date(item.expires_at).getTime() > Date.now()
  );
  const archivedRequests = requests.filter(
    (item) => item.status === "closed" || new Date(item.expires_at).getTime() <= Date.now()
  );

  const createRequest = async () => {
    const errors = {
      title: form.title.trim().length < 3,
      category: !form.category,
      city: !form.city,
      description: form.description.trim().length < 5
    };

    if (Object.values(errors).some(Boolean)) {
      pushToast("Заполните обязательные поля формы заявки");
      return;
    }

    if (files.length > 6) {
      pushToast("Можно загрузить максимум 6 фото");
      return;
    }

    const payload = new FormData();
    payload.append("title", form.title);
    payload.append("category", form.category);
    payload.append("city", form.city);
    payload.append("description", form.description);
    files.forEach((file) => payload.append("files", file));

    try {
      await api<PartRequest>("/requests", { method: "POST", body: payload, auth: true });
      pushToast("Заявка создана", "success");
      setOpenCreate(false);
      setForm({ title: "", category: CATEGORIES[0], city: BUYER_CITIES[0], description: "" });
      setFiles([]);
      await loadRequests();
    } catch {
      pushToast("Не удалось создать заявку");
    }
  };

  const selectSeller = async (responseId: number) => {
    if (!selectedRequest) return;
    try {
      await api<{ message: string }>(`/requests/${selectedRequest}/responses/${responseId}/select`, {
        method: "PATCH",
        auth: true
      });
      pushToast("Продавец выбран, заявка закрыта", "success");
      await loadRequests();
      await loadResponses(selectedRequest);
    } catch {
      pushToast("Не удалось выбрать продавца");
    }
  };

  const openProfile = async (shopId: number) => {
    try {
      const profile = await api<{
        shop_name: string;
        city: string;
        rating_avg: number;
        whatsapp_phone: string;
        reviews: { id: number; rating: number; comment: string; created_at: string }[];
      }>(`/sellers/${shopId}/profile`);
      setSellerProfile(profile);
      setOpenSellerProfile(true);
    } catch {
      pushToast("Не удалось загрузить профиль продавца");
    }
  };

  const logout = () => {
    clearAuth();
    router.push("/");
  };

  if (!ready) {
    return <main className="page-shell py-10">Загрузка...</main>;
  }

  return (
    <main className="page-shell py-5">
      <AppHeader
        title="Кабинет покупателя"
        roleLabel="Я покупатель"
        userName={userName}
        onOpenNotifications={() => setOpenNotifications(true)}
        onLogout={logout}
        action={
          <Button variant="primary" className="w-full sm:w-auto" onClick={() => setOpenCreate(true)}>
            Создать заявку
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-4 sm:p-5">
          <h2 className="mb-3 text-xl font-extrabold text-ink sm:text-2xl">Мои активные заявки</h2>
          {activeRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-5 text-center text-slate-500">
              У тебя пока нет заявок. Создай первую заявку.
            </div>
          ) : (
            <div className="space-y-3">
              {activeRequests.map((item) => (
                <article key={item.id} className="tile p-3.5 sm:p-4">
                  <h3 className="text-lg font-bold text-ink">{item.title}</h3>
                  <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">
                    <MapPinIcon className="h-4 w-4" />
                    <span>{item.city}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">Активна • Ждёт ответов</p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="chip !rounded-lg !px-2.5 !py-1 text-sm !font-semibold">
                      {remainingText(item.expires_at)}
                    </span>
                    <Button variant="success" onClick={() => loadResponses(item.id)}>
                      Посмотреть предложения ({item.responses_count})
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel p-4 sm:p-5">
          <h2 className="mb-1 text-xl font-extrabold text-ink sm:text-2xl">Предложения по заявке</h2>
          {!selectedRequest ? (
            <p className="text-sm text-slate-500">Выберите заявку, чтобы увидеть предложения продавцов</p>
          ) : responses.length === 0 ? (
            <p className="text-sm text-slate-500">Пока нет предложений</p>
          ) : (
            <div className="space-y-3">
              {responses.map((response) => (
                <article key={response.id} className="tile p-3.5 sm:p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold">{response.shop_name}</h3>
                      <p className="text-sm text-slate-500">{response.shop_rating ? `Рейтинг: ${response.shop_rating}` : "Нет оценки"}</p>
                      <p className="text-sm text-slate-500">{response.shop_city}</p>
                    </div>
                    <p className="text-xl font-extrabold text-ink">{formatPrice(response.price)}</p>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{response.comment}</p>
                  <div className="mt-3 grid gap-2 sm:flex sm:flex-wrap">
                    <Button className="w-full sm:w-auto" variant="secondary" onClick={() => pushToast("Откройте WhatsApp для общения", "success")}>Написать</Button>
                    <Button className="w-full sm:w-auto" variant="ghost" onClick={() => openProfile(response.shop_id)}>
                      Профиль
                    </Button>
                    <Button
                      className="inline-flex w-full items-center justify-center gap-2 sm:w-auto"
                      variant="success"
                      onClick={() => window.open(waLink(response.whatsapp_phone), "_blank", "noopener,noreferrer")}
                    >
                      <WhatsAppIcon className="h-4 w-4" />
                      WhatsApp
                    </Button>
                    <Button className="w-full sm:w-auto" variant="primary" onClick={() => selectSeller(response.id)}>
                      Выбрать
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="panel mt-4 p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-extrabold text-ink sm:text-xl">История заявок</h2>
        {archivedRequests.length === 0 ? (
          <p className="text-sm text-slate-500">Пока нет закрытых или истекших заявок</p>
        ) : (
          <div className="space-y-2">
            {archivedRequests.map((item) => (
              <article key={item.id} className="tile p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold">{item.title}</h3>
                  <span className="chip !rounded-md !px-2 !py-1 text-xs">
                    {item.selected_response_id ? "Закрыта • Продавец выбран" : "Истекла/Закрыта"}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="Создать заявку">
        <div className="grid gap-3 md:grid-cols-2">
          <Input
            placeholder="Название заявки"
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            hasError={form.title.trim().length > 0 && form.title.trim().length < 3}
          />
          <Select
            value={form.category}
            onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
          >
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
          <Select value={form.city} onChange={(event) => setForm((prev) => ({ ...prev, city: event.target.value }))}>
            {BUYER_CITIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
          <div className="md:col-span-2">
            <Textarea
              placeholder="Описание"
              value={form.description}
              onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              hasError={form.description.trim().length > 0 && form.description.trim().length < 5}
            />
          </div>

          <div className="md:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" onClick={() => fileInputRef.current?.click()}>
                Загрузить фото
              </Button>
              <Button variant="ghost" className="inline-flex items-center gap-2" onClick={() => cameraInputRef.current?.click()}>
                <CameraIcon className="h-4 w-4" />
                Сфотографировать
              </Button>
              <span className="text-xs text-slate-500">До 6 фото, каждое не больше 5 МБ</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(event) => setFiles(Array.from(event.target.files || []))}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(event) => setFiles((prev) => [...prev, ...Array.from(event.target.files || [])])}
            />
            {files.length > 0 ? <p className="mt-2 text-sm text-slate-600">Выбрано фото: {files.length}</p> : null}
          </div>
        </div>
        <div className="mt-4 flex justify-stretch sm:justify-end">
          <Button className="w-full sm:w-auto" onClick={createRequest}>Создать заявку</Button>
        </div>
      </Modal>

      <Modal open={openNotifications} onClose={() => setOpenNotifications(false)} title="Уведомления">
        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">Уведомлений пока нет</p>
        ) : (
          <div className="space-y-2">
            {notifications.map((item) => (
              <article key={item.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                <div className="mb-1 inline-flex items-center gap-2 text-ink">
                  <BellAlertIcon className="h-4 w-4" />
                  <span>{item.text}</span>
                </div>
                <p className="text-xs text-slate-500">{new Date(item.created_at).toLocaleString("ru-RU")}</p>
              </article>
            ))}
          </div>
        )}
      </Modal>

      <Modal open={openSellerProfile} onClose={() => setOpenSellerProfile(false)} title="Профиль продавца">
        {!sellerProfile ? null : (
          <div className="space-y-3">
            <div>
              <h3 className="text-lg font-bold">{sellerProfile.shop_name}</h3>
              <p className="text-sm text-slate-500">{sellerProfile.city}</p>
              <p className="text-sm text-slate-500">
                {sellerProfile.rating_avg ? `Рейтинг: ${sellerProfile.rating_avg}` : "Нет оценок"}
              </p>
            </div>
            <Button
              variant="success"
              onClick={() => window.open(waLink(sellerProfile.whatsapp_phone), "_blank", "noopener,noreferrer")}
              className="inline-flex w-full items-center justify-center gap-2 sm:w-auto"
            >
              <WhatsAppIcon className="h-4 w-4" />
              WhatsApp
            </Button>
            <div>
              <h4 className="mb-2 text-sm font-bold text-ink">Отзывы</h4>
              {sellerProfile.reviews.length === 0 ? (
                <p className="text-sm text-slate-500">Пока нет отзывов</p>
              ) : (
                <div className="space-y-2">
                  {sellerProfile.reviews.map((review) => (
                    <article key={review.id} className="rounded-lg border border-slate-200 p-2 text-sm">
                      <p className="font-semibold">Оценка: {review.rating}/5</p>
                      <p>{review.comment}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </main>
  );
}
