# DDS Expo AI (`ddsexpoai.ai`)

DDS Expo AI is a Fiverr-style marketplace for local businesses, with delivery tracking like a shopping app. There are only two kinds of accounts — **customers** and **freelancers** — plus the **admin portal** for the DDS team.

- **Customers** order flyers, social media marketing, branding, reels and video, ads and lead generation, or websites. They can simply **speak in their own language** (Telugu, Hindi, English, Tamil, Kannada, Malayalam): Gemini fills the order form and the page reads it back aloud. DDS packages (from the DDS price sheet) are promoted across the site.
- Each order is **matched automatically** to a DDS-verified freelancer, and the customer **tracks it step by step** — placed, freelancer found, accepted, work in progress, delivered — with a promised delivery date, live updates, protected chat, free changes, and an **“I received it”** confirmation before rating.
- **Freelancers** upload a masked Aadhaar (front and back) and a selfie. The DDS team checks them in the admin **Verification queue**, can call or WhatsApp them, schedule an interview and approve or ask for changes. Only verified freelancers get orders.
- The **admin portal** shows every order, every customer and every freelancer, and lets the team assign orders, confirm prices, post updates, resolve problems and edit packages.

Built with React 19, Vite 8, TypeScript, Tailwind CSS v4, Express, Socket.IO, SQLite (`node:sqlite`) and the Google Gen AI SDK.

---

## 1. Requirements

- **Node.js 22.5 or newer** (needed for the built-in SQLite module). Check with `node -v`.
- A **Gemini API key** for voice ordering. Get one at <https://aistudio.google.com/apikey>. Without a key the site still runs and customers order by tapping the options.

---

## 2. Quick start (local testing)

```bash
npm install          # install dependencies
npm run setup        # creates .env with fresh security secrets
```

Open `.env` and fill in:

