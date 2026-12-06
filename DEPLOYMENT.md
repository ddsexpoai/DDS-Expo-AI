# DDS Expo AI — Deployment & Operations Guide

Official Canonical Domain: `https://ddsexpoai.ai`

## 0a. Hostinger (Business or Cloud plan) — Node.js web app

Hostinger's **Business** web hosting and **Cloud** plans can run this server ("Node.js web app", Express in
server mode). No extra cost if you already have one of these plans.

1. Supabase → SQL Editor → paste `supabase/schema.sql` → **Run** (once). Hostinger may stop the app when idle and
   does not promise to keep files between deploys, so the Supabase tables are the permanent copy (restored at start).
2. Push this project to GitHub (never `.env`).
3. hPanel → **Websites → Add Website → Node.js web app** → **Import from GitHub** → choose the repository.
4. Build settings:
   | Field | Value |
   | --- | --- |
   | Framework / Application type | Express (or Other) |
   | Node version | 22 |
   | Root directory | `/` (leave default) |
   | Build command / script | `npm run build` |
   | Output directory | leave blank |
   | Entry file | `server.mjs` |
5. **Environment variables** (copy the values from your `.env`; never share them):
   `GEMINI_API_KEY`, `SUPABASE_URL` (full https address), `SUPABASE_SECRET_KEY`, `ADMIN_BOOTSTRAP_EMAIL`,
   `ADMIN_BOOTSTRAP_PASSWORD`, `JWT_SECRET`, `REFRESH_SECRET`, `FILE_SIGNING_SECRET` (each 16+ random characters —
   keep them the same forever, or everyone is signed out), `APP_URL=https://ddsexpo.ai`,
   `CANONICAL_URL=https://ddsexpo.ai`, `PAYMENT_PROVIDER=DISABLED`.
6. **Deploy**. Open `https://<temporary address>/api/health` → `{"status":"ok"}`; sign in at `/admin/login`.
7. Connect the domain `ddsexpo.ai` to this web app in hPanel (if the domain is with Hostinger it is one click;
   otherwise set the DNS records hPanel shows) and remove the domain from Vercel.

What to know on Hostinger shared/cloud Node hosting:
- Incoming WebSockets are not supported, so live updates use normal HTTP requests (automatic, slightly slower).
- Each request may take at most 120 seconds; the voice step is limited to about 100 seconds in the worst case.
- The app may sleep when idle; the first visit after that is slower.



**Vercel will not work for this website.** Vercel only serves the built pages; it cannot run `server.ts`
(an always-on Node server with Socket.IO, an SQLite database on disk, order timers and 50 MB uploads). On Vercel every
`/api/...` call returns **404**, so sign-in fails.

Host the whole app (pages + API) on one Node service instead. The repo's `render.yaml` uses Render's **Free** plan
($0). It sleeps after 15 minutes without visitors (the next visit takes about a minute) and its disk is wiped on
every sleep or restart — Supabase keeps the permanent copy (logins, files, and the tables, which are restored at
every start; the last changes are saved to Supabase before the server stops). **The Supabase tables must exist**
(run `supabase/schema.sql` once in Supabase → SQL Editor). After a restart, people simply sign in again.

1. Supabase → SQL Editor → paste `supabase/schema.sql` → Run (once).
2. Render dashboard → **New → Blueprint** → choose the GitHub repo → **Deploy Blueprint**. Fill in `GEMINI_API_KEY`,
   `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD` (Environment tab).
3. Open `https://<service>.onrender.com/api/health` → `{"status":"ok"}`; sign in at `/admin/login`.
4. Service → **Settings → Custom Domains** → add `ddsexpo.ai`; at your DNS: A record `@` → `216.24.57.1`, CNAME `www` →
   `<service>.onrender.com`; delete old Vercel records and any AAAA records. Click **Verify**.
5. Remove the domain from the Vercel project.

When the site is launched for real, change `plan: free` to `plan: starter` (always on, about $7/month) and optionally
add a disk with `DATA_DIR`.

Any host that runs `npm ci && npm run build` then `npm start` with a persistent folder works the same way
(Railway with a volume, a VPS behind Nginx — see section 5). Set `DATA_DIR` to the persistent folder.

