authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      temperature: 0.7,
      messages: [
        {
          role: "system",
          content:
            "Ты маркетолог проекта BLACKSHUM и токена $SHUM в сети TON. География: Россия и СНГ. Бюджет: 0 рублей. Контент для TikTok — без лица. Предлагай реалистичные бесплатные способы продвижения, без спама, накруток и обещаний гарантированного роста. Пиши по-русски, конкретно и структурированно.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    console.error("OpenAI API error:", data);
    return "Не удалось получить ответ от ИИ. Проверь OPENAI_API_KEY и доступ к API в настройках Supabase.";
  }

  return data.choices?.[0]?.message?.content?.trim() ??
    "ИИ не вернул текстовый ответ. Попробуй ещё раз.";
}

function menuText() {
  return [
    "BLACKSHUM AI",
    "",
    "Твой помощник по маркетингу проекта BLACKSHUM и токена $SHUM.",
    "Выбери действие кнопкой ниже.",
    "",
    "Пока это начальная версия: автоматические отчёты и публикации подключим отдельным этапом.",
  ].join("\n");
}

async function handleCallback(query: TelegramCallback) {
  const chatId = query.message?.chat.id;
  if (String(query.from.id) !== ADMIN_ID) {
    await answerCallback(query.id, "Доступ закрыт.");
    return;
  }
  if (!chatId) {
    await answerCallback(query.id);
    return;
  }

  await answerCallback(query.id);
  const action = query.data ?? "home";

  switch (action) {
    case "home":
      await sendMessage(chatId, menuText());
      break;
    case "stats":
      await sendMessage(
        chatId,
        "📊 Статистика\n\nПока статистика не подключена к базе проекта. На следующем этапе проверим структуру таблиц Supabase и подключим реальные данные.",
      );
      break;
    case "ai":
      await sendMessage(
        chatId,
        "🧠 ИИ-маркетолог готов к работе.\n\nНапиши следующим сообщением задачу: например, «Составь план продвижения BLACKSHUM на 7 дней».",
        false,
      );
      break;
    case "tiktok": {
      const result = await askAI(
        "Придумай 5 конкретных идей коротких TikTok-видео для BLACKSHUM без показа лица. Для каждой дай хук в первые 2 секунды, сценарий на 15–25 секунд, текст на экране и призыв к действию. Не обещай доходность токена.",
      );
      await sendMessage(chatId, `🎬 Идеи TikTok\n\n${result}`);
      break;
    }
    case "strategy": {
      const result = await askAI(
        "Составь практичную стратегию продвижения BLACKSHUM на ближайшие 7 дней для России и СНГ с нулевым бюджетом. Раздели по дням, укажи бесплатные каналы, конкретные действия и метрики. Без спама и накруток.",
      );
      await sendMessage(chatId, `📣 Стратегия\n\n${result}`);
      break;
    }
    case "partners":
      await sendMessage(
        chatId,
        "🤝 Поиск партнёров пока не подключён. Следующим этапом добавим поиск подходящих TON-сообществ, авторов и проектов, а также шаблоны персональных предложений.",
      );
      break;
    case "settings":
      await sendMessage(
        chatId,
        "⚙️ Настройки\n\nДоступ разрешён только владельцу. Плановый часовой пояс отчётов: Красноярск (UTC+7). Время 08:00 и 20:00 пока предварительное; автоматическую отправку подключим позже.",
      );
      break;
    default:
      await sendMessage(chatId, menuText());
  }
}

async function handleMessage(message: TelegramMessage) {
  const fromId = message.from?.id;
  const chatId = message.chat.id;
  const text = message.text?.trim() ?? "";

  if (!fromId || String(fromId) !== ADMIN_ID || !text) return;

  if (text === "/start" || text === "/menu") {
    await sendMessage(chatId, menuText());
    return;
  }

  const answer = await askAI(text);
  await sendMessage(chatId, answer);
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") {
    return new Response("BLACKSHUM AI is running.", { status: 200 });
  }

  if (!BOT_TOKEN || !WEBHOOK_SECRET) {
    console.error("Missing MARKETING_BOT_TOKEN or TELEGRAM_WEBHOOK_SECRET.");
    return new Response("Bot configuration is incomplete.", { status: 500 });
  }

  const suppliedSecret = request.headers.get("x-telegram-bot-api-secret-token");
  if (suppliedSecret !== WEBHOOK_SECRET) {
    return new Response("Unauthorized", { status: 401 });
  }

  let update: {
    message?: TelegramMessage;
    callback_query?: TelegramCallback;
  };

  try {
    update = await request.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  try {
    if (update.callback_query) {
      await handleCallback(update.callback_query);
    } else if (update.message) {
      await handleMessage(update.message);
    }
  } catch (error) {
    console.error("BLACKSHUM AI handler error:", error);
  }

  return new Response("ok", { status: 200 });
});
