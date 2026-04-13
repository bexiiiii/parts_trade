"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { CATEGORIES, KZ_CITIES } from "@/lib/constants";
import { clearAuth, getAuth } from "@/lib/auth";

const sidebarItems = [
  "Дашборд",
  "Пользователи",
  "Продавцы",
  "Заявки",
  "Отклики",
  "Отзывы",
  "Уведомления"
] as const;

type Section = (typeof sidebarItems)[number];

export default function AdminPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [ready, setReady] = useState(false);
  const [section, setSection] = useState<Section>("Дашборд");

  const [stats, setStats] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<any[]>([]);
  const [sellers, setSellers] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [responses, setResponses] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);

  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("");

  const [sellerVerified, setSellerVerified] = useState("");
  const [sellerCity, setSellerCity] = useState("");

  const [requestStatus, setRequestStatus] = useState("");
  const [requestCategory, setRequestCategory] = useState("");
  const [requestCity, setRequestCity] = useState("");

  const [responseStatus, setResponseStatus] = useState("");

  const [broadcast, setBroadcast] = useState({
    target: "all",
    user_id: "",
    text: ""
  });

  const loadStats = () => api<Record<string, number>>("/admin/stats", { auth: true });

  const loadUsers = () => {
    const params = new URLSearchParams();
    if (userRoleFilter) params.set("role", userRoleFilter);
    if (userSearch) params.set("search", userSearch);
    return api<any[]>(`/admin/users?${params.toString()}`, { auth: true });
  };

  const loadSellers = () => {
    const params = new URLSearchParams();
    if (sellerVerified) params.set("verified", sellerVerified);
    if (sellerCity) params.set("city", sellerCity);
    return api<any[]>(`/admin/sellers?${params.toString()}`, { auth: true });
  };

  const loadRequests = () => {
    const params = new URLSearchParams();
    if (requestStatus) params.set("status", requestStatus);
    if (requestCategory) params.set("category", requestCategory);
    if (requestCity) params.set("city", requestCity);
    return api<any[]>(`/admin/requests?${params.toString()}`, { auth: true });
  };

  const loadResponses = () => {
    const params = new URLSearchParams();
    if (responseStatus) params.set("status", responseStatus);
    return api<any[]>(`/admin/responses?${params.toString()}`, { auth: true });
  };

  const loadReviews = () => api<any[]>("/admin/reviews", { auth: true });

  const reloadSection = async () => {
    try {
      if (section === "Дашборд") setStats(await loadStats());
      if (section === "Пользователи") setUsers(await loadUsers());
      if (section === "Продавцы") setSellers(await loadSellers());
      if (section === "Заявки") setRequests(await loadRequests());
      if (section === "Отклики") setResponses(await loadResponses());
      if (section === "Отзывы") setReviews(await loadReviews());
    } catch {
      pushToast("Не удалось загрузить раздел");
    }
  };

  useEffect(() => {
    const auth = getAuth();
    if (!auth || auth.user.role !== "admin") {
      router.replace("/admin/login");
      return;
    }

    reloadSection().finally(() => setReady(true));
  }, [router]);

  useEffect(() => {
    if (!ready) return;
    reloadSection();
  }, [section]);

  const logout = () => {
    clearAuth();
    router.push("/admin/login");
  };

  const callAction = async (path: string, method: "PATCH" | "DELETE" = "PATCH", json?: unknown) => {
    try {
      await api(path, { method, auth: true, json });
      pushToast("Действие выполнено", "success");
      await reloadSection();
    } catch {
      pushToast("Не удалось выполнить действие");
    }
  };

  const sendBroadcast = async () => {
    if (!broadcast.text.trim()) {
      pushToast("Введите текст уведомления");
      return;
    }

    const body: Record<string, unknown> = {
      target: broadcast.target,
      text: broadcast.text
    };
    if (broadcast.target === "user") {
      body.user_id = Number(broadcast.user_id);
    }

    try {
      await api("/admin/notifications/broadcast", { method: "POST", auth: true, json: body });
      pushToast("Рассылка отправлена", "success");
      setBroadcast({ target: "all", user_id: "", text: "" });
    } catch {
      pushToast("Не удалось отправить рассылку");
    }
  };

  if (!ready) {
    return <main className="page-shell py-10">Загрузка...</main>;
  }

  return (
    <main className="page-shell py-4">
      <AppHeader
        title="Админ панель"
        roleLabel="Администратор"
        userName={getAuth()?.user.name ?? "admin"}
        onOpenNotifications={() => setSection("Уведомления")}
        onLogout={logout}
      />

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <aside className="panel p-3">
          <nav className="space-y-2">
            {sidebarItems.map((item) => (
              <Button
                key={item}
                variant={section === item ? "secondary" : "ghost"}
                className="w-full justify-start"
                onClick={() => setSection(item)}
              >
                {item}
              </Button>
            ))}
          </nav>
        </aside>

        <section className="panel p-4">
          {section === "Дашборд" ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {Object.entries(stats).map(([key, value]) => (
                <article key={key} className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs uppercase tracking-wide text-slate-500">{key}</p>
                  <p className="mt-1 text-3xl font-bold">{value}</p>
                </article>
              ))}
            </div>
          ) : null}

          {section === "Пользователи" ? (
            <div>
              <div className="mb-3 grid gap-2 md:grid-cols-[1fr_220px_auto]">
                <Input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Поиск по имени или телефону" />
                <Select value={userRoleFilter} onChange={(e) => setUserRoleFilter(e.target.value)}>
                  <option value="">Все роли</option>
                  <option value="buyer">Покупатель</option>
                  <option value="seller">Продавец</option>
                </Select>
                <Button variant="secondary" onClick={reloadSection}>
                  Применить
                </Button>
              </div>
              <div className="overflow-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead>
                    <tr className="text-slate-500">
                      <th>ID</th>
                      <th>Имя</th>
                      <th>Телефон</th>
                      <th>Роль</th>
                      <th>Дата</th>
                      <th>Действие</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td>{item.id}</td>
                        <td>{item.name}</td>
                        <td>{item.phone}</td>
                        <td>{item.role}</td>
                        <td>{new Date(item.created_at).toLocaleString("ru-RU")}</td>
                        <td>
                          <Button
                            variant="ghost"
                            onClick={() =>
                              callAction(`/admin/users/${item.id}/${item.is_blocked ? "unblock" : "block"}`)
                            }
                          >
                            {item.is_blocked ? "Разблокировать" : "Заблокировать"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {section === "Продавцы" ? (
            <div>
              <div className="mb-3 grid gap-2 md:grid-cols-[220px_1fr_auto]">
                <Select value={sellerVerified} onChange={(e) => setSellerVerified(e.target.value)}>
                  <option value="">Любой статус</option>
                  <option value="true">Верифицирован</option>
                  <option value="false">Ожидает</option>
                </Select>
                <Select value={sellerCity} onChange={(e) => setSellerCity(e.target.value)}>
                  <option value="">Все города</option>
                  {KZ_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </Select>
                <Button variant="secondary" onClick={reloadSection}>
                  Применить
                </Button>
              </div>
              <div className="space-y-2">
                {sellers.map((item) => (
                  <article key={item.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold">{item.shop_name}</p>
                        <p className="text-sm text-slate-600">
                          {item.city} • {item.category}
                        </p>
                        <p className="text-sm text-slate-500">{item.phone}</p>
                      </div>
                      <div className="flex gap-2">
                        {!item.is_verified ? (
                          <Button variant="secondary" onClick={() => callAction(`/admin/sellers/${item.id}/verify`)}>
                            Верифицировать
                          </Button>
                        ) : null}
                        <Button variant="ghost" onClick={() => callAction(`/admin/sellers/${item.id}/block`)}>
                          Заблокировать
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : null}

          {section === "Заявки" ? (
            <div>
              <div className="mb-3 grid gap-2 md:grid-cols-4">
                <Select value={requestStatus} onChange={(e) => setRequestStatus(e.target.value)}>
                  <option value="">Все статусы</option>
                  <option value="active">Активные</option>
                  <option value="closed">Закрытые</option>
                  <option value="expired">Истекшие</option>
                </Select>
                <Select value={requestCategory} onChange={(e) => setRequestCategory(e.target.value)}>
                  <option value="">Все категории</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>
                <Select value={requestCity} onChange={(e) => setRequestCity(e.target.value)}>
                  <option value="">Все города</option>
                  {KZ_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </Select>
                <Button variant="secondary" onClick={reloadSection}>
                  Применить
                </Button>
              </div>
              <div className="space-y-2">
                {requests.map((item) => (
                  <article key={item.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold">{item.title}</p>
                        <p className="text-sm text-slate-600">
                          {item.category} • {item.city} • {item.status}
                        </p>
                        <p className="text-sm text-slate-500">
                          Покупатель: {item.buyer?.name} ({item.buyer?.phone})
                        </p>
                      </div>
                      <Button variant="ghost" onClick={() => callAction(`/admin/requests/${item.id}`, "DELETE")}>
                        Удалить заявку
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : null}

          {section === "Отклики" ? (
            <div>
              <div className="mb-3 grid gap-2 md:grid-cols-[220px_auto]">
                <Select value={responseStatus} onChange={(e) => setResponseStatus(e.target.value)}>
                  <option value="">Все статусы</option>
                  <option value="pending">Ожидает</option>
                  <option value="selected">Выбран</option>
                </Select>
                <Button variant="secondary" onClick={reloadSection}>
                  Применить
                </Button>
              </div>
              <div className="space-y-2">
                {responses.map((item) => (
                  <article key={item.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold">{item.request?.title}</p>
                        <p className="text-sm text-slate-600">
                          Продавец: {item.seller?.name} • {item.price} ₸ • {item.status}
                        </p>
                      </div>
                      <Button variant="ghost" onClick={() => callAction(`/admin/responses/${item.id}`, "DELETE")}>
                        Удалить
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : null}

          {section === "Отзывы" ? (
            <div className="space-y-2">
              {reviews.map((item) => (
                <article key={item.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {item.seller?.name} • {item.rating}/5
                      </p>
                      <p className="text-sm text-slate-600">{item.comment}</p>
                    </div>
                    <Button variant="ghost" onClick={() => callAction(`/admin/reviews/${item.id}`, "DELETE")}>
                      Удалить
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          ) : null}

          {section === "Уведомления" ? (
            <div className="space-y-3">
              <Select
                value={broadcast.target}
                onChange={(e) => setBroadcast((prev) => ({ ...prev, target: e.target.value }))}
              >
                <option value="all">Всем</option>
                <option value="buyers">Всем покупателям</option>
                <option value="sellers">Всем продавцам</option>
                <option value="user">Конкретному пользователю</option>
              </Select>
              {broadcast.target === "user" ? (
                <Input
                  placeholder="ID пользователя"
                  value={broadcast.user_id}
                  onChange={(e) => setBroadcast((prev) => ({ ...prev, user_id: e.target.value }))}
                />
              ) : null}
              <Textarea
                placeholder="Текст уведомления"
                value={broadcast.text}
                onChange={(e) => setBroadcast((prev) => ({ ...prev, text: e.target.value }))}
              />
              <Button onClick={sendBroadcast}>Отправить</Button>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
