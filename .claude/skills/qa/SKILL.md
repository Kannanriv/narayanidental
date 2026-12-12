---
name: qa
description: Shared contract and fan-out/fan-in plan for the Dental Clinic QA team (UI, UX, interaction, user-flow, first-impression, architecture review and the e2e-* testers). Load it in every testing agent, and in the main session when the user asks to test, QA, audit UX/UI, or run end-to-end tests.
---

# Dental Clinic QA contract

Every testing agent follows these rules so 15 of them can run in parallel against one app without stepping on each other.

## Environment
- App under test: `BASE_URL` (default `http://localhost:3000`). The **main session** starts it (`npm run db:start` and `npm run dev`, or `npm run build && npm start` for perf). Testing agents **never** start/stop the DB, run migrations, reseed, or edit app code. If the app is down, report `blocked` and stop.
- Patient OTP: with `NOTIFY_PROVIDER=console` the OTP is shown on screen after "Send OTP". Read it from the page.
- Staff logins (password `Narayani@2026` for all): `admin@narayanidental.in` (ADMIN), `dr.narayani@narayanidental.in` (DOCTOR), `dr.arjun@narayanidental.in` (DOCTOR), `frontdesk@narayanidental.in` (RECEPTIONIST), `accounts@narayanidental.in` (ACCOUNTANT).
- Payments: empty `CASHFREE_APP_ID` means mock checkout at `/pay/mock`. Never use real cards or production keys.
- Route map and design system: `docs/plans/narayani-v1.md`. Domain rules: `CLAUDE.md`.

## Browsers
- Exploratory: `playwright-cli -s=<your-agent-name> open <url>`, then `snapshot`, `click eN`, `fill eN "…"`, `resize 375 812`, `screenshot`, `console`, `network`. **Always use your own `-s=` session** and `close` it at the end.
- Repeatable specs: `@playwright/test` under your own `tests/e2e/<area>/` folder, using fixtures/page objects from `tests/e2e/fixtures/` and `tests/e2e/pages/` (owned by `e2e-tester`). Run only your folder: `npx playwright test tests/e2e/<area>`.
- Viewports: mobile 375×812, tablet 768×1024, desktop 1280×800.
- Screenshots: `docs/qa/artifacts/<agent-name>/<short-name>.png`.

## Test-data isolation (parallel agents share one DB)
Each agent creates its own patients and appointments with its own phone range and booking-day offset, and never edits records it didn't create (seeded data is read-only).

| Agent | Phone prefix | Book days ahead |
|---|---|---|
| e2e-booking | `90000 01xxx` | +3 to +5 |
| e2e-patient-portal | `90000 02xxx` | +6 to +8 |
| e2e-staff-ops | `90000 03xxx` | +9 to +11 |
| e2e-billing-payments | `90000 04xxx` | +12 to +14 |
| e2e-access-control | `90000 05xxx` | +15 |
| user-flow-tester | `90000 06xxx` | +16 to +18 |
| interaction-ux-tester | `90000 07xxx` | +19 |
| e2e-responsive-a11y | `90000 08xxx` | +20 |
| e2e-admin-cms | names prefixed `QA-CMS-` | n/a |
| others | read-only | n/a |

## Severity
- **blocker**: a core journey can't complete (can't book, can't log in, can't pay, page crashes).
- **critical**: data exposure, wrong money, double-booking, data loss.
- **high**: a journey works but most users would fail, abandon, or be misled; WCAG A failure on a core flow.
- **medium**: real friction or inconsistency with a workaround.
- **low**: polish.

## Report
1. Write `docs/qa/<agent-name>.md`: scope covered, what passed, findings, and what you could **not** test and why.
2. Return findings as data. Every finding has: `severity`, `category`, `route`, `title`, `steps` (numbered, reproducible), `expected`, `actual`, `evidence` (screenshot path, console line, or `file:line`), `owner` (one of: db-engineer, api-engineer, auth-engineer, payments-engineer, ui-engineer, dashboard-engineer, test-engineer), `fix`.
3. No finding without reproducible steps or a code location. Don't pad: an empty list is a valid result.

## Fan-out / fan-in (main session)
Run the saved workflow `dental-qa` (`.claude/workflows/dental-qa.js`), or manually:
1. **Wave 0 (single):** `e2e-tester` sets up Playwright config, fixtures, page objects and a smoke test, and confirms the app is reachable.
2. **Wave 1 (fan-out, one message):** the reviewers (`ui-design-reviewer`, `ux-heuristics-auditor`, `interaction-ux-tester`, `user-flow-tester`, `first-impression-tester`, `architecture-reviewer`, `code-reviewer`, `security-auditor`, `perf-a11y-auditor`) plus the testers (`e2e-public-site`, `e2e-booking`, `e2e-patient-portal`, `e2e-staff-ops`, `e2e-billing-payments`, `e2e-admin-cms`, `e2e-access-control`, `e2e-responsive-a11y`).
3. **Fan-in:** `qa-lead` dedupes, scores and writes `docs/qa/REPORT.md`.
4. **Verify (fan-out):** one skeptic per blocker/critical/high tries to reproduce or refute it.
5. **Fix (fan-out by owner):** the build agents fix confirmed findings; the matching e2e agent re-runs its specs.
