# ASTRO SHOP — Vercel starter
A responsive HTML/CSS/vanilla-JS storefront with a Vercel Node.js API, Neon Postgres storage, BDT/USD product prices and Telegram order notifications.

## Setup
1. Create a Neon Postgres database and run `database/schema.sql` in its SQL editor.
2. Import this folder as a project in Vercel (Framework Preset: Other).
3. Add Vercel Environment Variables:
   - `DATABASE_URL`
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
   - `ADMIN_PASSWORD`
   - `ADMIN_SESSION_SECRET` (32+ random characters)
   - optional `DELIVERY_FEE_BDT` (default 80), `DELIVERY_FEE_USD` (default 0.75)
4. Redeploy after adding variables.
5. Check `https://YOUR-DOMAIN/api/health`.

## Telegram safety
If the bot token was pasted into any chat, public repository, or frontend file, revoke it using @BotFather and create a new token. Put the replacement only in Vercel Environment Variables. Never commit `.env`.

## Admin API
Login: `POST /api/admin/login` JSON `{ "password": "..." }`.
After login, use `GET /api/admin/products`, `POST /api/admin/products` (name, description, category, image_url, price_bdt, price_usd, stock), and `GET /api/admin/orders`. Update order status with `PATCH /api/admin/orders` JSON `{ "id": "...", "status": "confirmed" }`.
This starter includes protected admin APIs, not a finished admin dashboard UI.

## Currency and payments
Each product has separate BDT and USD prices. Set both when creating products; the site does not guess a live exchange rate. USD delivery defaults to $0.75. bKash/Nagad are payment method labels only; no money is collected or verified online. Integrate an official payment gateway before accepting prepaid payments.

## Before taking real orders
Add rate limiting and bot protection, CSRF/origin checks for admin, idempotency keys, transactional stock reservation, product edit/delete UI, order management UI, tracking, privacy/refund policies and real contact details. Test the full order flow in a private Telegram chat first. This is a starter implementation and has not undergone a security audit.

## Local development
`npm install`, then `npx vercel dev`. Configure local variables in `.env.local` (never commit it).
