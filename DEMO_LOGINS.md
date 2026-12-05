# DDS Expo AI — demo logins (local testing only)

**Off by default.** The website now starts with real accounts only (one admin from `.env`), and any test logins left
from earlier versions are deleted at start-up, with their test orders.

To use these public test logins **on your own computer only**, set `CREATE_TEST_LOGINS="true"` in `.env` and run
`npm run dev` (without that line, start-up deletes them again). Never on a live site.

| Role | Email | Password | Sign in at | What to check |
| --- | --- | --- | --- | --- |
| Admin | `admin@demo.ddsexpoai.ai` | `DemoAdmin@2026!` | `/admin/login` | Orders, Verification queue, Customers, Freelancers, Services & packages |
| Customer | `customer@demo.ddsexpoai.ai` | `DemoCustomer@2026` | `/login` → **Customer** | Speak your need, order a DDS package, track the order, confirm “I received it”, rate |
| Freelancer (verified) | `freelancer@demo.ddsexpoai.ai` | `DemoFreelancer@2026` | `/login` → **Freelancer** | Accept new requests, start work, deliver files, chat |
| Freelancer (waiting for check) | `newfreelancer@demo.ddsexpoai.ai` | `DemoNewFreelancer@2026` | `/login` → **Freelancer** | Verification status; appears in the admin Verification queue |

The verified demo freelancer offers every service, so every new order goes to them automatically.
The two demo freelancers have placeholder “DEMO — NOT A REAL DOCUMENT” images instead of real Aadhaar photos.

A suggested end-to-end test:

1. **Customer** → Home → **Speak your need** (needs your Gemini key) or **Choose a service** → pick *Flyer Design* → tap the options → **Place order**.
   You land on the order page with the live tracker: *Order placed → Freelancer found*.
2. **Freelancer (verified)** → Home → the new request → **Accept order** → **Start work** → **Deliver work** (add a photo or a link).
3. **Customer** → the order shows *Delivered* → **Ask for changes** or **I received it** → give a star rating.
4. **Admin** → Orders (see every step, call either side), Verification (open the waiting applicant, log a call, schedule an interview, approve).
   After approval the applicant receives orders for the services they chose.

Remove the accounts with `npm run seed:demo -- --remove` (this also removes their orders and verification records).

**These passwords are public. Never create demo accounts on a live server.** In production mode (`npm start`) demo logins are refused unless `ALLOW_DEMO_ACCOUNTS="true"` is set in `.env`, which is for local testing only.
