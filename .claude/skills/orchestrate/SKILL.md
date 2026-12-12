---
name: orchestrate
description: Fan-out / fan-in orchestration of the Dental Clinic specialist agents. Use when the user asks to build, change, review or harden a feature that touches more than one area (schema, API, auth, payments, public UI, dashboard, tests), or says "orchestrate", "fan out", or "use the agents".
---

# Orchestrate the Dental Clinic agent team

You (the main session) are the **orchestrator**. Subagents cannot spawn subagents, so all fan-out and fan-in happens from here. Follow `superpowers:dispatching-parallel-agents` and `superpowers:subagent-driven-development`.

## Two ways to run

**A. Automated (preferred for full features):** run the saved workflow:
`Workflow({ name: "dental-feature", args: { feature: "<request>", e2e: false, maxFixRounds: 2 } })`.
This needs the user to have opted into workflows (they asked for one, or said "use a workflow"). Otherwise use B, or describe A and ask.

**B. Manual (smaller changes, or when you want to steer each phase):** run the phases below with the Agent tool. **Fan-out = multiple Agent calls in one message.** Fan-in = one agent (or you) consuming all of their results.

## Phases

1. **Plan (single):** `dental-architect` writes `docs/specs/…` and `docs/plans/…` with workstreams, owners, files, `dependsOn`. Read the plan. If it's wrong, fix it before building.
2. **Build (fan-out by waves):** wave = workstreams whose deps are done and whose files don't overlap. Dispatch the whole wave in **one message**. Typical waves:
   - Wave 1: `db-engineer`, `auth-engineer` (and `test-engineer` for factories)
   - Wave 2: `api-engineer`, `payments-engineer`
   - Wave 3: `ui-engineer`, `dashboard-engineer`
   Pass each agent its upstream workstreams' **contracts** (model fields, routes, exports), not their whole transcripts.
3. **Integrate (fan-in):** `integrator` with all workstream reports. If red → dispatch its issues to owners in parallel → integrate again (max 2 rounds).
4. **Review (fan-out):** `code-reviewer`, `security-auditor`, `perf-a11y-auditor` in one message. Skip `perf-a11y-auditor` if no UI changed. Always include `security-auditor` if auth, patient data, uploads or payments changed.
5. **Verify (fan-out):** for each high/critical finding, a fresh `general-purpose` agent tries to refute it. Keep only those that survive.
6. **Fix (fan-out by owner):** group confirmed findings by owner, one agent per owner, all in one message.
7. **Final (fan-in):** `integrator` again, then `e2e-tester` if the user-facing flow changed. Then `superpowers:verification-before-completion`: don't claim done without the command output.

## Agent roster and ownership

| Agent | Role | Owns |
|---|---|---|
| dental-architect | plan/spec | `docs/**` |
| db-engineer | schema, migrations | `prisma/**`, `src/lib/db.ts` |
| auth-engineer | auth, RBAC | `src/server/auth/**`, `src/app/api/auth/**`, `src/app/(auth)/**`, `src/proxy.ts` |
| api-engineer | services, routes | `src/server/**`, `src/app/api/**`, `src/lib/validators/**` (minus auth/payments) |
| payments-engineer | Cashfree | `src/server/payments/**`, `src/app/api/payments/**`, `src/components/payments/**` |
| ui-engineer | public site, portal, UI kit | `src/app/(public)/**`, `src/app/(portal)/**`, `src/components/{ui,site,forms}/**`, `public/**` |
| dashboard-engineer | staff app, charts | `src/app/(dashboard)/**`, `src/components/{dashboard,charts}/**` |
| test-engineer | test infra, integration tests | `vitest.config.ts`, `tests/{setup,factories,integration}/**` |
| e2e-tester | Playwright infra, smoke | `playwright.config.ts`, `tests/e2e/{fixtures,pages,smoke}/**` |
| e2e-public-site, e2e-booking, e2e-patient-portal, e2e-staff-ops, e2e-billing-payments, e2e-admin-cms, e2e-access-control, e2e-responsive-a11y | area e2e specs | `tests/e2e/<area>/**` |
| ui-design-reviewer, ux-heuristics-auditor, interaction-ux-tester, user-flow-tester, first-impression-tester, architecture-reviewer | UI/UX/flow/arch review | `docs/qa/<agent>.md` only |
| qa-lead | QA fan-in | `docs/qa/REPORT.md` |
| integrator | fan-in, glue | cross-cutting glue only |
| code-reviewer | correctness review | read-only |
| security-auditor | security/privacy | read-only |
| perf-a11y-auditor | perf, a11y | read-only |

## Rules
- Two agents in the same wave must never own the same file. If they would, serialize them.
- Give every subagent a self-contained prompt: goal, files, contracts, constraints, expected report.
- Don't redo a subagent's work yourself; if a result looks wrong, send it back to the owner with the evidence.
- Relay results to the user: what was built, check results, confirmed findings, and anything left.
