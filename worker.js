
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

async function send(env, chatId, message, keyboard = KEYBOARD) {
  return fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: message,
      reply_markup: keyboard
    })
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

        const isNew = await registerUser(env, user, referrer);

        let welcome = `أهلاً وسهلاً ${user.first_name || ""} في ONYX 🖤\n\nاختر الخدمة التي تريدها من القائمة.`;

        if (isNew && referrer && referrer !== userId) {
          welcome += "\n\nتم تسجيل دخولك عبر رابط دعوة.";
        }

        await send(env, chatId, welcome);
        return new Response("OK");
      }

      if (text === "/admin" && userId === String(env.ADMIN_ID)) {
        const users = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM users"
        ).first();

        const referrals = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM referrals"
        ).first();

        const pending = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM transactions WHERE status = 'pending'"
        ).first();

        await send(
          env,
          chatId,
          `🛠 لوحة إدارة ONYX\n\n👥 عدد اللاعبين: ${users.total}\n🔗 عدد الإحالات: ${referrals.total}\n⏳ الطلبات المعلقة: ${pending.total}`
        );
        return new Response("OK");
      }

      const replies = {
        "💳 شحن رصيد": "💳 خدمة الشحن قيد التجهيز. لا ترسل أي أموال قبل تأكيد الإدارة.",
        "💸 سحب رصيد": "💸 خدمة السحب قيد التجهيز والتحقق.",
        "🎁 كود هدية": "🎁 أرسل كود الهدية برسالة منفصلة.",
        "📜 سجل العمليات": "📜 لا توجد عمليات مسجلة حالياً.",
        "🎮 ألعاب iChancy": "🎮 قسم الألعاب قيد التجهيز.",
        "🎡 عجلة الحظ": "🎡 عجلة الحظ قريباً.",
        "🏆 الجاكبوت": "🏆 الجاكبوت قريباً.",
        "🎁 البونصات والعروض": "🎁 تابع إعلانات ONYX لمعرفة العروض.",
        "📚 الشروحات": "📚 الشروحات قريباً.",
        "📲 تطبيق iChancy": "📲 روابط التطبيق الرسمية قريباً.",
        "🛡 تطبيق VPN": "🛡 إرشادات الاتصال قريباً.",
        "🎁 إهداء رصيد": "🎁 خدمة إهداء الرصيد قيد التجهيز.",
        "📩 رسالة للإدارة": "📩 سيتم تفعيل استقبال الرسائل قريباً.",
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
          `👥 نظام الإحالات ONYX\n\n🔗 رابط دعوتك:\nhttps://t.me/${env.BOT_USERNAME}?start=ref_${userId}\n\n👤 عدد الأشخاص الذين دعوتهم: ${count.total}`
        );
      } else if (text.startsWith("🎁") && text !== "🎁 البونصات والعروض" && text !== "🎁 إهداء رصيد") {
        await send(env, chatId, "🎁 لم يتم تفعيل أكواد الهدايا بعد.");
      } else {
        await send(env, chatId, replies[text] || "وصلتنا رسالتك 🖤");
      }

      return new Response("OK");
    } catch (error) {
      return new Response("Internal Server Error", { status: 500 });
    }
  }
};
