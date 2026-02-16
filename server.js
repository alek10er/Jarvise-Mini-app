const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

// Конфигурация
// Настройка
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_PROVIDER_TOKEN = process.env.TELEGRAM_PROVIDER_TOKEN;
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const DOWNLOAD_LINK = process.env.DOWNLOAD_LINK || "https://example.com/download";

const PROMO_CODES = [
  { code: "VOICETECH", months: 1 },
  { code: "WELCOME", months: 3 },
];

// Цены в Telegram Stars (1 звезда = 100 единиц в API)
// Умножаем на 100, потому что API Telegram работает в центах/копейках
//ВСТАВАЙ И ПОЙ
const PRICES = {
  1: 100,    // 1 звезда = 100 единиц
  3: 250,    // 2.5 звезды = 250 единиц
  6: 450,    // 4.5 звезды = 450 единиц
  0: 999,    // 9.99 звезд = 999 единиц
};

const app = express();

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error(
    "Supabase credentials are missing. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_KEY/SUPABASE_ANON_KEY)."
  );
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const addMonths = (date, months) => {
  const newDate = new Date(date);
  newDate.setMonth(newDate.getMonth() + months);
  return newDate;
};

const randomChunk = () =>
  Array.from({ length: 4 }, () =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".charAt(
      crypto.randomInt(0, 36)
    )
  ).join("");

const generateKey = (months) => {
  const chunk = `${randomChunk()}-${randomChunk()}-${randomChunk()}`;
  return `VOICETECH${months}:${chunk}`;
};

const createInvoiceLink = async ({ telegram_id, months, price }) => {
  if (!TELEGRAM_BOT_TOKEN) {
    throw new Error("Не задан токен Telegram бота");
  }

  if (!TELEGRAM_PROVIDER_TOKEN) {
    throw new Error("Не задан токен платежного провайдера (PayMaster)");
  }

  const description = months === 0 ? "Пожизненный доступ" : `Подписка на ${months} мес.`;
  const payload = `voicetech:${telegram_id}:${months}:${Date.now()}`;

  try {
    // Для Telegram Stars цена должна быть умножена на 100
    // 1 звезда = 100 единиц в API
    const priceInStars = price; // price уже содержит правильное значение из PRICES
    
    console.log(`Creating invoice: ${months} months, price in API units: ${priceInStars}, real stars: ${priceInStars/100}`);
    
    const response = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/createInvoiceLink`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "VOICETECH Premium",
          description,
          payload,
          provider_token: TELEGRAM_PROVIDER_TOKEN,
          currency: "XTR", // XTR - код валюты для Telegram Stars
          prices: [{ label: description, amount: priceInStars }],
        }),
      }
    );

    const data = await response.json();
    
    if (!data.ok) {
      console.error("Ошибка создания инвойса:", data);
      throw new Error(data.description || "Не удалось создать счет");
    }

    return { 
      invoiceLink: data.result, 
      payload,
      priceInStars: priceInStars,
      priceInRealStars: priceInStars / 100
    };
  } catch (error) {
    console.error("Ошибка в createInvoiceLink:", error);
    throw error;
  }
};

const upsertUser = async ({ telegram_id, first_name, last_name }) => {
  const { error } = await supabase
    .from("users")
    .upsert(
      {
        telegram_id,
        first_name,
        last_name: last_name || "-",
      },
      { onConflict: "telegram_id" }
    );

  if (error) {
    console.error("Ошибка upsertUser:", error);
    throw new Error(error.message);
  }
};

const getUser = async (telegram_id) => {
  const { data, error } = await supabase
    .from("users")
    .select("telegram_id, first_name, last_name, subscription_key, key_expiry, device_count")
    .eq("telegram_id", telegram_id)
    .maybeSingle();

  if (error) {
    console.error("Ошибка getUser:", error);
    throw new Error(error.message);
  }

  return data;
};

const saveKey = async ({ telegram_id, subscription_key, key_expiry }) => {
  const { error } = await supabase
    .from("users")
    .update({ 
      subscription_key, 
      key_expiry 
    })
    .eq("telegram_id", telegram_id);

  if (error) {
    console.error("Ошибка saveKey:", error);
    throw new Error(error.message);
  }
};

// Верификация платежа от Telegram
app.post("/webhook/telegram", async (req, res) => {
  try {
    const update = req.body;
    
    // Проверяем, что это обновление с pre_checkout_query
    if (update.pre_checkout_query) {
      const { id, from, invoice_payload, total_amount } = update.pre_checkout_query;
      
      // Извлекаем данные из payload
      const payloadParts = invoice_payload.split(':');
      if (payloadParts[0] !== 'voicetech') {
        throw new Error("Invalid payload format");
      }
      
      const telegram_id = payloadParts[1];
      const months = parseInt(payloadParts[2]);
      
      // Проверяем пользователя
      const user = await getUser(telegram_id);
      if (!user) {
        throw new Error("User not found");
      }
      
      // Подтверждаем платеж
      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/answerPreCheckoutQuery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pre_checkout_query_id: id,
          ok: true
        })
      });
      
      return res.json({ ok: true });
    }
    
    // Проверяем, что это успешный платеж
    if (update.message && update.message.successful_payment) {
      const { successful_payment, from } = update.message;
      const { invoice_payload, total_amount } = successful_payment;
      
      // Извлекаем данные из payload
      const payloadParts = invoice_payload.split(':');
      if (payloadParts[0] !== 'voicetech') {
        throw new Error("Invalid payload format");
      }
      
      const telegram_id = payloadParts[1];
      const months = parseInt(payloadParts[2]);
      
      // Логируем полученную сумму
      console.log(`Payment received: ${total_amount/100} stars for ${months} months`);
      
      // Генерируем ключ
      const key = generateKey(months);
      const expiry = months === 0 ? null : addMonths(new Date(), months);
      
      // Сохраняем ключ
      await saveKey({
        telegram_id,
        subscription_key: key,
        key_expiry: expiry
      });
      
      // Отправляем уведомление пользователю
      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: from.id,
          text: `✅ Оплата прошла успешно!\n\nВаш ключ: \`${key}\`\n\nДоступ активен: ${months === 0 ? 'пожизненно' : `до ${expiry.toLocaleDateString()}`}\n\nСкачать приложение: ${DOWNLOAD_LINK}`,
          parse_mode: "Markdown"
        })
      });
      
      return res.json({ ok: true });
    }
    
    return res.json({ ok: true });
  } catch (error) {
    console.error("Ошибка в вебхуке:", error);
    
    // Отправляем ошибку в pre_checkout_query если нужно
    if (req.body.pre_checkout_query) {
      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/answerPreCheckoutQuery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pre_checkout_query_id: req.body.pre_checkout_query.id,
          ok: false,
          error_message: "Произошла ошибка при обработке платежа"
        })
      });
    }
    
    return res.status(500).json({ error: error.message });
  }
});

