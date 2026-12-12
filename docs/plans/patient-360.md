# Plan: Patient 360 + My dental record

Spec (the contract; field and function names there are exact): [docs/specs/patient-360.md](../specs/patient-360.md). Terms: [docs/GLOSSARY.md](../GLOSSARY.md). ADR: [docs/adr/0001-problem-list-as-own-model.md](../adr/0001-problem-list-as-own-model.md). Conventions: [docs/plans/narayani-v1.md](narayani-v1.md).

## Baseline and constraints
- The v1 clinical-ops files (`admin/patients/**`, `components/dashboard/clinical/**`, `server/clinical/**`) are final and are the baseline. W3 extends them.
- The v1 billing/CMS agent may still be running and owns `admin/billing/**`, `src/server/admin/**` and `components/dashboard/business/**`. **No wave-1 workstream touches those files. W5 starts only after that agent has reported done.** The orchestrator must check this before dispatching W5.
- Only db-engineer runs migrations and seeds. Nobody runs `next build` or `next dev` (that's the integrator). Checks per agent: `npx tsc --noEmit`, `npx eslint <own paths>`, `npx vitest run <own tests>`.
- TDD: write the named test files first.

## Waves

| Wave | Workstreams | Why |
|---|---|---|
| 1 | W1 db-engineer, W2 api-engineer | W2's pure modules need only the spec's contract. Its loaders and actions need the generated Prisma client from W1's `schema.prisma` (soft sync, see W2) |
| 2 | W3 dashboard-engineer (patient UI), W4 ui-engineer (portal + print), W5 dashboard-engineer (billing link; gated), W6 test-engineer (integration) | all consume W2 exports; disjoint files |
| 3 | W7 test-engineer (e2e) | needs the UIs |
| then | integrator → review ×3 (code, security: patient data, perf-a11y) → fixes → final verify | standard pipeline |

## File ownership check (no file in two workstreams of the same wave)
- `src/server/clinical/actions.ts`: W3 only. `src/server/portal/actions.ts`: W4 only. `src/server/billing/service.ts`: W2 only. `src/server/admin/**`: W5 only.
- `src/server/patients/service.ts` is **not** touched by anyone. New code goes in sibling files.
- Read-only for everyone except the owner listed: `src/components/ui/**`, `src/components/dashboard/clinical/bits.tsx` (W3 may add exports, nobody else edits), `src/app/(print)/print/{access.ts,sheet.tsx,print-button.tsx}` (W4 imports, doesn't edit), `src/server/admin/billing-actions.ts` (W3 imports `sendPaymentLinkAction`; only W5 edits).

---

## W1: Schema, migration, seed
- **Owner:** db-engineer. **Wave:** 1. **dependsOn:** none.
- **Files:** `prisma/schema.prisma`, `prisma/migrations/<timestamp>_patient_360/migration.sql` (generated), `prisma/seed.ts`, `prisma/seed-content.ts` (only if seed data constants live there), `tests/db/patient-360-schema.test.ts`.
- **Contract:** spec §5 exactly: enums `ProblemKind`, `ProblemStatus`, `ProblemSeverity`, `NoteVisibility`; models `PatientProblem`, `PatientNote`; new fields `Patient.tags`, `Patient.recallIntervalMonths`, `TreatmentPlanItem.problemId/appointmentId`, `InvoiceItem.planItemId`; back-relations `Patient.problems/staffNotes`, `User.problemsRecorded/patientNotes`, `Visit.problems`, `Appointment.planItems`, `TreatmentPlanItem.invoiceItems`; the indexes listed; `Notification @@index([patientId, createdAt])`.
- **Instructions:**
  1. **Land `schema.prisma` first** and say so in a progress note so W2 can run `npx prisma generate`. Then run `npm run db:migrate -- --name patient_360`. Check the existing `no_double_booking` EXCLUDE constraints still exist.
  2. Add the seed data from spec §5: tags, recall intervals, problems (including Priya's hidden "Suspected bruxism"), notes, `InvoiceItem.planItemId` links for the storyline invoices, `TreatmentPlanItem.appointmentId` for SCHEDULED items, and the Lakshmi medical-history audit row. Add `PatientProblem` and `PatientNote` to `TABLES`. Run `npm run db:seed`.
  3. Tests: array round trip; SetNull for plan item → invoice line, appointment → plan item, and problem → plan item; Cascade from patient; seeded Priya plan has ≥ 1 billed line.
- **Report:** the migration folder name, seed counts for problems, notes and linked invoice lines, and the ids of seeded "showcase" rows (Priya's patient id, Priya's RCT plan id).

## W2: Patient 360 server module (pure aggregators + loaders + actions)
- **Owner:** api-engineer. **Wave:** 1. **dependsOn:** W1 (soft: only `prisma/schema.prisma` landed + `npx prisma generate`, not the migration, for `queries.ts`/`actions.ts`; pure files have no dependency).
- **Files (new):** `src/server/patients/access.ts`, `timeline.ts`, `financials.ts`, `stats.ts`, `problems.ts`, `medical-history.ts`, `profile.ts`, `schemas.ts`, `queries.ts`, `actions.ts`.
- **Files (edit):** `src/server/billing/service.ts` (only add optional `planItemId` to `InvoiceLine` and write it in `createInvoice`).
- **Tests (new):** `tests/server/patients/{access,timeline,financials,stats,problems,medical-history,schemas}.test.ts`.
- **Contract:** spec §6.0–6.9, all names and signatures exact. Pure files must not import `@/lib/db`, `server-only` or Prisma runtime values (`import type` is fine). Reuse `medicalAlerts`, `planProgress`, `toothName`, `isValidTooth`, `doctorLabel`, `ageGender`, `istDateStr`, and `fullName`. `queries.ts` starts with `import "server-only"`. `actions.ts` is `"use server"` and exports only async functions.
- **Instructions:**
  1. Write the pure modules TDD-first, starting with `financials.ts`. Include a property-style test that the final ledger balance equals `outstanding` over randomly generated invoice, payment and refund sets.
  2. Loaders must **not query** sources the viewer can't see (no `invoice`/`payment` queries without `viewer.billing`; no problem, visit, plan or prescription queries without `viewer.clinical`). The timeline loader fetches each visible source with `at <= cursor.at`, `take: pageSize + 1`, then calls `buildTimeline`.
  3. Every action follows: auth → re-load the target with `patientId` and `deletedAt: null` → zod → mutate → `audit` (details: ids, enums, field names and counts only; never text) → `revalidatePath("/admin/patients/" + id)`. `sendPatientMessageAction` uses `sendNotification` (not `notifyPatient`) so it sends on exactly one channel, and it respects opt-in.
  4. No `console.*` with PII. Before the client exists, typecheck the pure files with `npx tsc --noEmit`. Once W1 reports `schema.prisma` landed, run `npx prisma generate` and finish the loaders and actions.
- **Report:** exported names (confirm they match the spec, or list deviations), test counts, and anything W3, W4, W5 or W6 must know.

## W3: Staff Patient 360 UI
- **Owner:** dashboard-engineer (clinical ops). **Wave:** 2. **dependsOn:** W1, W2.
- **Files (edit):** `src/app/(dashboard)/admin/patients/[id]/page.tsx`; `src/app/(dashboard)/admin/patients/[id]/_tabs/{overview,plans,visits}.tsx`; `src/components/dashboard/clinical/{plans.tsx,bits.tsx}` (only additive exports or props); `src/server/clinical/actions.ts` (**only** `saveMedicalHistoryAction`: audit `fields` via `medicalHistoryChanges`, skip the row when nothing changed).
- **Files (new):** `src/app/(dashboard)/admin/patients/[id]/_tabs/{timeline,problems,account,notes,messages,medical-history,edit}.tsx`; `src/components/dashboard/patient360/{tabs.ts,profile-header.tsx,stat-strip.tsx,timeline-list.tsx,problem-list.tsx,problem-form.tsx,plan-journey.tsx,plan-item-link.tsx,financial-summary.tsx,ledger-table.tsx,open-invoices.tsx,notes-panel.tsx,message-composer.tsx,profile-extras-form.tsx}`.
- **Files (delete):** `src/app/(dashboard)/admin/patients/[id]/_tabs/invoices.tsx` (replaced by `account.tsx`; `?tab=invoices` aliases to `account`).
- **Tests (new):** `tests/dashboard/patient360/tabs.test.ts`.
- **Contract:** spec §7.1 (tab keys, labels, permissions, anchors `#problem-{id}`, `#plan-{id}`, `#visit-{id}`, `#note-{id}`, `#new-note`, query params `tab`, `f`, `cursor`, `page`, `new`, `visitId`). Data comes only from W2 loaders. Mutations go only through W2 actions, the existing clinical actions, and the existing `sendPaymentLinkAction(invoiceId)`. `patientTabs(viewer: StaffViewer)` and `resolveTab(requested: string | undefined, viewer)` are pure in `tabs.ts`.
- **Instructions:**
  1. The page calls `requireStaff("patients")`, then `staffViewer(user)`, then `getPatient360Summary`. Each tab loads its own data inside `Suspense`. Clinical tabs for non-clinical viewers keep showing `ClinicalLocked`. Never render billing figures unless `viewer.billing`.
  2. The header, alert banner and stat strip follow spec §7.1. The stat strip is a single `<dl>` row with dividers, not a card grid. Timeline: month-grouped rail, filter chips as links, "Show older" via cursor, IST times via `@/lib/time`. Ledger: tabular numbers, `formatPaise`, paged.
  3. Plan journey: the sittings stepper, the "Link" popover (`linkPlanItemAction`), and with billing the estimate/billed/paid line and "Bill completed items". That button opens `/admin/billing/new?patientId=…&planItems=a,b` (the existing builder query param is `planItems`, comma-separated).
  4. Accessibility: labels on every input, visible focus, char counters announced politely, keyboard-operable popovers, and the 4.5:1 contrast rule. Peacock & Marigold tokens only. Avoid the generic-AI tells listed in v1.
- **Report:** routes and tabs implemented, the tab matrix per role, and screenshots are optional.

## W4: Portal "My dental record" + printable case sheet
- **Owner:** ui-engineer (portal + print). **Wave:** 2. **dependsOn:** W1, W2.
- **Files (edit):** `src/app/(portal)/portal/history/page.tsx`; `src/components/portal/nav.ts` (label "My record"); `src/server/portal/actions.ts` (**only** `saveAdmissionAction`: before `saveMedicalHistory`, read the previous row and add an audit `patient.medical_history.update` with `{ fields, source: "portal" }` when the fields changed).
- **Files (new):** `src/components/portal/record/{wording.ts,problem-list.tsx,treatment-journey.tsx,payments-summary.tsx}`; `src/app/(print)/print/patient/[id]/page.tsx`.
- **Tests (new):** `tests/components/portal/record-wording.test.ts` (pure helpers in `wording.ts`: status labels, tooth display "Lower left first molar (36)", "Estimate ₹X, paid ₹Y" strings).
- **Contract:** spec §7.2, §7.3, `getPortalRecord(patientId)`, `getCaseSheet(patientId, viewer)`, `PROBLEM_STATUS[].patientLabel`, `toothName`. Portal ownership comes from `getPortalContext(searchParams)` only. Print access comes from `documentViewer(id, "clinical")` (read-only import from `print/access.ts`).
- **Instructions:**
  1. Keep the existing visits timeline and `ToothMap` on `/portal/history`. Add the sections in the spec's order, mobile-first. "Book your next sitting" uses the `accent` button and links to `withP("/portal/book", id)`.
  2. Never render internal content (spec §4.3). Rely on `getPortalRecord`, which already strips it. Don't query `PatientNote` or `PatientProblem.notes` anywhere in the portal.
  3. The print page renders the staff or patient variant. It audits `patient.print` with `{ variant }`, using `actor: patientActor(account)` for patients. The footer reads "Confidential health record. Generated {IST}". Use `notFound()` for no access.
- **Report:** the screens changed and the confirmed exclusions.

## W5: Carry plan-item links through the invoice builder
- **Owner:** dashboard-engineer (business/billing). **Wave:** 2. **dependsOn:** W1, W2. **Gate: the v1 billing/CMS agent has finished.**
- **Files (edit):** `src/server/admin/money.ts`, `src/server/admin/billing.ts`, `src/server/admin/billing-actions.ts`, `src/components/dashboard/business/invoice-builder.tsx`.
- **Tests (new):** `tests/dashboard/business/plan-billing.test.ts`.
- **Contract:** `InvoiceItem.planItemId` (W1); `InvoiceLine.planItemId?: string | null` accepted by `createInvoice` (W2). `getBuilderPrefill` lines gain `planItemId: string | null`. `DraftLine` and `PaiseLine` gain `planItemId?: string | null`, and `draftLinesToPaise` preserves it.
- **Instructions:**
  1. The prefill from `?planItems=` sets `planItemId` per line. The builder keeps it as hidden line state, and drops it if the user changes that line's service.
  2. `createInvoiceAction`: every non-null `planItemId` must belong to a non-deleted plan of the same patient. Otherwise `fail("A treatment item on this invoice doesn't belong to this patient.")`. After success, also `revalidatePath("/admin/patients/" + patientId)`.
  3. Don't touch payment or refund logic.
- **Report:** the changed signatures.

## W6: DB integration tests
- **Owner:** test-engineer. **Wave:** 2. **dependsOn:** W1, W2.
- **Files (new):** `tests/integration/patient-360/{ledger-invariant,timeline-visibility,portal-record,actions-authz}.test.ts`, `tests/factories/patient-360.ts`.
- **Contract:** W2 loaders and actions (spec §6.8–6.9), the seeded data from W1, and the existing `patientBalance`, `recordManualPayment` and `applyRefund`.
- **Instructions:**
  1. Ledger invariant for every seeded patient: final balance = `summary.outstanding` = `patientBalance()`. Fixture flow: invoice, then cash payment, then partial refund, with ledger entries checked.
  2. Timeline per role (ADMIN, DOCTOR, RECEPTIONIST viewers): kinds present or absent. Spy on `db.invoice.findMany` and `db.payment.findMany` to show a DOCTOR viewer triggers no billing queries. Cursor walk equals one big page.
  3. Portal record: hidden problem absent, no `notes` keys on problems, plan `paid` ≤ invoice `amountPaid`.
  4. Actions: mock `@/server/auth/session` per role. Cover RBAC refusals, IDOR (ids of another patient), opt-out messaging, and that audit `details` contain no free text. Use your own fixture patients and delete them afterwards. Never reseed.
- **Report:** pass/fail plus any contract mismatch, with the owner to fix it.

## W7: End-to-end journeys
- **Owner:** test-engineer. **Wave:** 3. **dependsOn:** W3, W4, W5.
- **Files (new):** `tests/e2e/patient-360/staff-patient-360.spec.ts`, `tests/e2e/patient-360/portal-my-record.spec.ts`. Import `tests/e2e/fixtures/**` and `tests/e2e/pages/**` read-only.
- **Instructions:**
  1. Staff: admin covers acceptance criteria 1, 4, 5, 7 and 9. Receptionist covers 2 and 10. Doctor covers 3.
  2. Portal: Priya's OTP flow covers criterion 12, including "Download my record" and the absence of "Suspected bruxism".
  3. Use role-based locators and the label texts from spec §7. The integrator runs these against the running app.
- **Report:** spec results, plus flaky or blocked items.

---

## Workstream summary

| id | owner | title | wave | dependsOn |
|---|---|---|---|---|
| W1 | db-engineer | Schema, migration, seed | 1 | none |
| W2 | api-engineer | Patient 360 server module | 1 | W1 (soft: schema.prisma for client generation) |
| W3 | dashboard-engineer | Staff Patient 360 UI | 2 | W1, W2 |
| W4 | ui-engineer | Portal "My dental record" + case sheet print | 2 | W1, W2 |
| W5 | dashboard-engineer | Plan-item links in invoice builder (gated on billing agent) | 2 | W1, W2 |
| W6 | test-engineer | DB integration tests | 2 | W1, W2 |
| W7 | test-engineer | E2E journeys | 3 | W3, W4, W5 |

## Review focus (for the fan-out after integration)
- **security-auditor:**
  - viewer-based loading, so no data fetched that the viewer can't see
  - IDOR in every new action and in `/print/patient/[id]`
  - portal exclusions (spec §4.3)
  - audit details free of text
  - no PII in logs
- **code-reviewer:**
  - the ledger invariant and CLOSURE semantics
  - cursor paging ties
  - recall month-end maths
  - `resolvedAt` transitions
  - plan-item status on link and unlink
- **perf-a11y-auditor:**
  - timeline and ledger query counts (one query per source, indexed)
  - `Suspense` per tab
  - tab bar overflow on mobile
  - focus management in popovers and composers
