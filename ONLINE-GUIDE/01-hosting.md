# Шаг 1. Хостинг и запуск сервера

## Что запускаем

- Приложение Next.js (`npm run build` → `npm run start`, порт 3000).
- Базу PostgreSQL 16 (миграции схемы применяются командой `npx drizzle-kit push --force`).

В проекте уже есть готовые файлы: `Dockerfile` собирает приложение,
а `compose.yaml` поднимает рядом базу и пробрасывает порт 3000.

## Вариант А — самый простой: VPS с Docker (рекомендую)

Подойдёт любой VPS с Docker и Docker Compose (2 ГБ ОЗУ хватит с запасом).

1. Купите VPS (Ubuntu 22.04/24.04) и домен, направьте A-запись домена на IP сервера.
2. Установите Docker:
   ```bash
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER
   # переподключитесь по SSH
   ```
3. Скопируйте проект на сервер (например через `git clone` или `scp`).
4. Создайте файл `.env` рядом с `compose.yaml` (образец — `ONLINE-GUIDE/env.example`).
   Минимум для старта без доната:
   ```env
   POSTGRES_PASSWORD=длинный-случайный-пароль
   DATABASE_URL=postgresql://commander:длинный-случайный-пароль@database:5432/blitz
   APP_BASE_URL=https://ваш-домен.ru
   OFFER_SETTINGS_PIN=ваш-пин-для-меню-настроек
   ```
   > `DATABASE_URL` внутри compose смотрит на сервис `database`. Пароль в `DATABASE_URL`
   > и `POSTGRES_PASSWORD` должны совпадать.
5. Запустите:
   ```bash
   docker compose up -d --build
   docker compose logs -f game   # смотреть запуск; выйти: Ctrl+C
   ```
   При старте контейнер сам применяет схему БД (`drizzle-kit push`) и поднимает игру.
6. Поставьте HTTPS (обязателен для ЮKassa и для установки игры как приложения).
   Проще всего — Caddy или Nginx + certbot. Пример с Caddy (файл `Caddyfile`):
   ```
   ваш-домен.ru {
       reverse_proxy 127.0.0.1:3000
   }
   ```
   Caddy сам выпустит сертификат Let's Encrypt.
7. Откройте `https://ваш-домен.ru` и проверьте `https://ваш-домен.ru/api/health`
   (должен ответить `{"ok":true}`).

## Вариант Б — приложение и база раздельно

- База: управляемый PostgreSQL (Supabase, Neon, Timeweb Cloud, Selectel и т.п.).
  Возьмите строку подключения вида
  `postgresql://user:password@host:5432/dbname?sslmode=require`.
- Приложение: Vercel / Render / Railway / Fly.io из этого репозитория.
  - Команда сборки: `npm run build`.
  - Команда старта: `npm run start`.
  - Переменные окружения задайте в панели хостинга (см. `env.example`).
  - После первого деплоя один раз примените схему БД:
    ```bash
    DATABASE_URL="ваша-строка-подключения" npx drizzle-kit push
    ```

## Переменные окружения (все)

| Переменная | Обязательна | Зачем |
|---|---|---|
| `DATABASE_URL` | да | Подключение к PostgreSQL |
| `APP_BASE_URL` | да (для онлайна) | Публичный HTTPS-адрес игры, используется в ссылках возврата с оплаты |
| `YOOKASSA_SHOP_ID` | для доната | ID магазина ЮKassa |
| `YOOKASSA_SECRET_KEY` | для доната | Секретный ключ ЮKassa (только сервер!) |
| `OFFER_SETTINGS_PIN` | да | PIN меню настроек оплаты в игре (по умолчанию `201008` — смените!) |
| `PAYMENT_RETURN_SECRET` | желательно | Секрет подписи ссылок возврата с оплаты |
| `PAYMENTS_AUTO_CREDIT_STATIC` | нет | `0` — выдавать набор только после проверки через API ЮKassa |
| `NEXT_PUBLIC_GAME_URL` | нет | Публичный адрес для кнопки «Открыть адрес игры» в окне скачивания |
| `POSTGRES_PASSWORD` | для compose | Пароль локальной базы из `compose.yaml` |

## Обновление игры

```bash
git pull
docker compose up -d --build
```

Данные игроков хранятся в именованном томе `garage` и при пересборке не теряются.
Не выполняйте `docker compose down -v` на боевом сервере — это удалит базу.