## 1. Architecture Summary

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router v7, Socket.IO Client, `jspdf`, `qrcode`.
- **Backend**: Node.js + Express (`server.ts`), Socket.IO, `@google/genai` (server-side only), SQLite (`node:sqlite` / `.data/ddsexpoai.sqlite` with WAL mode & ACID transactions).
- **Private Uploads**: Stored in `.data/uploads/` outside public static paths, accessed exclusively via authenticated HMAC-SHA256 signed URLs (`/api/files/:id?exp=...&sig=...`).

---

## 2. Environment Variables

Configure all secrets exclusively in the server environment (never commit secrets or expose them in `VITE_*` variables):

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | Recommended (`production`) | Enables production static serving & secure cookies |
| `PORT` | Optional (default `3000`) | HTTP port for Express + Vite |
| `APP_URL` | Required (`https://ddsexpoai.ai`) | Canonical origin used in CORS, signed links & verification QR URLs |
| `JWT_SECRET` | **Required in production** | Signs 15-minute access JWT tokens |
| `REFRESH_SECRET` | **Required in production** | Signs 7-day HTTP-only refresh tokens |
| `FILE_SIGNING_SECRET` | **Required in production** | Signs time-limited private file access URLs |
| `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` | **First start only** | Creates the first admin when none exists (password ≥ 12 chars); that admin must change the password at first sign-in. Remove the password afterwards |
| `DATA_DIR` | On hosts with a mounted disk | Folder for the SQLite database and local files. Default `.data` in the project folder. |
| `ALLOW_DEMO_ACCOUNTS` | Never in production | Local testing only: lets `npm run seed:demo` accounts sign in under `npm start` |
| `AI_FALLBACK_MODEL` | Optional (default `gemini-3.8-flash`) | Used automatically if Google reports `AI_MODEL` as unavailable |
| `GEMINI_API_KEY` | Required for Voice AI | Enables Gemini transcription (`gemini-3.5-transcribe`) and brief extraction (`gemini-4-hydrogen`); manual brief builder remains available if unset |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Optional (for escrow checkout) | Real payment gateway integration (explicitly reports `503` if unconfigured) |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL` or `SMTP_WEBHOOK_URL` | Optional (for alert emails) | Real outbound email delivery; delivery log records `PENDING_PROVIDER_CONFIG` if unconfigured |
| `SMS_WEBHOOK_URL` | Optional (for phone OTP delivery) | External SMS provider webhook; OTP endpoint requires real configuration rather than mock codes |
| `AUDIO_RETENTION_DAYS` | Optional (default `7`) | Retention window before automated sweep deletes expired intake audio files |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY` | Recommended | Logins in Supabase Auth, uploads in a private Supabase Storage bucket (see SUPABASE_SETUP.md). Use Supabase Pro for a live site (free projects pause after a quiet week and have no backups). |
| `ORDER_ACCEPT_WINDOW_MINUTES` | Optional (default `120`) | Minutes a matched freelancer has to accept before the order moves to the next verified freelancer |
| `ORDER_AUTO_COMPLETE_HOURS` | Optional (default `72`) | Hours after delivery before an order is marked received automatically |

---

## 3. Build & Run

```bash
npm install
npm run build
npm start          # sets NODE_ENV=production itself (works on Windows, macOS and Linux)
```

`npm start` runs `cross-env NODE_ENV=production tsx server.ts` and listens on `0.0.0.0:$PORT` (default 3000).
Requires Node.js 22.5 or newer.

---

## 4. SQLite Persistence, Backup & Restore

- Database file: `.data/ddsexpoai.sqlite` (alongside `-wal` and `-shm` journal files when active).
- Private files: `.data/uploads/`.
- **Online Backup**:
  ```bash
  sqlite3 .data/ddsexpoai.sqlite ".backup '/var/backups/ddsexpoai-$(date +%F).sqlite'"
  tar -czf /var/backups/ddsexpoai-uploads-$(date +%F).tar.gz .data/uploads
  ```
- **Restore**: Stop the Node.js process, restore both `.data/ddsexpoai.sqlite` and `.data/uploads/`, and restart the service.

---

## 5. Reverse Proxy & TLS (`https://ddsexpoai.ai`)

Configure Nginx or Cloud Run / Load Balancer with TLS 1.2+ terminating HTTPS on `ddsexpoai.ai` and forwarding WebSocket upgrade headers for Socket.IO:

```nginx
server {
    listen 443 ssl http2;
    server_name ddsexpoai.ai www.ddsexpoai.ai;

    client_max_body_size 30M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}
```

Ensure `trust proxy` or `X-Forwarded-Proto` is forwarded so `secure` cookies and Socket.IO work reliably behind TLS.
