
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

async function send(env, chatId, text, keyboard = KEYBOARD) {
  return fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      reply_markup: keyboard
    })
  });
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
      const userId = message.from.id;
      const name = message.from.first_name || "صديقنا";
      const text = message.text.trim();

      if (text.startsWith("/start")) {
        const payload = text.split(" ")[1] || "";
        if (payload.startsWith("ref_")) {
          // تسجيل الإحالة سيُضاف مع قاعدة البيانات.
        }

        await send(
          env,
          chatId,
          `أهلاً وسهلاً ${name} في ONYX 🖤\n\nمنصة الأناقة والخدمات الرقمية.\nاختر الخدمة التي تريدها من القائمة:`
        );
      } else if (text === "/admin" && String(userId) === String(env.ADMIN_ID)) {
        await send(
          env,
          chatId,
          "🛠 لوحة إدارة ONYX\n\nالإصدار الأولي جاهز. إدارة الطلبات وقاعدة بيانات اللاعبين ستُربط بالمرحلة التالية.",
          {
            keyboard: [
              ["📊 إحصائيات البوت"],
              ["📨 إرسال إشعار"],
              ["⬅️ القائمة الرئيسية"]
            ],
            resize_keyboard: true
          }
        );
      } else {
        const replies = {
          "💳 شحن رصيد":
            "💳 طلب شحن رصيد\n\nهذه الخدمة قيد التجهيز. لا ترسل أي أموال قبل تأكيد الإدارة.",
          "💸 سحب رصيد":
            "💸 طلب سحب رصيد\n\nخدمة السحب قيد التجهيز والتحقق من التكامل الرسمي.",
          "👥 نظام الإحالات":
            `👥 نظام الإحالات\n\nرابط دعوتك:\nhttps://t.me/${env.BOT_USERNAME}?start=ref_${userId}\n\nسيتم تفعيل احتساب الدعوات بعد ربط قاعدة البيانات.`,
          "🎁 كود هدية":
            "🎁 أرسل كود الهدية برسالة منفصلة.",
          "📜 سجل العمليات":
            "📜 لا توجد عمليات مسجلة حالياً.",
          "🎮 ألعاب iChancy":
            "🎮 قسم ألعاب iChancy قيد التجهيز.",
          "🎡 عجلة الحظ":
            "🎡 عجلة الحظ ستتوفر قريباً.",
          "🏆 الجاكبوت":
            "🏆 قسم الجاكبوت قيد التجهيز.",
          "🎁 البونصات والعروض":
            "🎁 تابع إعلانات ONYX لمعرفة العروض المتاحة.",
          "📚 الشروحات":
            "📚 سيتم نشر شروحات الاستخدام هنا قريباً.",
          "📲 تطبيق iChancy":
            "📲 روابط التطبيق الرسمية ستُضاف هنا.",
          "🛡 تطبيق VPN":
            "🛡 إرشادات الاتصال الآمن ستُضاف هنا.",
          "🎁 إهداء رصيد":
            "🎁 خدمة إهداء الرصيد قيد التجهيز.",
          "📩 رسالة للإدارة":
            "📩 اكتب رسالتك في رسالة جديدة وسنجهز استقبالها للإدارة في المرحلة القادمة.",
          "📞 تواصل معنا":
            "📞 للتواصل مع إدارة ONYX، راسلنا عبر قناة الدعم الرسمية.",
          "📋 الشروط والأحكام":
            "📋 شروط وأحكام ONYX ستُنشر قبل إطلاق الخدمات."
        };

        if (text === "⬅️ القائمة الرئيسية") {
          await send(env, chatId, "أهلاً بك مجدداً في ONYX 🖤");
        } else if (text.startsWith("/start")) {
          await send(env, chatId, "أهلاً بك في ONYX 🖤");
        } else if (text.startsWith("🎁") && text !== "🎁 البونصات والعروض" && text !== "🎁 إهداء رصيد") {
          await send(env, chatId, "🎁 لم يتم تفعيل أكواد الهدايا بعد.");
        } else {
          await send(env, chatId, replies[text] || "وصلتنا رسالتك 🖤");
        }
      }

      return new Response("OK");
    } catch (error) {
      return new Response("Internal Server Error", { status: 500 });
    }
  }
};