app.get("/api/config", (req, res) => {
  res.json({ 
    downloadLink: DOWNLOAD_LINK,
    botTokenConfigured: !!TELEGRAM_BOT_TOKEN,
    providerTokenConfigured: !!TELEGRAM_PROVIDER_TOKEN,
    prices: PRICES
  });
});

app.post("/api/init", async (req, res) => {
  try {
    const { initData, user } = req.body;

    if (!initData || !user?.id) {
      return res.status(400).json({ error: "Нет данных пользователя" });
    }

    await upsertUser({
      telegram_id: user.id,
      first_name: user.first_name || "",
      last_name: user.last_name || "-",
    });

    const storedUser = await getUser(user.id);

    return res.json({ user: storedUser });
  } catch (error) {
    console.error("Ошибка в /api/init:", error);
    return res.status(500).json({ error: error.message });
  }
});

app.get("/api/user", async (req, res) => {
  try {
    const telegram_id = Number(req.query.telegram_id);
    if (!telegram_id) {
      return res.status(400).json({ error: "Не указан telegram_id" });
    }

    const user = await getUser(telegram_id);
    return res.json({ user });
  } catch (error) {
    console.error("Ошибка в /api/user:", error);
    return res.status(500).json({ error: error.message });
  }
});

app.post("/api/invoice", async (req, res) => {
  try {
    const { telegram_id, months } = req.body;
    const normalizedMonths = Number(months);
    const price = PRICES[normalizedMonths];

    if (!telegram_id || price === undefined) {
      return res.status(400).json({ error: "Неверные параметры оплаты" });
    }

    // Проверяем существование пользователя
    const user = await getUser(telegram_id);
    if (!user) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    const invoiceData = await createInvoiceLink({
      telegram_id,
      months: normalizedMonths,
      price,
    });

    return res.json({ 
      success: true, 
      ...invoiceData,
      priceInStars: price,
      displayPrice: price / 100, // Показываем реальное количество звезд
      currency: "Telegram Stars"
    });
  } catch (error) {
    console.error("Ошибка в /api/invoice:", error);
    return res.status(500).json({ error: error.message });
  }
});

