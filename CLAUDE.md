# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Narayani Dental Clinic

Clinic website and management system: public site with online booking, patient portal, staff dashboard (appointments, patient records, dental chart, treatments, prescriptions, billing), Cashfree payments.

**Engineering contract:** [docs/plans/narayani-v1.md](docs/plans/narayani-v1.md) lists the existing modules and their exports (use them, don't duplicate them), the route map, the design system, demo logins, and v1 file ownership. Read it before adding a feature.

## Stack
Next.js 16 (App Router, Turbopack, `src/proxy.ts` instead of middleware, async `params`/`searchParams`/`cookies()`) · React 19 · TypeScript strict · Tailwind CSS 4 (tokens in `src/app/globals.css` `@theme`) · Prisma 6 + PostgreSQL 17 (embedded, data in `.local-db/`, port 5433) · zod 4 · jose + bcryptjs auth · Cashfree PG · recharts · Vitest. No component library: use the primitives in `src/components/ui/`.

## Commands
- `npm run db:start`: start local Postgres (keep that terminal open). Copy `.env.example` to `.env` first.
- `npm run db:migrate` (create + apply) / `npm run db:deploy` (apply only) / `npm run db:seed` (**TRUNCATEs every table**, then loads demo data) / `npm run db:studio`
- `npm run dev`
- Checks, in order: `npx prisma validate` → `npm run typecheck` → `npm run lint` (plain `eslint .`; Next 16 removed `next lint`) → `npm test` → `npm run build` (runs `prisma generate` first)
- Single test file: `npx vitest run tests/path/to/file.test.ts`; single test by name: `npx vitest run -t "name"`. Tests live under `tests/**/*.test.ts` (node environment, `@/` → `src/`). `tests/db/**` and `tests/payments/**` use the real DB, so they need `db:start` running. Modules that import `server-only` need `vi.mock("server-only", () => ({}))` in tests.
- `.env` must set `AUTH_SECRET` (16+ chars); session signing throws without it.
- Dev without credentials: an empty `CASHFREE_APP_ID` uses the built-in mock checkout (`/pay/mock`). `NOTIFY_PROVIDER=console` logs SMS/WhatsApp to the server console and shows the OTP on screen.

## Architecture
- **Route groups** in `src/app/`: `(public)` marketing site and guest booking, `(auth)` logins, `(portal)` patient portal at `/portal`, `(dashboard)` staff app at `/admin`, `(print)` A4 invoice and prescription pages, and `api/` (payments webhook, cron, files, health).
- **Business logic** lives in `src/server/<domain>/` (services plus feature-local `actions.ts` server actions). Pure, unit-testable logic is split out: `appointments/slots.ts`, `billing/calc.ts`.
- **Two separate identities.** Staff are `User` rows with role `ADMIN | DOCTOR | RECEPTIONIST | ACCOUNTANT`; the permission matrix is in `src/server/auth/permissions.ts`. Patients log in by phone OTP to a `PatientAccount` that owns several `Patient`s (self plus family). Each identity has its own cookie and its own DB-backed `Session`.
- **AuthZ is two layers.** `src/proxy.ts` only checks the JWT for `/admin` and `/portal`. Every page and action must also call `requireStaff("perm")`, `requireRole(...)`, `requirePatient()` or `requireOwnPatient(id)` from `src/server/auth/session.ts`. Never trust a patient id sent by the client: portal pages take `?p=<patientId>`, so check ownership.
- **Server actions** are form actions with the signature `(prev: ActionState, form: FormData) => Promise<ActionState>` (`ActionState` comes from `@/lib/validators`). Use `useActionState` on the client and `revalidatePath` after a mutation. A `"use server"` file may export only async functions.
- **Cross-cutting helpers:** `audit()` (`src/server/audit.ts`) for clinical, billing and settings mutations; `notifyPatient`/`sendNotification` (`src/server/notify`); `saveUpload` → `StoredFile`, served via `/api/files/[id]` (`src/server/storage.ts`); sequential human-readable codes from `src/server/codes.ts`.

## Domain rules
- Default deny. Patients see only their own account's patients.
- Patient data is sensitive health data (India DPDP Act 2023). Never log PII or clinical notes. Soft-delete clinical records: `Patient`, `Visit`, `ToothRecord`, `TreatmentPlan`, `Prescription` and `Document` have `deletedAt`, so always filter `deletedAt: null`.
- Times are stored in UTC and displayed in Asia/Kolkata. Use the helpers in `src/lib/time.ts` (`istToUtc`, `istDateStr`, `istDayRange`, `formatDate`, …). Never call `toLocaleString` without `timeZone: "Asia/Kolkata"`.
- **Money is integer paise** (`Int`) on invoices, payments and `TreatmentPlanItem.cost`. Exception: `Service.price`/`priceFrom`, `Doctor.consultationFee` and `ClinicSettings.bookingAdvance` are whole rupees. Format with `formatPaise`/`formatINR`, and never use floats.
- Teeth use FDI notation (11–48 adult, 51–85 primary).
- No double-booking of a doctor or chair. Postgres `EXCLUDE` constraints on `Appointment` enforce it (migration `no_double_booking`; CANCELLED and NO_SHOW are excluded). Always book through `bookAppointment`/`rescheduleAppointment`/`allocateAppointment`, which translate constraint violations into `BookingError`.
- `markPaymentSuccess` must stay idempotent, because Cashfree webhooks and the return page can both fire.

## Multi-agent architecture
Specialist agents live in `.claude/agents/`. Each one owns a slice of the tree, so agents can run in parallel without conflicts. The general ownership table is in `.claude/skills/orchestrate/SKILL.md`; the v1 build used the finer split in `docs/plans/narayani-v1.md`. Only edit files your agent owns. The `integrator` makes cross-cutting glue fixes.

- Multi-area work: use the `orchestrate` skill (manual fan-out/fan-in) or the saved workflow `dental-feature` (`.claude/workflows/dental-feature.js`).
- Pipeline: plan → build in waves (fan-out) → integrate (fan-in) → review ×3 (fan-out) → refute high/critical → fix by owner (fan-out) → final verify (fan-in) → optional e2e.
- Subagents don't start or stop the DB and don't run migrations: that is db-engineer only. They don't run `next build` or `next dev` either (concurrent Next processes in one directory conflict over `.next/`): that is the integrator's job.
- Agent types in `.claude/agents/` are registered only when a session starts. If they were added mid-session, launch `general-purpose` agents told to adopt the role file instead.
- Specs and plans go in `docs/specs/` and `docs/plans/`; domain terms go in `docs/GLOSSARY.md`.
- **QA team** (rules: `.claude/skills/qa/SKILL.md`; workflow `dental-qa`; the app must already be running): `e2e-tester` owns Playwright infrastructure (`playwright.config.ts`, `tests/e2e/{fixtures,pages,smoke}`). Eight `e2e-*` agents each own `tests/e2e/<area>/`. The reviewers (`ui-design-reviewer`, `ux-heuristics-auditor`, `interaction-ux-tester`, `user-flow-tester`, `first-impression-tester`, `architecture-reviewer`) write only `docs/qa/<agent>.md`. `qa-lead` consolidates everything into `docs/qa/REPORT.md`. Run all e2e specs: `npx playwright test`; one area: `npx playwright test tests/e2e/<area>`.

## Skills
- Superpowers plugin (process): brainstorming, writing-plans, TDD, systematic-debugging, verification-before-completion, dispatching-parallel-agents, subagent-driven-development, code review.
- skills.sh, project-level in `.claude/skills/` (tracked in `skills-lock.json`; update with `npx skills update -p`): frontend-design, webapp-testing, vercel-react-best-practices, vercel-composition-patterns, web-design-guidelines, prisma-client-api, prisma-orm-setup, supabase-postgres-best-practices, domain-modeling, codebase-design, improve-codebase-architecture, agent-browser, find-skills; for QA: playwright-cli (needs the global `@playwright/cli`), playwright-best-practices, impeccable, ui-ux-pro-max, break-ui, review-animations, ux-heuristics, microinteractions, cro.
