export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("ONYX BOT IS RUNNING 🖤");
    }

    try {
      const data = await request.json();

      if (data.message?.text) {
        const chatId = data.message.chat.id;
        const text = data.message.text;

        let reply = "أهلاً بك في ONYX 🖤";

        if (text === "/start") {
          reply = "أهلاً بك في ONYX 🖤\n\nمرحباً بك!";
        }

        await fetch(
          `https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: chatId,
              text: reply
            })
          }
        );
      }

      return new Response("OK");
    } catch {
      return new Response("ERROR", { status: 500 });
    }
  }
};
