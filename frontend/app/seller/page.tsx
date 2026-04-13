"use client";

import { ChartBarIcon, ChatBubbleOvalLeftEllipsisIcon, ClipboardDocumentCheckIcon, BellAlertIcon, CameraIcon } from "@heroicons/react/24/outline";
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
import type { NotificationItem, PartRequest } from "@/lib/types";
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

type SellerResponse = {
  response_id: number;
  request_id: number;
  request_title: string;
  price: number;
  is_selected: boolean;
  request_status: "active" | "closed";
  buyer_whatsapp: string;
  created_at: string;
};

function formatPrice(value: number) {
  return `${Math.round(value).toLocaleString("ru-RU")} ₸`;
}

function waLink(phone: string | null | undefined) {
  if (!phone) return "#";
  const normalized = phone.replace(/[^\d]/g, "");
  return `https://wa.me/${normalized}`;
}

export default function SellerPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [ready, setReady] = useState(false);
  const [requests, setRequests] = useState<PartRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [myResponses, setMyResponses] = useState<SellerResponse[]>([]);

  const [tab, setTab] = useState<"new" | "history">("new");
  const [openNotifications, setOpenNotifications] = useState(false);
  const [openRespondModal, setOpenRespondModal] = useState(false);

  const [selectedRequest, setSelectedRequest] = useState<PartRequest | null>(null);
  const [price, setPrice] = useState("");
  const [comment, setComment] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  const [filters, setFilters] = useState({
    category: "",
    city: "",
    onlyNew: false
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const userName = useMemo(() => getAuth()?.user?.name ?? "Продавец", []);

  const respondedIds = useMemo(() => new Set(myResponses.map((item) => item.request_id)), [myResponses]);

  const loadAll = async () => {
    const [req, notif, responses] = await Promise.all([
      api<PartRequest[]>("/requests", { auth: true }),
      api<NotificationItem[]>("/notifications", { auth: true }),
      api<SellerResponse[]>("/sellers/me/responses", { auth: true })
    ]);
    setRequests(req);
    setNotifications(notif);
    setMyResponses(responses);
  };

  useEffect(() => {
    const auth = getAuth();
    if (!auth) {
      router.replace("/");
      return;
    }
    if (auth.user.role !== "seller") {
      router.replace(auth.user.role === "buyer" ? "/buyer" : "/admin");
      return;
    }

    loadAll()
      .catch(() => pushToast("Не удалось загрузить данные"))
      .finally(() => setReady(true));
  }, [router, pushToast]);

  useEffect(() => {
    if (!ready) return;
    const disconnect = connectNotifications((payload: WsPayload) => {
      const eventType = payload.event_type ?? "notification";

      if (payload.id && payload.text) {
        setNotifications((prev) => [payload as NotificationItem, ...prev]);
      }
      if (payload.text) {
        pushToast(payload.text, "success");
      }

      if (eventType === "new_request" || eventType === "request_closed") {
        void api<PartRequest[]>("/requests", { auth: true }).then(setRequests).catch(() => undefined);
      }

      if (eventType === "response_selected") {
        void loadAll();
      }
    });
    return disconnect;
  }, [ready, pushToast]);

  const feedRequests = requests.filter((item) => {
    const byCategory = !filters.category || item.category === filters.category;
    const byCity = !filters.city || item.city === filters.city;
    const onlyNewMatch = !filters.onlyNew || !respondedIds.has(item.id);
    return byCategory && byCity && onlyNewMatch;
  });

  const stats = {
    newRequests: feedRequests.length,
    sentResponses: myResponses.length,
    selectedMe: myResponses.filter((item) => item.is_selected).length
  };

  const submitResponse = async () => {
    if (!selectedRequest) return;

    const priceNumber = Number(price);
    if (!priceNumber || priceNumber <= 0 || comment.trim().length < 2) {
      pushToast("Заполните цену и комментарий");
      return;
    }

    if (files.length > 6) {
      pushToast("Можно загрузить максимум 6 фото");
      return;
    }

    const payload = new FormData();
    payload.append("price", String(priceNumber));
    payload.append("comment", comment.trim());
    files.forEach((file) => payload.append("files", file));

    try {
      await api(`/requests/${selectedRequest.id}/responses`, {
        method: "POST",
        body: payload,
        auth: true
      });
      pushToast("Отклик отправлен", "success");
      setOpenRespondModal(false);
      setPrice("");
      setComment("");
      setFiles([]);
      await loadAll();
    } catch {
      pushToast("Не удалось отправить отклик");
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
        title="Кабинет продавца"
        roleLabel="Я продавец"
        userName={userName}
        onOpenNotifications={() => setOpenNotifications(true)}
        onLogout={logout}
      />

      <section className="mb-4 grid gap-3 md:grid-cols-3">
        <article className="metric-card flex items-center gap-3 p-4 shadow-soft">
          <div className="rounded-xl bg-[#d9eef2] p-3 text-accent">
            <ClipboardDocumentCheckIcon className="h-8 w-8" />
          </div>
          <div>
            <p className="text-2xl font-bold">{stats.newRequests}</p>
            <p className="text-sm text-slate-600">Новые заявки</p>
          </div>
        </article>
        <article className="metric-card flex items-center gap-3 p-4 shadow-soft">
          <div className="rounded-xl bg-[#d9eef2] p-3 text-accent">
            <ChatBubbleOvalLeftEllipsisIcon className="h-8 w-8" />
          </div>
          <div>
            <p className="text-2xl font-bold">{stats.sentResponses}</p>
            <p className="text-sm text-slate-600">Откликов отправлено</p>
          </div>
        </article>
        <article className="metric-card flex items-center gap-3 p-4 shadow-soft">
          <div className="rounded-xl bg-[#d9eef2] p-3 text-accent">
            <ChartBarIcon className="h-8 w-8" />
          </div>
          <div>
            <p className="text-2xl font-bold">{stats.selectedMe}</p>
            <p className="text-sm text-slate-600">Выбрано меня</p>
          </div>
        </article>
      </section>

      <section className="panel p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button variant={tab === "new" ? "secondary" : "ghost"} onClick={() => setTab("new")}>
              Новые заявки
            </Button>
            <Button variant={tab === "history" ? "secondary" : "ghost"} onClick={() => setTab("history")}>
              История
            </Button>
          </div>
        </div>

        {tab === "new" ? (
          <>
            <div className="mb-4 grid gap-2 md:grid-cols-[1fr_1fr_auto_auto]">
              <Select
                value={filters.category}
                onChange={(event) => setFilters((prev) => ({ ...prev, category: event.target.value }))}
              >
                <option value="">Все категории</option>
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
              <Select value={filters.city} onChange={(event) => setFilters((prev) => ({ ...prev, city: event.target.value }))}>
                <option value="">Все города</option>
                {BUYER_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </Select>
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={filters.onlyNew}
                  onChange={(event) => setFilters((prev) => ({ ...prev, onlyNew: event.target.checked }))}
                />
                Только новые
              </label>
              <Button className="w-full md:w-auto" variant="secondary" onClick={() => setFilters((prev) => ({ ...prev }))}>
                Применить
              </Button>
            </div>

            <div className="space-y-3">
              {feedRequests.map((item) => {
                const alreadySent = respondedIds.has(item.id);
                return (
                  <article key={item.id} className="tile p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold">{item.title}</h3>
                      <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-white">Новая</span>
                    </div>
                    <p className="text-sm text-slate-600">{item.city}</p>
                    <p className="text-sm text-slate-600">Категория: {item.category}</p>
                    <p className="mt-2 text-sm text-slate-700">{item.description}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm text-slate-500">{Math.max(0, Math.round((new Date(item.expires_at).getTime() - Date.now()) / 3600000))} часов на ответ</span>
                      <Button
                        className="w-full sm:w-auto"
                        variant={alreadySent ? "ghost" : "success"}
                        disabled={alreadySent}
                        onClick={() => {
                          setSelectedRequest(item);
                          setOpenRespondModal(true);
                        }}
                      >
                        {alreadySent ? "Отклик отправлен" : "Откликнуться"}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {myResponses.length === 0 ? (
              <p className="text-sm text-slate-500">Вы еще не отправляли отклики</p>
            ) : (
              myResponses.map((item) => (
                <article key={item.response_id} className="tile p-4">
                  <h3 className="text-lg font-bold">{item.request_title}</h3>
                  <p className="mt-1 text-sm text-slate-600">Вы отправили: {formatPrice(item.price)}</p>
                  <p className="text-sm text-slate-600">
                    {item.is_selected ? "Покупатель выбрал ваше предложение" : "Ожидает ответа покупателя"}
                  </p>
                  {item.is_selected ? (
                    <div className="mt-2 rounded-xl bg-[#e8f9ee] p-3 text-sm font-semibold text-[#198754]">
                      Меня выбрали! Покупатель выбрал ваше предложение
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-slate-500">
                      {item.request_status === "closed" ? "Заявка закрыта" : "Заявка активна"}
                    </span>
                    {item.is_selected ? (
                      <Button
                        variant="success"
                        className="inline-flex w-full items-center justify-center gap-2 sm:w-auto"
                        onClick={() => window.open(waLink(item.buyer_whatsapp), "_blank", "noopener,noreferrer")}
                      >
                        <WhatsAppIcon className="h-4 w-4" />
                        Открыть чат в WhatsApp
                      </Button>
                    ) : null}
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </section>

      <Modal open={openRespondModal} onClose={() => setOpenRespondModal(false)} title="Откликнуться на заявку">
        {!selectedRequest ? null : (
          <div className="space-y-3">
            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <p className="font-bold">{selectedRequest.title}</p>
              <p className="text-slate-600">Категория: {selectedRequest.category}</p>
              <p className="text-slate-600">Город: {selectedRequest.city}</p>
            </div>
            <Input value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Цена (₸)" />
            <Textarea value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Комментарий" />

            <div>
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

            <div className="flex justify-stretch sm:justify-end">
              <Button className="w-full sm:w-auto" onClick={submitResponse}>Отправить отклик</Button>
            </div>
          </div>
        )}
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
    </main>
  );
}
