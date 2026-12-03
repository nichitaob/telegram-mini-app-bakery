# Order-ahead Mini App for a bakery

**Live demo:** https://nichitaob.github.io/telegram-mini-app-bakery/ (opens in a normal browser; inside Telegram it uses the native buttons)

A Telegram Mini App where customers order bread, pastries and coffee for pickup, and a small server
that checks every order, recalculates it and passes it to the bakery's staff chat.

| Menu | Size | Cart | Done |
|---|---|---|---|
| ![](docs/menu.png) | ![](docs/sheet.png) | ![](docs/cart.png) | ![](docs/done.png) |

## Customer side

- Menu by category with a sticky tab bar that follows the scroll; "usually sold out by 11:00" notes.
- Coffee sizes in a bottom sheet; quantities with a stepper; the cart survives closing the app.
- Pickup times every 15 minutes, from now plus preparation time until closing.
- English and Romanian, from the Telegram language, with a switch in the header.
- Telegram's own bottom button ("Cart · 3 items · 106 lei", then "Order · 150 lei"), back button,
  haptic feedback, and the user's Telegram colour theme, light or dark.
- After ordering: a confirmation in the chat, and a second message when the order is ready.

## Bakery side

- Each order arrives in the staff chat with a **Ready for pickup** button; pressing it tells the customer.
- The server **verifies Telegram's signature** on `initData` (HMAC-SHA256 with the bot token, plus an age
  limit), so nobody can place orders in someone else's name.
- **Prices are never taken from the browser.** The server rebuilds the order from its own menu and
  checks that the pickup time is still open.
- Orders are kept in SQLite (`node:sqlite`, no native modules).

## Run

Node 24+.

```
npm install
npm run build
npm run server          # http://localhost:3000
```

Without `BOT_TOKEN` it runs in demo mode: the app works in a normal browser, orders are saved and the
Telegram messages are printed to the console. `http://localhost:3000/?t=10:05` with `DEMO_TIME=10:05`
pretends it's morning.

For Telegram: create a bot with @BotFather, put the server behind HTTPS (Telegram requires it), set
`BOT_TOKEN`, `STAFF_CHAT_ID` and `WEBAPP_URL` (see `.env.example`). On start the server sets the webhook
and the bot's menu button.

Development: `npm run dev` (Vite, proxies `/api` to the server), `npm test`, `npm run typecheck`.

## Layout

```
src/menu.ts         menu and opening hours, shared by app and server
src/cart.ts         cart reducer, totals, pickup slots
src/telegram.ts     WebApp SDK wrapper with a browser fallback
src/App.tsx         screens: menu, options sheet, cart, confirmation
server/main.ts      Hono: /api/order, Telegram webhook, static files
server/initData.ts  initData signature check
```
