# DDS Expo AI (`ddsexpoai.ai`)

DDS Expo AI is a voice-first project marketplace. A client describes a project by voice or text, Google Gemini turns it into a structured project brief, the client answers clarifying questions and confirms, and the platform matches the project with internal DDS staff or vetted freelance developers. It also includes an admin and HR console (staff directory, CR80 ID cards, offer letters, finance and moderation).

Built with React 19, Vite 8, TypeScript, Tailwind CSS v4, Express, Socket.IO, SQLite (`node:sqlite`) and the Google Gen AI SDK.

---

## 1. Requirements

- **Node.js 22.5 or newer** (needed for the built-in SQLite module). Check with `node -v`.
- A **Gemini API key** for voice transcription and AI briefs. Get one at <https://aistudio.google.com/apikey>. Without a key the site still runs and clients can build briefs with the manual editor.

---

## 2. Quick start (local testing)

```bash
npm install          # install dependencies
npm run setup        # creates .env with fresh security secrets
```

Open `.env` and paste your Gemini key into `GEMINI_API_KEY`. Then:

```bash
npm run seed:demo    # creates one login per role (see DEMO_LOGINS.md)
npm run dev          # starts the site at http://localhost:3000
```

Sign in with the demo accounts listed in **DEMO_LOGINS.md**:

| Role | Sign in at |
| --- | --- |
| Admin / HR | `/admin/login` |
| Client | `/login` → Client tab |
| Developer | `/login` → Freelancer tab |
| Internal staff | `/login` → Internal Staff tab |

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
| `npm run seed:demo` | Creates or resets the four demo accounts. Refuses to run in production. |
| `npm run seed:demo -- --remove` | Deletes the demo accounts. |
| `npm run typecheck` | TypeScript check for frontend and backend (should report 0 errors). |
| `npm run clean` | Deletes `dist/`. |

---

## 4. Environment variables (`.env`)

| Variable | Needed | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | For AI features | Voice transcription and AI project briefs (server-side only, never sent to the browser). |
| `AI_MODEL` | Optional | Text model for briefs. Default `gemini-4-hydrogen`. |
| `AI_TRANSCRIBE_MODEL` | Optional | Speech-to-text model. Default `gemini-3.5-transcribe`. |
| `AI_FALLBACK_MODEL` | Optional | Used automatically if Google reports `AI_MODEL` as unavailable for your key. Default `gemini-3.8-flash`. |
| `AI_TIMEOUT` | Optional | Milliseconds per AI request. Default `90000`. |
| `PORT` | Optional | Server port. Default `3000`. |
| `APP_URL` / `CANONICAL_URL` | Production | Public site address, used in links and QR codes. |
| `JWT_SECRET`, `REFRESH_SECRET`, `FILE_SIGNING_SECRET` | **Required in production** | Session and file-link signing (min 16 characters). `npm run setup` generates them. |
| `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD` | First production start | Creates the first admin when none exists (password min 12 characters). That admin must change the password at first sign-in. |
| `ALLOW_DEMO_ACCOUNTS` | Local testing only | `"true"` lets demo accounts sign in under `npm start`. Never enable on a live server. |
| `PAYMENT_PROVIDER` | Keep `DISABLED` | Payments, payouts and refunds are disabled in this build. |
| `RESEND_API_KEY` / `SMTP_WEBHOOK_URL` | Optional | Outbound email. If unset, emails are logged as not configured. |
| `SMS_WEBHOOK_URL` | Optional | Phone OTP delivery. |
| `AUDIO_RETENTION_DAYS` | Optional | Days before uploaded voice recordings are deleted. Default `7`. |

---

## 5. AI configuration (Gemini)

- All Gemini calls run on the server through the official `@google/genai` SDK (API version `v1beta`).
- **Voice:** recordings (up to 5 minutes, English, Telugu, Hindi or mixed) are transcribed with `gemini-3.5-transcribe`. If that model is unavailable for your key, the server falls back to multimodal transcription with the text model.
- **Briefs:** `gemini-4-hydrogen` produces a 10-section project brief and asks one clarifying question at a time. It is instructed never to invent budgets, deadlines or features.
- **No key / errors:** the page shows a clear message and the client can complete the brief with the manual editor. Failed transcriptions can be retried without re-recording.

---

## 6. Database and files

- SQLite database: `.data/ddsexpoai.sqlite` (created automatically on first start).
- Private uploads (voice recordings, attachments): `.data/` — never served as public static files.
- To start fresh locally, stop the server and delete the `.data` folder.
- Backups: see `DEPLOYMENT.md`.

---

## 7. Deployment (summary)

1. `npm install` and `npm run build` on the server.
2. Set `JWT_SECRET`, `REFRESH_SECRET`, `FILE_SIGNING_SECRET`, `APP_URL`, `GEMINI_API_KEY`, and for the first start `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD`.
3. `npm start` behind HTTPS (Nginx or a cloud load balancer). Full details in `DEPLOYMENT.md`.
4. After the first admin has changed their password, remove `ADMIN_BOOTSTRAP_PASSWORD` from the environment.

---

## 8. Security notes

- No accounts or passwords are created automatically in production. The first admin comes only from the bootstrap variables, and must change the password before using any admin or HR feature (enforced by the server).
- Staff logins created by HR with a temporary password must also change it at first sign-in.
- Demo accounts (`@demo.ddsexpoai.ai`) are blocked on production servers unless `ALLOW_DEMO_ACCOUNTS="true"`.
- Source archives and `.zip` files are never served, and private uploads require signed links.
- User-supplied text in emails is HTML-escaped.

---

## 9. Optional integrations

| Integration | Status in this build |
| --- | --- |
| Gemini AI | Enabled when `GEMINI_API_KEY` is set. |
| Razorpay payments | Disabled (`PAYMENT_PROVIDER="DISABLED"`). Finance screens show read-only records only. |
| Email (Resend / SMTP webhook) | Optional. |
| SMS OTP | Optional. |
