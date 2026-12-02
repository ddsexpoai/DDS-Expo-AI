# DDS Expo AI — demo logins (local testing only)

Create these accounts with:

```bash
npm run seed:demo
```

| Role | Email | Password | Sign in at (tab) | What to check |
| --- | --- | --- | --- | --- |
| Admin / HR | `admin@demo.ddsexpoai.ai` | `DemoAdmin@2026!` | `/admin/login` | Admin console, staff directory, matching weights, ID Card Center, Offer Letters, Finance, Disputes, Reports, Brand Settings |
| Client | `client@demo.ddsexpoai.ai` | `DemoClient@2026` | `/login` → **Client** tab | Start Your Project (voice intake → AI brief → confirm), client dashboard, contracts, verification |
| Developer | `developer@demo.ddsexpoai.ai` | `DemoDeveloper@2026` | `/login` → **Freelancer** tab | Developer dashboard, proposals, contracts, earnings, trust, skill tests, public profile |
| Internal staff | `staff@demo.ddsexpoai.ai` | `DemoStaff@2026` | `/login` → **Internal Staff** tab | Staff portal, accepting project assignments from matching |

On `/login`, pick the tab that matches the account first; otherwise the page asks you to use the right portal.

A suggested end-to-end test:

1. Sign in as **Client** → Start Your Project → tick the consent box → record a short description of a project (or type it) → Transcribe → Analyze & Build AI Brief → answer the AI's question → Confirm Brief & Start Matching.
2. Sign in as **Internal staff** → Staff portal → accept the new assignment. The project becomes active.
3. Sign in as **Admin** → check the project, the audit trail, and create an ID card and an offer letter.

Remove the accounts with `npm run seed:demo -- --remove`.

**These passwords are public. Never create demo accounts on a live server.** In production mode (`npm start`) demo logins are refused unless `ALLOW_DEMO_ACCOUNTS="true"` is set in `.env`, which is for local testing only.
