
export default {
  async fetch(request, env) {
    if (request.method === "GET") {
      return new Response("ONYX BOT IS RUNNING 🖤");
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");

    if (secret !== env.WEBHOOK_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    try {
      const update = await request.json();
      const message = update.message;

      if (message?.text) {
        let reply = "أهلاً بك في ONYX 🖤";

        if (message.text === "/start") {
          reply =
            "أهلاً وسهلاً بك في ONYX 🖤\n\n" +
            "نورت البوت!\n" +
            "سيتم إطلاق خدماتنا قريباً.";
        }

        await fetch(
          `https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              chat_id: message.chat.id,
              text: reply
            })
          }
        );
      }

      return new Response("OK");
    } catch (error) {
      return new Response("Internal Server Error", { status: 500 });
    }
  }
};