// API для получения цен в понятном формате
app.get("/api/prices", (req, res) => {
  const displayPrices = {};
  for (const [months, price] of Object.entries(PRICES)) {
    displayPrices[months] = {
      apiPrice: price,
      displayPrice: price / 100, // Реальное количество звезд
      description: months === "0" ? "Пожизненный доступ" : `${months} мес.`
    };
  }
  
  res.json({ 
    prices: displayPrices,
    note: "displayPrice - реальное количество Telegram Stars"
  });
});

app.post("/api/promo", async (req, res) => {
  try {
    const { telegram_id, code } = req.body;
    if (!telegram_id || !code) {
      return res.status(400).json({ error: "Не указан промокод или telegram_id" });
    }

    const promo = PROMO_CODES.find(
      (item) => item.code.toLowerCase() === String(code).toLowerCase()
    );

    if (!promo) {
      return res.status(404).json({ error: "Промокод не найден" });
    }

    const key = generateKey(promo.months);
    const expiry = promo.months === 0 ? null : addMonths(new Date(), promo.months);

    await saveKey({
      telegram_id,
      subscription_key: key,
      key_expiry: expiry,
    });

    return res.json({ 
      success: true,
      key, 
      key_expiry: expiry, 
      months: promo.months 
    });
  } catch (error) {
    console.error("Ошибка в /api/promo:", error);
    return res.status(500).json({ error: error.message });
  }
});

app.post("/api/regenerate", async (req, res) => {
  try {
    const { telegram_id } = req.body;
    if (!telegram_id) {
      return res.status(400).json({ error: "Не указан telegram_id" });
    }

    const user = await getUser(telegram_id);
    if (!user?.subscription_key) {
      return res.status(400).json({ error: "Нет активного ключа" });
    }

    let months = 0;
    if (user.key_expiry) {
      const diffMs = new Date(user.key_expiry).getTime() - Date.now();
      months = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24 * 30)));
    }

    const key = generateKey(months);

    await saveKey({
      telegram_id,
      subscription_key: key,
      key_expiry: user.key_expiry,
    });

    return res.json({ 
      success: true,
      key, 
      key_expiry: user.key_expiry 
    });
  } catch (error) {
    console.error("Ошибка в /api/regenerate:", error);
    return res.status(500).json({ error: error.message });
  }
});

// Проверка подписки
app.get("/api/check-subscription", async (req, res) => {
  try {
    const telegram_id = Number(req.query.telegram_id);
    if (!telegram_id) {
      return res.status(400).json({ error: "Не указан telegram_id" });
    }

    const user = await getUser(telegram_id);
    
    if (!user) {
      return res.json({ 
        hasSubscription: false,
        message: "Пользователь не найден" 
      });
    }

    const hasValidKey = user.subscription_key && user.subscription_key.startsWith("VOICETECH");
    const isExpired = user.key_expiry && new Date(user.key_expiry) < new Date();
    
    return res.json({
      hasSubscription: hasValidKey && !isExpired,
      subscription_key: user.subscription_key,
      key_expiry: user.key_expiry,
      isExpired: isExpired,
      message: hasValidKey && !isExpired 
        ? "Подписка активна" 
        : "Нет активной подписки"
    });
  } catch (error) {
    console.error("Ошибка в /api/check-subscription:", error);
    return res.status(500).json({ error: error.message });
  }
});

app.get("/health", (req, res) => {
  res.json({ 
    status: "ok", 
    bot: TELEGRAM_BOT_TOKEN ? "configured" : "missing",
    provider: TELEGRAM_PROVIDER_TOKEN ? "configured" : "missing",
    supabase: SUPABASE_URL ? "connected" : "missing"
  });
});

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`VOICETECH сервер запущен на порту ${PORT}`);
    console.log(`Bot Token: ${TELEGRAM_BOT_TOKEN ? "✓" : "✗"}`);
    console.log(`Provider Token: ${TELEGRAM_PROVIDER_TOKEN ? "✓" : "✗"}`);
    console.log(`Supabase: ${SUPABASE_URL ? "✓" : "✗"}`);
    console.log(`Webhook URL должен быть установлен на: https://ваш-домен/webhook/telegram`);
    console.log("\nЦены в Telegram Stars:");
    console.log(`1 месяц: ${PRICES[1] / 100} звезд (${PRICES[1]} единиц в API)`);
    console.log(`3 месяца: ${PRICES[3] / 100} звезд (${PRICES[3]} единиц в API)`);
    console.log(`6 месяцев: ${PRICES[6] / 100} звезд (${PRICES[6]} единиц в API)`);
    console.log(`Пожизненно: ${PRICES[0] / 100} звезд (${PRICES[0]} единиц в API)`);
  });
}

module.exports = app;
