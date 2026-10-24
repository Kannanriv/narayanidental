# Narayani Dental Clinic

Clinic website and management system: public site with online booking, patient portal, staff dashboard (appointments, patient records, dental chart, treatments, prescriptions, billing), Cashfree payments.

## Stack
Next.js 16 (App Router, `src/proxy.ts` instead of middleware) · React 19 · TypeScript · Tailwind CSS 4 · Prisma 6 + PostgreSQL 17 (embedded, data in `.local-db/`) · zod 4 · jose + bcryptjs auth · Cashfree PG · recharts · Vitest.

## Commands
- `npm run db:start`: start local Postgres (keep running)
- `npm run db:migrate` / `npm run db:seed`
- `npm run dev`
- Checks, in order: `npx prisma validate` → `npm run typecheck` → `npm run lint` → `npm test` → `npm run build`

## Domain rules
- Roles: admin, dentist, receptionist, patient. Default deny; patients only see their own data.
- Patient data is sensitive health data (India DPDP Act 2023): never log PII or clinical notes; soft-delete clinical records.
- Times stored in UTC, displayed in Asia/Kolkata. Money is `Decimal` INR.
- Teeth use FDI notation (11–48 adult, 51–85 primary).
- No double-booking of a dentist or chair; enforce it in the DB, not just in code.

## Multi-agent architecture
Specialist agents live in `.claude/agents/`. Each owns a slice of the tree, so agents can run in parallel without conflicts. The ownership table is in `.claude/skills/orchestrate/SKILL.md`. Only edit files your agent owns; the `integrator` makes cross-cutting glue fixes.

- Multi-area work: use the `orchestrate` skill (manual fan-out/fan-in), or the saved workflow `dental-feature` (`.claude/workflows/dental-feature.js`).
- Pipeline: plan → build in waves (fan-out) → integrate (fan-in) → review ×3 (fan-out) → refute high/critical → fix by owner (fan-out) → final verify (fan-in) → optional e2e.
- Specs and plans go in `docs/specs/` and `docs/plans/`; domain terms in `docs/GLOSSARY.md`.

## Skills
- Superpowers plugin (process): brainstorming, writing-plans, TDD, systematic-debugging, verification-before-completion, dispatching-parallel-agents, subagent-driven-development, code review.
- skills.sh, project-level in `.claude/skills/` (tracked in `skills-lock.json`; update with `npx skills update -p`): frontend-design, webapp-testing, vercel-react-best-practices, vercel-composition-patterns, web-design-guidelines, prisma-client-api, prisma-orm-setup, supabase-postgres-best-practices, domain-modeling, codebase-design, improve-codebase-architecture, agent-browser, find-skills.
