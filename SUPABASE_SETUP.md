# Connecting DDS Expo AI to Supabase

With Supabase connected:

- **Logins** — every account's email, phone, name, role and password are kept in **Supabase Auth**
  (Supabase dashboard → *Authentication → Users*). Passwords are stored as secure hashes; nobody can read them.
- **Uploaded files** — customers' reference photos, logos, PDFs and videos, customers' **voice notes**,
  freelancers' Aadhaar photos and selfies, sample work and delivered work are kept in a **private Supabase Storage bucket**
  called `dds-private` (dashboard → *Storage*). Folders: `orders/`, `voice-notes/`, `kyc/`, `deliveries/`, `avatars/`.
  The bucket is private: files are only handed out by the DDS server after it checks who is asking.
- **Records (tables)** — accounts, customer and freelancer profiles, orders (with the customer's business and
  contact details), order timelines and messages, freelancer verifications, services, file list, notifications and
  logs are copied into **Postgres tables** (dashboard → *Table Editor*). Every change reaches Supabase within a few
  seconds. Passwords, sign-in sessions and reset links are **never** copied into tables.

Without Supabase, the site still works and keeps everything on the server (`.data` folder).

### Where to look in the Supabase dashboard

| What | Where |
| --- | --- |
| Orders, accounts, verifications… | **Table Editor** → tables `orders`, `order_updates`, `accounts`, `customer_profiles`, `freelancer_profiles`, `freelancer_verifications`, `service_packages`, `files`, `notifications`, `audit_logs`, `app_records` |
| Email + password logins | **Authentication → Users** |
| Voice notes, photos, Aadhaar images | **Storage → dds-private** |

Each table has easy-to-read columns (for example `orders.contact_phone`, `orders.business_name`,
`orders.team_contact_status`) and a `data` column with the full record. Row Level Security is ON with no
policies, so the tables cannot be read from a browser; only the website's server (with the secret key) can.

### "My Supabase has no data and no tables" — checklist

1. Start the website and read the first lines. `[supabase] NOT CONNECTED` lists exactly what is wrong — for example
   the file is called `.env.txt`, the values are in `.env.example`, a name is misspelled, or the publishable key was used.
2. When it says `Connected`, it next says whether the **tables** exist. If not, create them (step 3 below).
3. In the admin portal open **System check**: "Records in Supabase tables" shows how many rows are in each table.
4. `npm run db:push` copies everything again and prints the row counts.

## 1. Create the project (free plan is fine to start)

1. Go to <https://supabase.com>, sign in, and click **New project**.
2. Choose a name (for example `dds-expo-ai`), a strong database password (save it somewhere safe), and the region **Mumbai (ap-south-1)** — closest to your customers.
3. Wait until the project is ready (about a minute).

## 2. Copy two values into `.env`

In the Supabase dashboard open **Project Settings → API Keys** (and **Data API** for the URL):

| `.env` line | Where to find it |
| --- | --- |
| `SUPABASE_URL="https://xxxx.supabase.co"` | **Project URL** |
| `SUPABASE_SECRET_KEY="sb_secret_..."` | **Secret keys** → copy a secret key (older projects: the legacy `service_role` key also works) |

Rules for the secret key:

- Put it **only in `.env`** on the server. Never in `.env.example`, never in the browser, never in chats or GitHub.
  (GitHub blocks pushes that contain keys — that is what happened with the Gemini key.)
- Do **not** use the *publishable* (`sb_publishable_...`) / `anon` key here — it cannot create accounts or read private files.
- If the key ever leaks, create a new secret key in Supabase, put it in `.env`, and delete the old one.

## 3. Create the tables (once)

Pick **one**:

- **A. Let the website do it (recommended).** Supabase → **Connect** (top of the dashboard) → *Connection string* →
  **Session pooler**. Copy it, replace `[YOUR-PASSWORD]` with your database password, and add it to `.env`:

  ```
  SUPABASE_DB_URL="postgresql://postgres.abcdefghijklmnopqrst:YOUR-DB-PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres"
  ```

  If the password has symbols, write them encoded: `@` → `%40`, `#` → `%23`, `/` → `%2F`, `:` → `%3A`.
  Forgot the password? *Project Settings → Database → Reset database password*.
- **B. Paste the SQL yourself.** Supabase → **SQL Editor** → *New query* → paste the whole file `supabase/schema.sql`
  → **Run**. (Admin portal → System check also has a "Copy the SQL" button.) Running it twice is safe.

## 4. Restart and check

```bash
npm run dev            # or npm start on the live server
npm run check          # tests database, Supabase logins, Supabase files and Gemini
```

On the first start the server:

- creates the private bucket `dds-private` (50 MB per file, the free-plan limit),
- copies **every existing account** into Supabase Auth — existing passwords keep working, nobody has to reset,
- copies **every existing uploaded file** into the bucket and removes the local copy,
- creates/checks the tables and copies **every record** into them,
- if this server's `.data` folder is empty (new computer or new host) but Supabase has data, it **restores**
  accounts, orders, verifications and files from Supabase first.

The terminal prints lines starting with `[supabase]` that say what happened. In the admin portal, **System check** shows the same.

## 5. What happens if Supabase is briefly down?

- Sign-in still works: the server keeps a copy of each password hash and uses it only when Supabase cannot be reached.
- New uploads are kept on the server and copied to Supabase automatically at the next start.
- Records keep being saved on the server; the copy to the tables retries every minute until Supabase answers.
- Changing a password needs Supabase (so the two copies never disagree); the person is asked to try again in a minute.

## 6. Free plan vs Pro (as of December 2026 — check <https://supabase.com/pricing> before you buy)

| | Free | Pro |
| --- | --- | --- |
| Price | $0 | from $25 / month (includes $10 compute credit) |
| File storage | 1 GB | 100 GB, then $0.0213 per GB |
| Largest single file | 50 MB | up to 500 GB |
| Bandwidth (egress) | 5 GB | 250 GB, then $0.09 per GB |
| Monthly active users | 50,000 | 100,000, then $0.00325 per user |
| Database | 500 MB | 8 GB disk |
| Backups | none | daily, kept 7 days |
| Pausing | paused after 1 week without activity | never paused |

For launch, move to **Pro**: free projects pause after a quiet week (logins would stop working) and have no backups.
Voice notes are about 2 MB per minute, so 1 GB holds roughly 400–500 one-minute voice notes plus photos.

## 7. Clean start (delete all test data)

```bash
npm run reset-data
```

Deletes every account, order, verification, file, notification and log — on this computer **and** in Supabase
(the website's logins, the files in `dds-private`, and all table rows). The service list and company settings are
kept. Then it creates the one admin from `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` in `.env`.
It asks you to type `DELETE EVERYTHING` first. It refuses to run if the admin lines are missing from `.env`.
