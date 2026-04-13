# PartTrade.kz MVP

MVP тендерной площадки для покупателей и продавцов.

## Технологии

- Backend: FastAPI + PostgreSQL + SQLAlchemy (async) + Alembic + Redis
- Frontend: Next.js 14 (App Router) + Tailwind CSS
- Auth: JWT (access + refresh), вход по телефону + пароль
- Realtime: WebSocket уведомления
- Files: S3-совместимое хранилище (MinIO в docker-compose)

## Структура

- `backend/` — API, бизнес-логика, миграции Alembic
- `frontend/` — клиентская часть (buyer/seller/admin)
- `docker-compose.yml` — запуск всего стека

## Быстрый старт

1. Убедитесь, что установлен Docker + Docker Compose.
2. В корне проекта уже добавлен `.env` с dev-значениями.
3. Запустите:

```bash
docker compose up --build
```

4. Откройте:
- Frontend: `http://localhost:3000`
- Backend docs: `http://localhost:8000/docs`
- MinIO Console: `http://localhost:9001`

## Доступы по умолчанию

### Админ

Создается автоматически при старте backend (если еще не существует):

- Телефон: `+77000000000`
- Пароль: `admin12345`

Вход в админку через `http://localhost:3000/admin/login`.

## Основные API

### Auth

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`

### Requests / Responses

- `GET /requests`
- `POST /requests`
- `GET /requests/{id}`
- `PATCH /requests/{id}/close`
- `POST /requests/{id}/responses`
- `GET /requests/{id}/responses`
- `PATCH /requests/{id}/responses/{resp_id}/select`

### Sellers

- `GET /sellers/{id}/profile`
- `POST /sellers/{id}/reviews`
- `GET /sellers/me/responses`

### Notifications

- `GET /notifications`
- `PATCH /notifications/read-all`
- `WS /ws/notifications`

### Admin

- `GET /admin/stats`
- `GET /admin/users`
- `PATCH /admin/users/{id}/block`
- `PATCH /admin/users/{id}/unblock`
- `GET /admin/sellers`
- `PATCH /admin/sellers/{id}/verify`
- `PATCH /admin/sellers/{id}/block`
- `GET /admin/requests`
- `DELETE /admin/requests/{id}`
- `GET /admin/responses`
- `DELETE /admin/responses/{id}`
- `GET /admin/reviews`
- `DELETE /admin/reviews/{id}`
- `POST /admin/notifications/broadcast`

## Важные бизнес-правила

- Заявка активна 24 часа
- Продавец может отправить только 1 отклик на заявку
- Продавец видит только свои отклики
- После выбора отклика заявка закрывается
- Отзыв можно оставить только покупателю после закрытой заявки
- Неверифицированный продавец не может откликаться
- Заблокированный пользователь не может войти
