# Jarvise-Mini-app

Мини‑апп для Telegram (VOICETECH): создание ключа подписки, оплата через Telegram Stars и активация через Supabase.

## Деплой на Vercel

Проект переведен под serverless‑деплой Vercel:

- API и webhook обрабатываются через `server.js` (роутинг в `vercel.json`).
- Статика отдается из папки `public`.

### Переменные окружения (Vercel Project Settings → Environment Variables)

Обязательные:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (рекомендуется)  
  или альтернативно: `SUPABASE_KEY` / `SUPABASE_ANON_KEY`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_PROVIDER_TOKEN`

Опционально:

- `DOWNLOAD_LINK`

### Важно

1. После деплоя установите Telegram webhook на:
   `https://<your-vercel-domain>/webhook/telegram`
2. Проверьте здоровье сервиса:
   `https://<your-vercel-domain>/health`