- `GEMINI_API_KEY` — your Gemini key,
- `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` — **the one admin account** (password 12+ characters),
- `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and (recommended) `SUPABASE_DB_URL` — see **SUPABASE_SETUP.md**.

Then:

```bash
npm run dev          # starts the site at http://localhost:3000
```

The first lines in the terminal say what is connected (Supabase logins, files and tables; the admin account).
Sign in at `/admin/login` with the admin from `.env`; you will be asked to choose a new password.
Add more admins, customers or freelancers from the admin portal (**All accounts → Add admin**, **Customers → Add
customer**, **Freelancers → Add freelancer**); each gets a temporary password shown once.
Freelancers can also sign up themselves and are approved in **Verification**.

There are **no demo accounts** any more. If you ever want the old public test logins on your own computer, set
`CREATE_TEST_LOGINS="true"` (never on a live site) — see DEMO_LOGINS.md.

### How ordering works

1. The customer speaks (or taps) what they need. When they pause, the site asks "anything else?" in their language;
   saying "that's all / అంతే / बस" or staying quiet finishes. It reads back what it understood and asks
   "Is this what you need?". **Yes** fills and highlights the matching choices and DDS package.
2. They add their name, mobile, business name (and optionally WhatsApp, city, best time to call) and place the order.
   **No account and no payment are needed. No prices are shown anywhere.** Guests get a private tracking link.
3. The DDS team calls them (admin portal → Orders), agrees the details and the price, and taps
   **Confirmed — start the work**. Only then is a verified freelancer matched.

### Testing the production build on your laptop

```bash
npm run build
npm start            # production mode at http://localhost:3000
```

In production mode the demo accounts are blocked. To test them with `npm start` on your own machine only, set `ALLOW_DEMO_ACCOUNTS="true"` in `.env` (the server prints a warning while it is on).

---

## 3. Commands

| Command | What it does |
| --- | --- |
| `npm run setup` | Creates `.env` from `.env.example` with new random secrets (never overwrites an existing `.env`). |
| `npm run dev` | Development server with hot reload (Express + Vite) on `PORT` (default 3000). |
| `npm run build` | Builds the frontend into `dist/`. |
| `npm start` | Runs the production server (`NODE_ENV=production`), serving `dist/`. Run `npm run build` first. |
| `npm run check` | Tests the database, Supabase (logins and files) and Gemini (text and voice) and says what to fix. |
| `npm run db:push` | Creates/checks the Supabase tables and copies every record now; prints the row counts. |
| `npm run reset-data` | **Clean start**: deletes all accounts, orders, files and logs here and in Supabase, then creates the one admin from `.env`. Asks for confirmation. |
| `npm run seed:demo` | Creates the public test logins (local testing only; refuses to run in production). |
| `npm run seed:demo -- --remove` | Deletes the test logins, their orders and verification records. (The server also removes them at start-up unless `CREATE_TEST_LOGINS="true"`.) |
| `npm run typecheck` | TypeScript check for frontend and backend (should report 0 errors). |
| `npm run clean` | Deletes `dist/`. |

---

## 4. Environment variables (`.env`)

| Variable | Needed | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | For voice ordering | Speech-to-form for customers (server-side only, never sent to the browser). Put it in `.env`, never in `.env.example`. |
| `AI_MODEL` | Optional | Model that listens to the voice note and fills the order form in one step. Default `gemini-4-hydrogen`. |
| `AI_FALLBACK_MODEL` | Optional | Used automatically when `AI_MODEL` is busy (503), slow, or unavailable for your key. Default `gemini-3.8-flash`. |
| `AI_TIMEOUT` | Optional | Milliseconds per AI request. Default `90000`. |
| `PORT` | Optional | Server port. Default `3000`. |
| `APP_URL` / `CANONICAL_URL` | Production | Public site address, used in links and QR codes. |
| `JWT_SECRET`, `REFRESH_SECRET`, `FILE_SIGNING_SECRET` | **Required in production** | Session and file-link signing (min 16 characters). `npm run setup` generates them. |
| `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD` | **Required** | The one admin, created at start-up when there is no admin yet (password min 12 characters). That admin must change the password at first sign-in. |
| `ALLOW_DEMO_ACCOUNTS` | Local testing only | `"true"` lets test logins sign in under `npm start`. Never enable on a live server. |
| `CREATE_TEST_LOGINS` | Local testing only | `"true"` creates the public test logins under `npm run dev`. Default `"false"`. |
| `PAYMENT_PROVIDER` | Keep `DISABLED` | The website takes no payments; the payment pages and APIs are switched off. |
| `RESEND_API_KEY` / `SMTP_WEBHOOK_URL` | Optional | Outbound email. If unset, emails are logged as not configured. |
| `SMS_WEBHOOK_URL` | Optional | Phone OTP delivery. |
| `AUDIO_RETENTION_DAYS` | Optional | Days before stored voice recordings are deleted. Default `7`. (Voice notes for orders are not stored at all.) |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Recommended for launch | Logins in Supabase Auth, uploaded files in a private Storage bucket, and every record in Supabase tables. See **SUPABASE_SETUP.md**. |
| `SUPABASE_DB_URL` | Recommended | Session-pooler connection string, so the server can create the Supabase tables itself. Without it, run `supabase/schema.sql` once in the SQL Editor. |
| `SUPABASE_SYNC_TABLES` | Optional | `"false"` stops copying records into the Supabase tables. |
| `ORDER_ACCEPT_WINDOW_MINUTES` | Optional | Minutes a matched freelancer has to accept before the order goes to the next one. Default `120`. |
| `ORDER_AUTO_COMPLETE_HOURS` | Optional | Hours after delivery before an order is marked received automatically. Default `72`. |

---

## 5. AI configuration (Gemini)

- All Gemini calls run on the server through the official `@google/genai` SDK (API version `v1beta`).
- **Voice ordering:** the browser records the whole conversation (all the parts) as one 16 kHz WAV (the Gemini API reads WAV, MP3, AIFF, AAC, OGG and FLAC — not the WebM that browsers record) and shows a sound meter. **One** Gemini call listens to the audio, writes down the words, picks answers **only from the options on the form**, suggests a matching DDS package, and writes a short recap in the customer's language, which the browser reads aloud.
- **Speed:** each call has a short time limit (25–40 s). If Google is busy (503 "high demand") or slow, the server tries `AI_FALLBACK_MODEL` straight away instead of waiting.
- **Backup:** Chrome and Edge also write down the words themselves while the customer speaks. If Gemini fails, those words are used, and they always reach the order in “Anything else?”.
- **Voice notes are kept** with the order (Supabase Storage when connected), so the freelancer and the DDS team can listen. Notes recorded by visitors who never order are deleted after 24 hours.
- **When something is wrong**, the page and the terminal say exactly what (key missing, key rejected, quota used up, model not available, no internet). Run `npm run check` or open **System check** in the admin portal.

---

## 6. Database and files

- SQLite database: `.data/ddsexpoai.sqlite` (created automatically on first start): orders, verification records, settings.
- **Logins:** in Supabase Auth when Supabase is connected (a copy of each password hash is kept so sign-in still works if Supabase is briefly unreachable); otherwise in the SQLite database.
- **Uploaded files** (voice notes, photos, PDFs, videos, Aadhaar photos): in the private Supabase Storage bucket when connected; otherwise in `.data/private_storage`. Never served as public files.
- **Supabase tables:** every record is also copied into Supabase tables (see SUPABASE_SETUP.md). If `.data` is empty at start-up and Supabase has data, the server restores from Supabase.
- To start fresh: `npm run reset-data` (also clears Supabase).
- Backups: see `DEPLOYMENT.md`.

---

## 7. Deployment (summary)

1. `npm install` and `npm run build` on the server.
2. Set `JWT_SECRET`, `REFRESH_SECRET`, `FILE_SIGNING_SECRET`, `APP_URL`, `GEMINI_API_KEY`, and for the first start `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD`.
3. `npm start` behind HTTPS (Nginx or a cloud load balancer). Full details in `DEPLOYMENT.md`.
4. After the first admin has changed their password, remove `ADMIN_BOOTSTRAP_PASSWORD` from the environment.

---

## 7b. Hosting

Vercel cannot run this server. Use Hostinger (Business/Cloud "Node.js web app", entry file `server.mjs`) or Render
(`render.yaml`). Step-by-step instructions are in **DEPLOYMENT.md**, section 0a/0.

## 8. Legal pages

`/privacy` (Privacy Policy) and `/terms` (Terms & Conditions) are linked in the footer, on the order form, on sign-up
and next to the microphone. They are written for India (DPDP Act 2023 and Rules 2025, IT Act 2000, Consumer
Protection Act 2019). Fill the company's registered address, support email/phone, Grievance Officer and courts city
in **Admin → Brand Settings** — the pages show them automatically. **Have a lawyer review both pages before launch.**

## 9. Security notes

- No accounts or passwords are created automatically in production. The first admin comes only from the bootstrap variables, and must change the password before using the admin portal (enforced by the server).
- Internal staff logins were removed. Any old staff accounts are switched off automatically at start-up (kept, not deleted).
- Aadhaar photos and selfies are private: only the freelancer and DDS admins can open them. Freelancers are asked to upload the masked Aadhaar and only the last 4 digits are stored.
- Order files are visible only to the order's customer, its current freelancer and admins. Phone numbers and emails typed in order chat are hidden.
- Demo accounts (`@demo.ddsexpoai.ai`) are blocked on production servers unless `ALLOW_DEMO_ACCOUNTS="true"`.
- Source archives and `.zip` files are never served, and private uploads require signed links.
- User-supplied text in emails is HTML-escaped.

---

## 10. Optional integrations

| Integration | Status in this build |
| --- | --- |
| Gemini AI | Enabled when `GEMINI_API_KEY` is set. |
| Razorpay payments | Disabled (`PAYMENT_PROVIDER="DISABLED"`). Finance screens show read-only records only. |
| Email (Resend / SMTP webhook) | Optional. |
| SMS OTP | Optional. |
