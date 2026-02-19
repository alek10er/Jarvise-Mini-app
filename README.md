# Jarvise-Mini-app

Мини-приложение Telegram (WebApp) для активации подписки и выдачи ключей через Supabase.

## Что исправлено

- Исправлена генерация `createInvoiceLink` для **Telegram Stars (`XTR`)**: для Stars не используется `provider_token`, из‑за чего исчезает ошибка `404 Not Found` на оплате.
- Убран небезопасный fallback с захардкоженными токенами/ключами: теперь используются только переменные окружения.
- Добавлен `POST /api/set-webhook` для быстрой установки webhook при работе через туннель.
- На фронте убран вызов несуществующего `/api/pay` после оплаты: теперь состояние пользователя обновляется через `/api/user` и ключ подтягивается после webhook.
- Добавлена защита от многократного запуска платежа (debounce/lock на кнопку), что снижает деградацию UI при частых кликах.

---

## Переменные окружения

Создайте `.env` (или задайте в PM2):

```bash
TELEGRAM_BOT_TOKEN=123456:ABCDEF...
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your_service_role_key
DOWNLOAD_LINK=https://your-domain/download
PORT=3000

# опционально
TELEGRAM_PROVIDER_TOKEN=
PUBLIC_WEBHOOK_URL=https://your-public-domain-or-tunnel
```

> Для оплаты **Telegram Stars** (`currency: XTR`) `TELEGRAM_PROVIDER_TOKEN` не обязателен.

---

## Деплой на Debian + PM2

### 1) Установка зависимостей

```bash
sudo apt update
sudo apt install -y git curl
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm i -g pm2
```

### 2) Запуск приложения

```bash
cd /root/Jarvise-Mini-app
npm install
```

Создайте ecosystem-файл `ecosystem.config.js`:

```js
module.exports = {
  apps: [
    {
      name: "jarvise",
      script: "server.js",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        TELEGRAM_BOT_TOKEN: "",
        SUPABASE_URL: "",
        SUPABASE_KEY: "",
        DOWNLOAD_LINK: "https://your-domain/download",
        PUBLIC_WEBHOOK_URL: ""
      }
    }
  ]
}
```

Запуск:

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

---

## Работа через туннель

Пример с Cloudflare Tunnel:

```bash
cloudflared tunnel --url http://localhost:3000
```

Вы получите публичный URL вида:

`https://random-name.trycloudflare.com`

Установите webhook:

```bash
curl -X POST http://127.0.0.1:3000/api/set-webhook \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://random-name.trycloudflare.com"}'
```

Проверьте:

```bash
curl https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo
```

В Telegram BotFather у Mini App URL укажите тот же туннельный домен.

> Если URL туннеля поменялся после перезапуска — повторите `set-webhook`.

---

## Диагностика

```bash
pm2 logs jarvise --lines 200
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/api/prices
```

Если оплата прошла, но ключ не появился сразу:
- проверьте `getWebhookInfo` (нет ли ошибок доставки webhook),
- убедитесь, что `/webhook/telegram` доступен снаружи,
- откройте меню повторно через 5–10 секунд (фронт теперь делает авто‑проверку).
