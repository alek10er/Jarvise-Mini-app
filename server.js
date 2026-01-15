const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "7551307559:AAFKc7EYf1R17RcsOFHKJIjIZdn5z-I5oA8";
const TELEGRAM_PROVIDER_TOKEN = process.env.TELEGRAM_PROVIDER_TOKEN || "1744374395:TEST:a9851e4717ee25061a91";
const TELEGRAM_PAYMENT_CURRENCY = process.env.TELEGRAM_PAYMENT_CURRENCY || "Telegram stars";
const SUPABASE_URL = process.env.SUPABASE_URL || "https://hikpmunrcmlqgjnzkmhd.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhpa3BtdW5yY21scWdqbnprbWhkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2ODE1MTg5NSwiZXhwIjoyMDgzNzI3ODk1fQ.duhORboSX6IDia80NdyCsNKa3_f7LsCqe0rkFG8XIDY";
const DOWNLOAD_LINK = process.env.DOWNLOAD_LINK || "https://example.com/download";

const PROMO_CODES = [
  { code: "VOICETECH", months: 1 },
  { code: "WELCOME", months: 3 },
];

const PRICES = {
  1: 100,
  3: 250,
  6: 450,
  0: 999,
};

const app = express();
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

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

  if (!TELEGRAM_PROVIDER_TOKEN && TELEGRAM_PAYMENT_CURRENCY !== "XTR") {
    throw new Error("Не задан токен провайдера оплаты");
  }

  const description =
    months === 0 ? "Пожизненный доступ" : `Подписка на ${months} мес.`;
  const payload = `voicetech:${telegram_id}:${months}:${Date.now()}`;

  const response = await fetch(
    `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/createInvoiceLink`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Подписка VOICETECH",
        description,
        payload,
        provider_token: TELEGRAM_PROVIDER_TOKEN,
        currency: TELEGRAM_PAYMENT_CURRENCY,
        prices: [{ label: description, amount: price }],
      }),
    }
  );

  const data = await response.json();
  if (!data.ok) {
    throw new Error(data.description || "Не удалось создать счет");
  }

  return { invoiceLink: data.result, payload };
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
    throw new Error(error.message);
  }

  return data;
};

const saveKey = async ({ telegram_id, subscription_key, key_expiry }) => {
  const { error } = await supabase
    .from("users")
    .update({ subscription_key, key_expiry })
    .eq("telegram_id", telegram_id);

  if (error) {
    throw new Error(error.message);
  }
};

app.get("/api/config", (req, res) => {
  res.json({ downloadLink: DOWNLOAD_LINK });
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

    const invoiceData = await createInvoiceLink({
      telegram_id,
      months: normalizedMonths,
      price,
    });

    return res.json({ success: true, ...invoiceData });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.post("/api/pay", async (req, res) => {
  try {
    const { telegram_id, months } = req.body;
    const normalizedMonths = Number(months);
    const price = PRICES[normalizedMonths];

    if (!telegram_id || price === undefined) {
      return res.status(400).json({ error: "Неверные параметры оплаты" });
    }

    const key = generateKey(normalizedMonths);
    const expiry = normalizedMonths === 0 ? null : addMonths(new Date(), normalizedMonths);

    await saveKey({
      telegram_id,
      subscription_key: key,
      key_expiry: expiry,
    });

    return res.json({
      success: true,
      key,
      key_expiry: expiry,
      price,
      message: "Оплата успешно обработана",
    });
  } catch (error) {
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

    return res.json({ key, key_expiry: user.key_expiry });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.post("/api/promo", async (req, res) => {
  try {
    const { telegram_id, code } = req.body;
    if (!telegram_id || !code) {
      return res.status(400).json({ error: "Не указан промокод" });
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

    return res.json({ key, key_expiry: expiry, months: promo.months });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.get("/health", (req, res) => {
  res.json({ status: "ok", bot: TELEGRAM_BOT_TOKEN ? "configured" : "missing" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`VOICETECH сервер запущен на порту ${PORT}`);
});
