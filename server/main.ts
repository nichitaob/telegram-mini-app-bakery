import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";

import { linePrice, pickupSlots, type Line } from "../src/cart.ts";
import { itemById, shop } from "../src/menu.ts";
import { verifyInitData, type TgUser } from "./initData.ts";

const env = process.env;
const TOKEN = env.BOT_TOKEN;
const DEMO = !TOKEN;
const hookSecret = randomBytes(24).toString("hex");

mkdirSync("data", { recursive: true });
const db = new DatabaseSync("data/orders.db");
db.exec(`create table if not exists orders (
  id integer primary key, tg_id integer not null, name text not null, lines text not null,
  total integer not null, pickup text not null, comment text, status text not null default 'new',
  created_at text not null default (datetime('now')))`);

async function tg(method: string, body: unknown) {
  if (DEMO) return console.log(`[demo] ${method}`, JSON.stringify(body).slice(0, 200));
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) console.error(`telegram ${method}: ${r.status} ${await r.text()}`);
  return r.ok ? r.json() : null;
}

const chisinauNow = () => {
  if (DEMO && /^\d\d:\d\d$/.test(env.DEMO_TIME ?? "")) return Number(env.DEMO_TIME!.slice(0, 2)) * 60 + Number(env.DEMO_TIME!.slice(3));
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Chisinau", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  return Number(p.slice(0, 2)) * 60 + Number(p.slice(3));
};

const app = new Hono();

app.post("/api/order", async (c) => {
  const body = await c.req.json().catch(() => null) as { initData?: string; lines?: Line[]; pickup?: string; comment?: string; lang?: string } | null;
  if (!body) return c.json({ error: "bad json" }, 400);

  const user: TgUser | null = DEMO && body.initData === "demo"
    ? { id: 0, first_name: "Demo" }
    : verifyInitData(body.initData ?? "", TOKEN ?? "");
  if (!user) return c.json({ error: "not from telegram" }, 401);

  // rebuild the order from our own menu: quantities and option ids are all we take from the client
  const lines = (Array.isArray(body.lines) ? body.lines : []).slice(0, 30).filter((l) => {
    const item = itemById(l.itemId);
    return item && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 20 && (!l.optionId || item.options?.some((o) => o.id === l.optionId));
  });
  if (!lines.length) return c.json({ error: "empty order" }, 400);
  if (!pickupSlots(chisinauNow()).includes(body.pickup ?? "")) return c.json({ error: "pickup time is no longer available" }, 409);

  const total = lines.reduce((s, l) => s + linePrice(l), 0);
  const comment = (body.comment ?? "").slice(0, 200);
  const res = db.prepare("insert into orders (tg_id, name, lines, total, pickup, comment) values (?, ?, ?, ?, ?, ?)")
    .run(user.id, user.first_name, JSON.stringify(lines), total, body.pickup!, comment);
  const id = Number(res.lastInsertRowid);

  const text = lines.map((l) => {
    const item = itemById(l.itemId)!;
    const opt = item.options?.find((o) => o.id === l.optionId);
    return `${l.qty} × ${item.name.ro}${opt ? ` (${opt.name.ro})` : ""}`; // the staff read Romanian
  }).join("\n");

  await tg("sendMessage", {
    chat_id: env.STAFF_CHAT_ID,
    text: `Comanda #${id}, ridicare la ${body.pickup}\n${user.first_name}${user.username ? ` @${user.username}` : ""}\n\n${text}\n\nTotal: ${total} lei${comment ? `\nNotă: ${comment}` : ""}`,
    reply_markup: { inline_keyboard: [[{ text: "Gata de ridicat", callback_data: `ready:${id}` }]] },
  });
  if (user.id) {
    await tg("sendMessage", {
      chat_id: user.id,
      text: body.lang === "en"
        ? `Order #${id} received. See you at ${body.pickup}, ${shop.address}. Pay ${total} lei at pickup.`
        : `Comanda #${id} e primită. Te așteptăm la ${body.pickup}, ${shop.address}. Plata la ridicare, ${total} lei.`,
    });
  }
  return c.json({ id, total, pickup: body.pickup });
});

// staff presses "ready" under the order in their chat → the client gets a message
app.post("/tg/webhook", async (c) => {
  if (c.req.header("X-Telegram-Bot-Api-Secret-Token") !== hookSecret) return c.text("no", 403);
  const update = await c.req.json();
  const cq = update.callback_query;
  const m = /^ready:(\d+)$/.exec(cq?.data ?? "");
  if (m) {
    const order = db.prepare("select id, tg_id, status from orders where id = ?").get(Number(m[1])) as { id: number; tg_id: number; status: string } | undefined;
    if (order && order.status === "new") {
      db.prepare("update orders set status = 'ready' where id = ?").run(order.id);
      await tg("sendMessage", { chat_id: order.tg_id, text: `Comanda #${order.id} e gata, te așteaptă caldă la tejghea.` });
      await tg("editMessageReplyMarkup", { chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [[{ text: "✓ anunțat", callback_data: "noop" }]] } });
    }
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
  } else if (update.message?.text === "/start") {
    await tg("sendMessage", {
      chat_id: update.message.chat.id,
      text: `Bună! Aici comanzi la ${shop.name} și ridici fără coadă.`,
      reply_markup: { inline_keyboard: [[{ text: "Deschide meniul", web_app: { url: env.WEBAPP_URL } }]] },
    });
  }
  return c.text("ok");
});

app.use("/*", serveStatic({ root: "./dist" }));

const port = Number(env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, async () => {
  console.log(`listening on :${port}${DEMO ? " (demo mode: no BOT_TOKEN, messages are only logged)" : ""}`);
  if (!DEMO && env.WEBAPP_URL) {
    await tg("setWebhook", { url: `${env.WEBAPP_URL}/tg/webhook`, secret_token: hookSecret, allowed_updates: ["message", "callback_query"] });
    await tg("setChatMenuButton", { menu_button: { type: "web_app", text: "Meniu", web_app: { url: env.WEBAPP_URL } } });
  }
});
