
const KEYBOARD = {
  keyboard: [
    ["💳 شحن رصيد", "💸 سحب رصيد"],
    ["👥 نظام الإحالات", "🎁 كود هدية"],
    ["📜 سجل العمليات", "🎮 ألعاب iChancy"],
    ["🎡 عجلة الحظ", "🏆 الجاكبوت"],
    ["🎁 البونصات والعروض", "📚 الشروحات"],
    ["📲 تطبيق iChancy", "🛡 تطبيق VPN"],
    ["🎁 إهداء رصيد", "📩 رسالة للإدارة"],
    ["📞 تواصل معنا", "📋 الشروط والأحكام"]
  ],
  resize_keyboard: true
};

async function telegram(env, method, data) {
  return fetch(
    `https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }
  );
}

async function send(env, chatId, text, markup = KEYBOARD) {
  return telegram(env, "sendMessage", {
    chat_id: chatId,
    text,
    reply_markup: markup
  });
}

async function adminMenu(env, chatId) {
  return send(env, chatId, "🖤 لوحة تحكم ONYX\n\nاختر القسم المطلوب:", {
    inline_keyboard: [
      [{ text: "👥 إدارة اللاعبين", callback_data: "players" }],
      [{ text: "📊 الإحصائيات", callback_data: "stats" }],
      [{ text: "💳 الطلبات المعلقة", callback_data: "pending" }]
    ]
  });
}

async function registerUser(env, user, referrer) {
  const id = String(user.id);

  const existing = await env.DB.prepare(
    "SELECT user_id FROM users WHERE user_id = ?"
  ).bind(id).first();

  if (existing) return false;

  await env.DB.prepare(`
    INSERT INTO users (user_id, first_name, username)
    VALUES (?, ?, ?)
  `).bind(id, user.first_name || "", user.username || null).run();

  if (referrer && referrer !== id) {
    const inviter = await env.DB.prepare(
      "SELECT user_id FROM users WHERE user_id = ?"
    ).bind(referrer).first();

    if (inviter) {
      await env.DB.prepare(`
        INSERT OR IGNORE INTO referrals (inviter_id, invited_id)
        VALUES (?, ?)
      `).bind(referrer, id).run();

      await env.DB.prepare(
        "UPDATE users SET referred_by = ? WHERE user_id = ?"
      ).bind(referrer, id).run();
    }
  }

  return true;
}

export default {
  async fetch(request, env) {
    if (request.method === "GET") {
      return new Response("ONYX BOT IS RUNNING 🖤");
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    if (
      request.headers.get("X-Telegram-Bot-Api-Secret-Token") !==
      env.WEBHOOK_SECRET
    ) {
      return new Response("Unauthorized", { status: 401 });
    }

    try {
      const update = await request.json();

      // أزرار لوحة الإدارة
      if (update.callback_query) {
        const q = update.callback_query;
        const userId = String(q.from.id);
        const chatId = q.message.chat.id;

        await telegram(env, "answerCallbackQuery", {
          callback_query_id: q.id
        });

        if (userId !== String(env.ADMIN_ID)) {
          return new Response("OK");
        }

        if (q.data === "players") {
          const result = await env.DB.prepare(`
            SELECT user_id, first_name, username
            FROM users
            ORDER BY joined_at DESC
            LIMIT 10
          `).all();

          let output = "👥 آخر 10 لاعبين مسجلين:\n\n";

          for (const p of result.results || []) {
            output += `👤 ${p.first_name || "بدون اسم"}\n🆔 ${p.user_id}\n`;
            output += `Username: ${p.username || "غير متوفر"}\n\n`;
          }

          if (!result.results?.length) {
            output += "لا يوجد لاعبون.";
          }

          await send(env, chatId, output, {
            inline_keyboard: [
              [{ text: "🔄 تحديث القائمة", callback_data: "players" }],
              [{ text: "⬅️ رجوع", callback_data: "home" }]
            ]
          });
        }

        if (q.data === "stats") {
          const users = await env.DB.prepare(
            "SELECT COUNT(*) AS total FROM users"
          ).first();

          const refs = await env.DB.prepare(
            "SELECT COUNT(*) AS total FROM referrals"
          ).first();

          const pending = await env.DB.prepare(
            "SELECT COUNT(*) AS total FROM transactions WHERE status = 'pending'"
          ).first();

          await send(
            env,
            chatId,
            `📊 إحصائيات ONYX\n\n👥 اللاعبين: ${users.total}\n🔗 الإحالات: ${refs.total}\n⏳ الطلبات المعلقة: ${pending.total}`,
            {
              inline_keyboard: [
                [{ text: "🔄 تحديث", callback_data: "stats" }],
                [{ text: "⬅️ رجوع", callback_data: "home" }]
              ]
            }
          );
        }

        if (q.data === "pending") {
          const result = await env.DB.prepare(`
            SELECT id, user_id, type, amount, created_at
            FROM transactions
            WHERE status = 'pending'
            ORDER BY id DESC
            LIMIT 10
          `).all();

          let output = "💳 الطلبات المعلقة:\n\n";

          for (const item of result.results || []) {
            output += `#${item.id}\nاللاعب: ${item.user_id}\nالنوع: ${item.type}\nالمبلغ: ${item.amount ?? "غير محدد"}\n\n`;
          }

          if (!result.results?.length) {
            output += "لا توجد طلبات معلقة.";
          }

          await send(env, chatId, output, {
            inline_keyboard: [
              [{ text: "🔄 تحديث", callback_data: "pending" }],
              [{ text: "⬅️ رجوع", callback_data: "home" }]
            ]
          });
        }

        if (q.data === "home") {
          await adminMenu(env, chatId);
        }

        return new Response("OK");
      }

      const message = update.message;
      if (!message?.text) return new Response("OK");

      const chatId = message.chat.id;
      const user = message.from;
      const userId = String(user.id);
      const text = message.text.trim();

      if (text.startsWith("/start")) {
        const payload = text.split(/\s+/)[1] || "";
        const referrer = payload.startsWith("ref_")
          ? payload.slice(4)
          : null;

        await registerUser(env, user, referrer);

        await send(
          env,
          chatId,
          `أهلاً وسهلاً ${user.first_name || ""} في ONYX 🖤\n\nاختر الخدمة التي تريدها من القائمة:`
        );

        return new Response("OK");
      }

      if (text === "/admin" && userId === String(env.ADMIN_ID)) {
        await adminMenu(env, chatId);
        return new Response("OK");
      }

      if (text.startsWith("/player ") && userId === String(env.ADMIN_ID)) {
        const target = text.split(/\s+/)[1];

        const player = await env.DB.prepare(`
          SELECT user_id, first_name, username, referred_by, joined_at
          FROM users WHERE user_id = ?
        `).bind(target).first();

        if (!player) {
          await send(env, chatId, "لم يتم العثور على هذا اللاعب.");
        } else {
          const refs = await env.DB.prepare(
            "SELECT COUNT(*) AS total FROM referrals WHERE inviter_id = ?"
          ).bind(target).first();

          await send(
            env,
            chatId,
            `👤 بيانات اللاعب\n\nالاسم: ${player.first_name}\nID: ${player.user_id}\nUsername: ${player.username || "غير متوفر"}\nدعاه: ${player.referred_by || "لا يوجد"}\nالإحالات: ${refs.total}\nتاريخ التسجيل: ${player.joined_at}`
          );
        }

        return new Response("OK");
      }

      const replies = {
        "💳 شحن رصيد": "💳 خدمة الشحن قيد التجهيز. لا ترسل أي أموال قبل تأكيد الإدارة.",
        "💸 سحب رصيد": "💸 خدمة السحب قيد التجهيز.",
        "🎁 كود هدية": "🎁 أكواد الهدايا غير مفعلة حالياً.",
        "📜 سجل العمليات": "📜 لا توجد عمليات مسجلة حالياً.",
        "🎮 ألعاب iChancy": "🎮 قسم الألعاب قيد التجهيز.",
        "🎡 عجلة الحظ": "🎡 عجلة الحظ قريباً.",
        "🏆 الجاكبوت": "🏆 الجاكبوت قريباً.",
        "🎁 البونصات والعروض": "🎁 تابع إعلانات ONYX لمعرفة العروض.",
        "📚 الشروحات": "📚 الشروحات قريباً.",
        "📲 تطبيق iChancy": "📲 روابط التطبيق الرسمية قريباً.",
        "🛡 تطبيق VPN": "🛡 إرشادات الاتصال قريباً.",
        "🎁 إهداء رصيد": "🎁 خدمة إهداء الرصيد قيد التجهيز.",
        "📩 رسالة للإدارة": "📩 استقبال الرسائل قيد التجهيز.",
        "📞 تواصل معنا": "📞 تواصل مع إدارة ONYX عبر قناة الدعم الرسمية.",
        "📋 الشروط والأحكام": "📋 الشروط والأحكام ستُنشر قبل إطلاق الخدمات."
      };

      if (text === "👥 نظام الإحالات") {
        const count = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM referrals WHERE inviter_id = ?"
        ).bind(userId).first();

        await send(
          env,
          chatId,
          `👥 نظام الإحالات ONYX\n\n🔗 رابط دعوتك:\nhttps://t.me/${env.BOT_USERNAME}?start=ref_${userId}\n\n👤 عدد دعوتك: ${count.total}`
        );
      } else {
        await send(env, chatId, replies[text] || " بطيزك حط رسالتك 🖤");
      }

    return new Response("OK");
    } } catch (error) {
  console.error("ONYX ERROR:", error.stack || error.message || error);
  return new Response("Internal Server Error", { status: 500 });
}
    }
  }
};
