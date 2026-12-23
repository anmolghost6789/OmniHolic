# OMNIHOLIC (`Omniholic.com`)

A full-stack, responsive, database-connected digital software & developer marketplace built with **Next.js App Router (16)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Supabase PostgreSQL** migrations + local relational **SQLite** engine, **Razorpay** payment architecture, **Telegram Bot** private admin alerting, **Resend** transactional email outbox, encrypted digital fulfilment vault, BYOK **AI API Marketplace**, **20-module Admin Console**, and **Omniholic AI Support** (English & Hindi + RAG Knowledge Base).

> **Compliance Notice:** OMNIHOLIC (`Omniholic.com`) operates as an independent digital product seller. All listings map to authorized reseller agreements, official prepaid vouchers, legitimate retail keys, or BYOK/approved API integrations. Zero shared logins, fake education licenses, fabricated reviews, or fake sales metrics exist in this codebase.

---

## 1. Quick Start (Local Development)

```bash
npm install
cp .env.example .env.local
```

Set `APP_SESSION_SECRET` and `LICENSE_ENCRYPTION_KEY` (32+ random characters each), and optionally set `ENABLE_TEST_PAYMENT_SIMULATOR=true` for end-to-end local checkout testing without live Razorpay credentials.

Initialize the local relational SQLite database (`.data/everest.sqlite`) with categories, products, variants, RBAC roles/permissions, and bilingual Knowledge Base documents:

```bash
npm run db:seed
```

Create your first `super_admin` account:

```bash
# PowerShell example
$env:ADMIN_SETUP_EMAIL="admin@yourdomain.com"
$env:ADMIN_SETUP_PASSWORD="StrongPassword123!"
npm run db:create-admin
```

Start the dev server:

```bash
npm run dev
```

Visit:
- Storefront: `http://localhost:3000`
- Marketplace: `http://localhost:3000/shop`
- API Marketplace: `http://localhost:3000/api-marketplace`
- Customer Portal: `http://localhost:3000/account`
- Admin Console: `http://localhost:3000/admin/login` (enable TOTP MFA under **Team and Roles**)

---

### Google customer sign-in

Create a Web application OAuth client in Google Cloud. Register the exact redirect URI
`http://localhost:3000/api/auth/google` for development and `https://YOUR-DOMAIN/api/auth/google` for production.
Set `NEXT_PUBLIC_SITE_URL` to the matching site origin and add `GOOGLE_CLIENT_ID` and
`GOOGLE_CLIENT_SECRET` to the server environment. Restart locally or rebuild the deployment.
Keep the client secret out of public variables. Existing customers sign in with their password
and select **Profile & Referral → Link Google account** before using Google. The SQLite
runtime stores the Google subject in `google_identities`. Admin authentication is unchanged.

## 2. Database Schema & Supabase PostgreSQL Migrations

Production PostgreSQL migrations are located in `supabase/migrations/`:

1. `supabase/migrations/0001_initial_schema.sql` — 35+ relational tables (`users`, `admin_users`, `roles`, `permissions`, `role_permissions`, `authorized_suppliers`, `categories`, `products`, `product_variants`, `prices`, `exchange_rates`, `inventory`, `inventory_movements`, `license_records`, `coupons`, `cart_items`, `orders`, `order_items`, `coupon_redemptions`, `payments`, `payment_webhook_events`, `refunds`, `digital_deliveries`, `api_products`, `api_keys`, `api_usage`, `wishlists`, `availability_alerts`, `newsletter_subscribers`, `reviews`, `loyalty_transactions`, `referrals`, `bundles`, `bundle_items`, `support_tickets`, `ticket_messages`, `notifications`, `audit_logs`, `store_settings`, `payment_settings`, `telegram_settings`, `email_settings`, `email_outbox`, `telegram_alerts`).
2. `supabase/migrations/0002_ai_support_rag.sql` — `kb_documents`, `kb_chunks` (with `pgvector` embeddings), `chat_sessions`, `chat_messages`, `ai_settings`, `response_templates`, and `match_kb_chunks()` RPC.
3. `supabase/migrations/0003_rls_and_functions.sql` — Row Level Security policies locking down license vaults, orders, chats, and audit logs, plus atomic `deduct_order_inventory_atomic()`.
4. `supabase/seed.sql` — RBAC roles, permissions, store settings, and the 10 core categories.

Apply in Supabase SQL Editor or via Supabase CLI:
```bash
supabase db push
```

> **Local vs Production Database:** When `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are unset, the runtime uses Node 24's built-in relational `node:sqlite` database (`.data/everest.sqlite`) mirroring the same relational schema, constraints, and transactions so the entire application runs and persists locally out of the box.

---

## 3. Payment Setup (Razorpay)

1. Obtain Merchant Test/Live credentials from your approved Razorpay dashboard.
2. Set server-side env vars:
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
   - `RAZORPAY_WEBHOOK_SECRET`
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID` (public key ID only — **never** expose the secret)
3. Configure Razorpay webhook URL to `https://yourdomain.com/api/webhooks/razorpay` subscribed to `payment.captured` and `payment.failed`.
4. **USD Processing:** If your Razorpay merchant account is only approved for INR, USD display orders are transparently converted at the saved exchange rate and charged in INR with clear disclosure before payment.
5. **Security:** Orders are never marked paid from browser redirects; server-side HMAC-SHA256 verification and webhook idempotency (`payment_webhook_events`) enforce single delivery.

---

## 4. Telegram Private Admin Bot Setup

1. Create a bot via `@BotFather` and copy the token to `TELEGRAM_BOT_TOKEN`.
2. Add the bot to your private admin group/chat and set `TELEGRAM_ADMIN_CHAT_ID`.
3. Set `TELEGRAM_ALLOWED_ADMIN_IDS` (comma-separated numeric Telegram user IDs allowed to run `/status` or `/summary`).
4. Generate a random `TELEGRAM_WEBHOOK_SECRET` and register `https://yourdomain.com/api/webhooks/telegram` using Telegram's `setWebhook` API with `secret_token`.
5. Minimal non-sensitive metadata is sent (never passwords, OTPs, license keys, or API secrets).
6. For any future checkout occurring *inside* a Telegram Mini App/bot, follow Telegram Stars requirements.

---

## 5. Transactional Email & AI Support LLM Setup

- **Resend Email:** Set `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`. When unconfigured, rendered HTML emails are logged inside `email_outbox` and visible in Admin → **Email Settings**.
- **Omniholic AI Support Agent (Module 24):** Set `AI_PROVIDER` (`openai`, `gemini`, or `anthropic`) plus the corresponding API key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY`). Even without an external LLM key, the agent runs live permission-checked backend tool lookups (`get_customer_orders`, `get_order_status`, `get_payment_status`, `get_delivery_status`, `get_product_details`, `get_product_availability`, `get_subscription_expiry`, `create_support_ticket`, `get_support_ticket_status`, `escalate_to_human`) grounded in the Knowledge Base RAG chunks in both English and Hindi.

---

## 6. Verification & Deployment (Vercel)

```bash
npm run typecheck
npm run test
npm run build
```

Deploy to Vercel:
1. Push repository to GitHub/GitLab.
2. Import into Vercel and configure all environment variables from `.env.example`.
3. Run Supabase migrations (`0001`, `0002`, `0003`) and `seed.sql` on your Supabase project.
4. Set `ENABLE_TEST_PAYMENT_SIMULATOR=false` in production.
5. Verify live Razorpay webhook signature verification, Telegram test ping from `/admin`, and enable TOTP MFA on every administrator account.


