# Narayani Dental Clinic — web platform

Marketing website, patient portal and clinic console for **Narayani Dental Clinic (Root Canal & Implant Foundation)**, opposite Sabhari Eye Hospital, Hosur.

| Area | URL | Who |
|---|---|---|
| Public website | `/` | Everyone — treatments, doctors, reviews, videos, gallery, blog, FAQ, contact, online booking |
| Patient portal | `/portal` | Patients (mobile OTP login) — admission form, family members, appointments, treatment history, prescriptions, documents, bills & online payment, reviews |
| Clinic console | `/admin` | Staff (email + password) — appointments calendar & queue, patients & clinical records, billing, reports, services, staff & schedules, website CMS, settings |

## Tech
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Prisma 6 + PostgreSQL · zod 4 · jose sessions · Cashfree Payments · MSG91 SMS/WhatsApp · Vitest.

## Run it locally

Requirements: Node.js 20+ (22 recommended). No Docker or Postgres install needed.

```bash
npm install
cp .env.example .env          # then set AUTH_SECRET and CRON_SECRET to long random strings

# Terminal 1 — local PostgreSQL (keeps running; data lives in ./.local-db)
npm run db:start

# Terminal 2
npm run db:deploy             # apply migrations
npm run db:seed               # demo content, staff accounts and sample patients
npm run dev                   # http://localhost:3000
```

Using a hosted database instead (Neon / Supabase / RDS)? Put its URL in `DATABASE_URL` and skip `db:start`.

### Demo accounts (seeded)
- Staff (password `Narayani@2026`): `admin@narayanidental.in` (admin), `dr.narayani@narayanidental.in`, `dr.arjun@narayanidental.in`, `dr.kavya@narayanidental.in` (doctors), `frontdesk@narayanidental.in` (front desk), `accounts@narayanidental.in` (accounts).
- Patients: sign in at `/auth/login` with `9876543210` (Priya Raman and family) or `9876501234`. In development the OTP is shown on screen and printed in the server console.

**Change every demo password and replace the placeholder clinic details** (phone, address, doctors, prices) from the console before going live: Clinic settings, Doctors & staff, Services & pricing.

## Payments (Cashfree)
- No keys → **mock checkout** (`/pay/mock`) so the full flow works in development.
- Sandbox: set `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENV=sandbox`.
- Production: `CASHFREE_ENV=production` with live keys, and configure the webhook URL `https://<your-domain>/api/payments/cashfree/webhook` in the Cashfree dashboard.
- An invoice is marked paid only after a verified webhook or a server-side order check, never from the browser redirect alone.

## Notifications (SMS / WhatsApp)
`NOTIFY_PROVIDER=console` (default) logs messages to the server console and the Messages log. For production use `msg91`, set `MSG91_AUTH_KEY`, sender ID, WhatsApp number and the DLT-approved flow/template IDs (`MSG91_TEMPLATE_*`). Every message is recorded in the Messages log.

## Reminders (cron)
Call `GET /api/cron/reminders` every 15 minutes with header `Authorization: Bearer <CRON_SECRET>`. It sends 24-hour and 2-hour appointment reminders, review requests after completed visits, and 6-month check-up recalls. Example:
```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/cron/reminders
```

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm test` | Unit + DB integration tests (Vitest; DB must be running) |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm run db:start` | Local PostgreSQL on port 5433 |
| `npm run db:migrate` / `db:deploy` | Create / apply migrations |
| `npm run db:seed` | Reset and load demo data (**wipes the database**) |
| `npm run db:studio` | Prisma Studio |

## Project layout
```
prisma/                 schema, migrations (incl. DB-level double-booking constraint), seed
src/proxy.ts            coarse route gating (/admin, /portal)
src/app/(public)        marketing site + booking          src/app/(portal)   patient portal
src/app/(dashboard)     clinic console (/admin)           src/app/(auth)     login screens
src/app/(print)         printable invoices/prescriptions  src/app/api        webhooks, cron, files, health
src/server/**           domain services & server actions (auth, appointments, billing, payments, notify, …)
src/components/ui       design-system primitives          src/lib            db, time (IST), utils, validators
docs/plans/             engineering spec
```

Conventions: money is stored as integer **paise**; times are stored in UTC and shown in IST; clinical records are soft-deleted; every page and server action checks the session and role.

## Deploying
Any Node host works (Vercel, Render, Railway, a VPS with PM2 + Nginx). Set all env vars from `.env.example` (`NEXT_PUBLIC_SITE_URL` must be your https domain), run `npm run db:deploy` against the production database, then `npm run build && npm start`. Uploaded files are stored on local disk in `./uploads` — on serverless hosts, switch `src/server/storage.ts` to S3/R2.
