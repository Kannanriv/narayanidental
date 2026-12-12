# Spec: Patient 360 (complete patient profile) and "My dental record"

Date: 2026-10-25. Owner: dental-architect. Build plan: [docs/plans/patient-360.md](../plans/patient-360.md). Terms: [docs/GLOSSARY.md](../GLOSSARY.md). Decision record: [docs/adr/0001-problem-list-as-own-model.md](../adr/0001-problem-list-as-own-model.md).

> User request: "Build a patient profile, their treatment, their problem, history, payments and many more."

## 1. Problem

v1 has a per-patient page (`/admin/patients/[id]`) with nine tabs, but the record is scattered:
- **No problem list.** Complaints and diagnoses exist only as free text on each Visit, so nobody can see "what is still wrong with this patient" or "which plan item fixes which problem".
- **No single history.** Appointments, visits, procedures, prescriptions, documents, invoices, payments and messages each sit in their own tab. Staff can't answer "what happened with this patient last month?" in one place.
- **Thin financials.** The Invoices tab has a list and a balance. There's no ledger, running balance, refunds, method breakdown, or plan-level estimate vs billed vs paid. Plan items can't be traced to invoice lines at all.
- **No staff memory.** There's one free-text `Patient.notes` field. There are no authored, timestamped, pinnable notes, no tags (VIP, Anxious…), and no recall setting.
- **No communication log on the patient,** and no way to message the patient from the record.
- **Weak header.** There are no key stats: last and next visit, visit count, no-shows, lifetime billed and paid, recall due.
- **Medical-history changes aren't attributable.** The audit row has no field list, so "who changed the allergy and when" can't be answered.
- **The portal history** lists visits and plans, but has no problem list, no plan-level payment status, no payments summary, and no way to download "my record" (DPDP right to access).

## 2. Users and roles affected

Permission matrix (unchanged, `src/server/auth/permissions.ts`): ADMIN `*`; DOCTOR `patients, appointments, clinical`; RECEPTIONIST `patients, appointments, billing, enquiries, notifications`; ACCOUNTANT `billing, refunds, reports` (no `patients`, so no access to the patient profile; this is deliberate data minimisation).

| Section | View requires | Edit requires |
|---|---|---|
| Header, tags, family, recall, non-financial stats | `patients` | tags/recall: `patients` |
| Clinical alerts banner | `patients` (safety: front desk must see it) | via medical history: `patients` (existing) |
| Financial stats in header, **Account** tab, plan billed/paid columns | `patients` + `billing` | invoices/payments: existing billing flows (`billing`) |
| **Problems** tab, active problems on overview | `clinical` | `clinical` |
| **Treatment** (plans) journey | `clinical` | `clinical` (link item to problem/appointment) |
| **Timeline** | `patients`; each event kind is filtered by viewer (see 6.1) | none |
| **Notes**: `ALL_STAFF` notes | `patients` | create: `patients`; delete: author or ADMIN |
| **Notes**: `CLINICAL` notes | `patients` + `clinical` | create/pin/delete: `clinical` (delete: author or ADMIN) |
| **Messages** log | `patients` | send: `notifications` (so DOCTOR can read but not send) |
| **Medical history** + change log + consent | `patients` | `patients` (existing) |
| Case sheet print `/print/patient/[id]` | staff `clinical`, or the owning Patient Account | none |
| Portal "My dental record" | owning Patient Account (`getPortalContext`, `?p=` validated) | none |

## 3. Domain terms (new or sharpened; full list in GLOSSARY)

Problem · Staff note · Patient tag · Recall / recall interval · Ledger · Outstanding balance · Billed (for a plan) · Timeline · Case sheet · Patient 360 / My dental record. Plan items can now **address a Problem**, be **scheduled into an Appointment**, and be **billed on an Invoice line**.

## 4. Sensitive data (India DPDP Act 2023)

**Personal and health data touched:** Patient identity (name, phone, email, DOB, address, emergency contact); medical history (conditions, allergies, medications, pregnancy, habits); `PatientProblem.title/patientTitle/notes/teeth`; `PatientNote.body` (may contain health or behavioural detail); `Patient.tags` (e.g. "Anxious", "Needs premedication" are health-adjacent); Notification `to`/`body`; financial records.

**Rules:**
1. **Never log PII.** No `console.*` with names, phones, note bodies, problem text or message bodies. Audit `details` hold ids, enums, field **names**, counts and amounts only. They never hold free text or values (exception: tags, which are a fixed vocabulary).
2. **Load less, not just hide.** Loaders take the viewer and **don't query** sections the viewer can't see (e.g. no invoice query for a DOCTOR, no problem query for a RECEPTIONIST).
3. **Patients never see:** staff notes, `PatientProblem.notes`, problems with `visibleToPatient=false`, tags, `Visit.clinicalNotes`, unshared documents, failed payment attempts, the message log, or the audit log.
4. **IDOR:** every action re-loads the target row with `patientId` in the `where` (problem, note, plan item, appointment, visit), and the patient must not be soft-deleted. Portal pages use `getPortalContext()` only. The print page uses `documentViewer(patientId, "clinical")`.
5. **Audit every mutation** (names in 7.5). Printing or downloading a case sheet is audited as `patient.print` with `{ variant: "staff" | "patient" }`. This is the DPDP access-request trail.
6. **Soft delete:** `PatientProblem` and `PatientNote` have `deletedAt`. Every read filters `deletedAt: null`.
7. **Right to access:** the patient can download their record from the portal (patient variant of the case sheet). A full clinical copy (with clinical notes) is a staff-assisted request: staff print the staff variant, which is audited.
8. **Paginate:** timeline 30 per page (cursor), ledger 25, notes 20, messages 20.

## 5. Data model changes (Prisma; exact names, owner: db-engineer)

Migration name: `patient_360`. Additive only; no data backfill needed beyond defaults.

```prisma
enum ProblemKind {
  COMPLAINT
  DIAGNOSIS
}

enum ProblemStatus {
  ACTIVE
  MONITORING
  RESOLVED
}

enum ProblemSeverity {
  MILD
  MODERATE
  SEVERE
}

enum NoteVisibility {
  ALL_STAFF
  CLINICAL
}

/// Problem list entry (chief complaint or diagnosis tracked over time). See docs/adr/0001.
model PatientProblem {
  id               String          @id @default(cuid())
  patientId        String
  patient          Patient         @relation(fields: [patientId], references: [id], onDelete: Cascade)
  visitId          String?
  visit            Visit?          @relation(fields: [visitId], references: [id], onDelete: SetNull)
  recordedById     String?
  recordedBy       User?           @relation("ProblemRecordedBy", fields: [recordedById], references: [id], onDelete: SetNull)
  kind             ProblemKind     @default(DIAGNOSIS)
  title            String          // clinical wording, <= 150
  patientTitle     String?         // plain-language wording for the portal, <= 150; falls back to title
  teeth            Int[]           @default([]) // FDI, validated with isValidTooth
  severity         ProblemSeverity @default(MODERATE)
  status           ProblemStatus   @default(ACTIVE)
  onsetDate        DateTime?       @db.Date
  resolvedAt       DateTime?
  notes            String?         // internal, never shown to patients, <= 2000
  visibleToPatient Boolean         @default(true)
  createdAt        DateTime        @default(now())
  updatedAt        DateTime        @updatedAt
  deletedAt        DateTime?
  planItems        TreatmentPlanItem[]

  @@index([patientId, status])
}

/// Internal staff note on a patient. Never shown to patients. Immutable except pin/unpin and soft delete.
model PatientNote {
  id         String         @id @default(cuid())
  patientId  String
  patient    Patient        @relation(fields: [patientId], references: [id], onDelete: Cascade)
  authorId   String?
  author     User?          @relation("PatientNoteAuthor", fields: [authorId], references: [id], onDelete: SetNull)
  body       String         // <= 2000
  pinned     Boolean        @default(false)
  visibility NoteVisibility @default(ALL_STAFF)
  createdAt  DateTime       @default(now())
  updatedAt  DateTime       @updatedAt
  deletedAt  DateTime?

  @@index([patientId, pinned, createdAt])
}
```

Field and relation additions to existing models:

| Model | Add |
|---|---|
| `Patient` | `tags String[] @default([])`; `recallIntervalMonths Int @default(6)` (0 = no recall); relations `problems PatientProblem[]`, `staffNotes PatientNote[]` (the name `notes` is taken by the existing `notes String?` desk note, which stays and is shown as "Registration note") |
| `User` | `problemsRecorded PatientProblem[] @relation("ProblemRecordedBy")`; `patientNotes PatientNote[] @relation("PatientNoteAuthor")` |
| `Visit` | `problems PatientProblem[]` |
| `Appointment` | `planItems TreatmentPlanItem[]` |
| `TreatmentPlanItem` | `problemId String?` + `problem PatientProblem? @relation(fields: [problemId], references: [id], onDelete: SetNull)`; `appointmentId String?` + `appointment Appointment? @relation(fields: [appointmentId], references: [id], onDelete: SetNull)`; `invoiceItems InvoiceItem[]`; `@@index([problemId])`, `@@index([appointmentId])` |
| `InvoiceItem` | `planItemId String?` + `planItem TreatmentPlanItem? @relation(fields: [planItemId], references: [id], onDelete: SetNull)`; `@@index([planItemId])` |
| `Notification` | `@@index([patientId, createdAt])` |

**Seed additions** (`prisma/seed.ts`; add `"PatientProblem"`, `"PatientNote"` to `TABLES`):
- Tags: Priya `["VIP"]`; Lakshmi `["Senior citizen", "Needs premedication"]`; Rajesh `["Anxious"]`. Karthik `recallIntervalMonths: 3`. One other patient `0`.
- Problems: Priya: "Irreversible pulpitis", teeth [36], SEVERE, RESOLVED (resolvedAt = RCT done time), patientTitle "Deep decay that reached the nerve", visit = RCT visit; the RCT and both crown items get `problemId`. "Dental caries", [47], MODERATE, RESOLVED, links the filling item. "Dentine hypersensitivity", [], MILD, MONITORING. "Suspected bruxism", [], MILD, MONITORING, `visibleToPatient: false`, notes "Wear facets on canines; review night guard". Lakshmi: "Missing teeth", [26, 46], MODERATE, ACTIVE, linked to all implant plan items. Rajesh: "Impacted third molar" on the wisdom tooth used in his storyline, RESOLVED or ACTIVE to match the storyline. Karthik: "Malocclusion (relapse after braces)", [], MODERATE, ACTIVE, linked to the aligner items.
- Notes: Priya pinned ALL_STAFF "Prefers evening slots after 6 PM. Call before rescheduling." (front desk author). Lakshmi pinned CLINICAL "Check fasting sugar before each surgical sitting." (Dr. Arjun). Rajesh ALL_STAFF unpinned "Nervous patient: offer topical anaesthetic and explain each step."
- `InvoiceItem.planItemId`: link each storyline invoice line to the plan item done at that appointment (priya-rct, priya-fill, priya-crown, lak-plan, lak-46, lak-26, kar-records, kar-stage1). Plans may need to be created before invoices, or the invoice items updated afterwards.
- `TreatmentPlanItem.appointmentId`: SCHEDULED items link to their upcoming storyline appointment where one exists.
- AuditLog: one `patient.medical_history.update` row for Lakshmi, `details: { fields: ["conditions", "medications"], source: "staff" }`, by Dr. Arjun, 30 days ago.

## 6. Server module: `src/server/patients/**` (owner: api-engineer)

**Design.** The pure modules below take plain TypeScript inputs and return results. They don't import `@/lib/db`, `server-only` or Prisma runtime values (`import type` from `@prisma/client` is allowed), so they're unit-testable and safe to use in client components. The thin loaders in `queries.ts` (`import "server-only"`) fetch rows, map them into those inputs, and call the pure functions. Callers authorize first; loaders also filter by viewer (defence in depth).

Existing modules stay as they are: `@/server/patients/service` (unchanged), `@/server/clinical/{queries,format,alerts,dental-chart}` (reused, not duplicated: `medicalAlerts`, `planProgress`, `toothName`, `isValidTooth`, `doctorLabel`, `PLAN_STATUS`).

### 6.0 `access.ts` (pure)
```ts
import type { Role } from "@prisma/client";
export type StaffViewer = { kind: "staff"; userId: string; role: Role; clinical: boolean; billing: boolean; notifications: boolean; isAdmin: boolean };
export type PatientViewer = { kind: "patient" };
export type RecordViewer = StaffViewer | PatientViewer;
export function staffViewer(user: { id: string; role: Role }): StaffViewer; // uses can() from @/server/auth/permissions
export function canSeeNote(viewer: StaffViewer, visibility: "ALL_STAFF" | "CLINICAL"): boolean;
export function canDeleteNote(viewer: StaffViewer, authorId: string | null): boolean; // author or ADMIN
```

### 6.1 `timeline.ts` (pure)
```ts
export const TIMELINE_KINDS = ["APPOINTMENT","VISIT","PROCEDURE","PROBLEM","PLAN","PRESCRIPTION","DOCUMENT","INVOICE","PAYMENT","REFUND","MESSAGE","REVIEW","NOTE","MEDICAL_HISTORY"] as const;
export type TimelineKind = (typeof TIMELINE_KINDS)[number];
export const TIMELINE_FILTERS: Record<"all" | "clinical" | "appointments" | "billing" | "communication" | "notes", TimelineKind[]>;
//   clinical: VISIT, PROCEDURE, PROBLEM, PLAN, PRESCRIPTION, DOCUMENT, MEDICAL_HISTORY
//   appointments: APPOINTMENT · billing: INVOICE, PAYMENT, REFUND · communication: MESSAGE, REVIEW · notes: NOTE
export type Tone = "neutral" | "peacock" | "success" | "warning" | "danger" | "marigold" | "info";
export type TimelineEvent = {
  id: string;            // `${kind}:${sourceId}` (+ `:resolved` for problem resolution events)
  kind: TimelineKind;
  at: Date;
  title: string;         // sentence case, no middle dots, e.g. "Root canal treatment on 36"
  detail: string | null; // one line, already truncated to 160 chars
  tone: Tone;
  status?: { label: string; tone: Tone };
  href: string | null;   // staff links (see below)
  amountPaise?: number;
  teeth?: number[];
  actor?: string | null; // doctor or staff display name
};
export type TimelineCursor = { at: string; id: string }; // at = ISO string
export function encodeCursor(c: TimelineCursor): string;  // base64url JSON
export function decodeCursor(s: string | null | undefined): TimelineCursor | null; // null on garbage
export function visibleKinds(viewer: StaffViewer): Set<TimelineKind>;
//   no clinical → drop VISIT, PROCEDURE, PROBLEM, PLAN, PRESCRIPTION
//   no billing → drop INVOICE, PAYMENT, REFUND
//   DOCUMENT, APPOINTMENT, MESSAGE, REVIEW, NOTE, MEDICAL_HISTORY → any staff with `patients`
//   (NOTE events are further filtered per note by canSeeNote)
export type TimelineSources = {
  appointments: { id: string; code: string; startAt: Date; status: AppointmentStatus; serviceName: string | null; doctorName: string | null; cancelReason: string | null }[];
  visits: { id: string; date: Date; chiefComplaint: string | null; diagnosis: string | null; treatmentDone: string | null; doctorName: string | null }[];
  toothRecords: { id: string; createdAt: Date; tooth: number; condition: string; procedure: string | null; visitId: string | null }[];
  problems: { id: string; createdAt: Date; resolvedAt: Date | null; title: string; teeth: number[]; status: ProblemStatus; severity: ProblemSeverity; recordedBy: string | null }[];
  plans: { id: string; createdAt: Date; title: string; status: PlanStatus; estimatePaise: number; doctorName: string | null }[];
  prescriptions: { id: string; code: string; createdAt: Date; medicines: string[]; doctorName: string | null }[];
  documents: { id: string; createdAt: Date; title: string; type: DocumentType; fileId: string; sharedWithPatient: boolean }[];
  invoices: { id: string; number: string; issuedAt: Date; status: InvoiceStatus; total: number; isAdvance: boolean }[];
  payments: { id: string; receiptNo: string; invoiceId: string; invoiceNumber: string; at: Date; amount: number; method: PaymentMethod; status: PaymentStatus; failureReason: string | null }[];
  refunds: { id: string; paymentId: string; invoiceId: string; createdAt: Date; amount: number; status: string }[];
  messages: { id: string; createdAt: Date; channel: NotificationChannel; template: string; status: string; body: string }[];
  reviews: { id: string; createdAt: Date; rating: number; status: ReviewStatus }[];
  notes: { id: string; createdAt: Date; body: string; pinned: boolean; visibility: NoteVisibility; author: string | null }[];
  medicalHistory: { id: string; createdAt: Date; actor: string; fields: string[] }[]; // from AuditLog
};
export type TimelinePage = { events: TimelineEvent[]; nextCursor: string | null };
export function buildTimeline(
  src: Partial<TimelineSources>,
  viewer: StaffViewer,
  opts: { patientId: string; kinds?: TimelineKind[]; cursor?: TimelineCursor | null; pageSize?: number /* default 30, max 100 */ },
): TimelinePage;
```
Rules:
- Sort by `at` desc, then `id` desc. Keep events strictly "older" than the cursor tuple `(at, id)`. Return `pageSize` events, with `nextCursor` set when more remain.
- Drop any kind not in `visibleKinds(viewer) ∩ opts.kinds`, and notes failing `canSeeNote`.
- Event times: APPOINTMENT `startAt`; VISIT `date`; PROCEDURE `createdAt`; PROBLEM `createdAt` (plus a second "Resolved" event at `resolvedAt`); PLAN `createdAt`; INVOICE `issuedAt` (DRAFT excluded); PAYMENT `paidAt ?? createdAt`; REFUND `createdAt`.
- PAYMENT status: SUCCESS, REFUNDED and PARTIALLY_REFUNDED show as "Payment received". FAILED shows with tone `danger` (staff only by construction). PENDING is excluded.
- `detail` texts are truncated at 160 chars. NOTE and MESSAGE bodies appear in `detail` (staff only).
- `href` map (staff): APPOINTMENT `/admin/appointments/{id}`; VISIT `/admin/patients/{pid}?tab=visits#visit-{id}`; PROCEDURE `…?tab=chart`; PROBLEM `…?tab=problems#problem-{id}`; PLAN `…?tab=plans#plan-{id}`; PRESCRIPTION `/print/prescription/{id}`; DOCUMENT `/api/files/{fileId}`; INVOICE `/admin/billing/{id}`; PAYMENT/REFUND `/admin/billing/{invoiceId}`; MESSAGE `…?tab=messages`; NOTE `…?tab=notes#note-{id}`; MEDICAL_HISTORY `…?tab=history`; REVIEW `/admin/cms/reviews`.

### 6.2 `financials.ts` (pure)
```ts
export type LedgerInvoice = { id: string; number: string; status: InvoiceStatus; issuedAt: Date; updatedAt: Date; dueDate: Date | null; total: number; amountPaid: number; discount: number; isAdvance: boolean; items: { id: string; amount: number; planItemId: string | null }[] };
export type LedgerPayment = { id: string; receiptNo: string; invoiceId: string; amount: number; method: PaymentMethod; status: PaymentStatus; paidAt: Date | null; createdAt: Date; refunds: { id: string; amount: number; createdAt: Date; reason: string | null; status: string }[] };
export type LedgerEntry = {
  id: string;                 // `${type}:${sourceId}`
  at: Date;
  type: "INVOICE" | "PAYMENT" | "REFUND" | "CLOSURE";
  ref: string;                // invoice number / receipt number
  description: string;        // "Invoice INV-2026-00012", "Payment by UPI", "Refund on RCP-000031", "Invoice cancelled" / "Closed after refund"
  invoiceId: string;
  method?: PaymentMethod;
  debit: number;              // paise
  credit: number;             // paise
  balance: number;            // running balance after this entry (paise; positive = patient owes)
};
export type FinancialSummary = {
  billed: number;      // Σ total of invoices not DRAFT/CANCELLED
  discounts: number;   // Σ discount of the same set
  paid: number;        // Σ amount of payments with status SUCCESS | REFUNDED | PARTIALLY_REFUNDED
  refunded: number;    // Σ refund amounts
  netPaid: number;     // paid − refunded
  outstanding: number; // Σ max(0, total − amountPaid) over ISSUED | PARTIALLY_PAID   (== existing patientBalance)
  overdue: number;     // part of outstanding whose dueDate < now
  openInvoices: number;
  lastPaymentAt: Date | null;
  byMethod: { method: PaymentMethod; paid: number; refunded: number }[]; // only methods with paid > 0, sorted by paid desc
};
export type PlanFinancials = { planId: string; estimate: number; doneValue: number; billed: number; paid: number; unbilledDone: number };
export function buildLedger(invoices: LedgerInvoice[], payments: LedgerPayment[]): LedgerEntry[]; // oldest first
export function summarizeFinancials(invoices: LedgerInvoice[], payments: LedgerPayment[], now: Date): FinancialSummary;
export function allocatePaidToLines(invoice: Pick<LedgerInvoice, "amountPaid" | "items">): Map<string, number>; // lineId → paise, pro rata by amount, largest remainder, Σ == min(amountPaid, Σ amounts)
export function planFinancials(plans: { id: string; items: { id: string; status: PlanItemStatus; cost: number }[] }[], invoices: LedgerInvoice[]): Map<string, PlanFinancials>;
```
Ledger rules:
- DRAFT invoices are ignored.
- Every other invoice is a debit of `total` at `issuedAt`.
- Payments with status SUCCESS, REFUNDED or PARTIALLY_REFUNDED are a credit of `amount` at `paidAt ?? createdAt`. PENDING and FAILED payments are ignored.
- Each Refund is a debit at `createdAt`.
- CANCELLED and REFUNDED invoices get a CLOSURE credit of `total − amountPaid` at `updatedAt`, when that is non-zero.
- Ties on time order as INVOICE, then PAYMENT, then REFUND, then CLOSURE, then `id`.
- **Invariant:** the final `balance` equals `summarizeFinancials(...).outstanding`. A DB integration test checks this for every seeded patient.

Plan rules:
- `estimate` = Σ cost of non-SKIPPED items. `doneValue` = Σ cost of DONE items.
- `billed` = Σ `InvoiceItem.amount` linked to the plan's items, on invoices that aren't DRAFT or CANCELLED.
- `paid` = Σ `allocatePaidToLines` over those lines.
- `unbilledDone` = Σ cost of DONE items that have no linked line.

### 6.3 `stats.ts` (pure)
```ts
export type StatsAppointment = { id: string; startAt: Date; status: AppointmentStatus; serviceName: string | null; doctorName: string | null; hasVisit: boolean };
export type PatientStats = {
  firstVisitAt: Date | null; lastVisitAt: Date | null; visitCount: number;
  appointmentCount: number; noShowCount: number; cancelledCount: number;
  nextAppointment: { id: string; startAt: Date; status: AppointmentStatus; serviceName: string | null; doctorName: string | null } | null;
  recallDue: string | null;  // IST date "YYYY-MM-DD"
  recallOverdue: boolean;    // recallDue < today IST and no nextAppointment
};
export function computePatientStats(input: { appointments: StatsAppointment[]; visitDates: Date[]; recallIntervalMonths: number; now: Date }): PatientStats;
export function addMonthsToDateStr(dateStr: string, months: number): string; // clamps day (31 Jan + 1 → 28/29 Feb)
```
Rules:
- A "visit" is a Visit row, or a COMPLETED appointment without a Visit. `visitCount` = visits + completed appointments with `hasVisit=false`.
- `nextAppointment` = the earliest appointment with status REQUESTED, CONFIRMED or CHECKED_IN and `startAt >= now`.
- `recallDue` = `addMonthsToDateStr(istDateStr(lastVisitAt), interval)`. It is null when the interval is 0 or there is no visit.

### 6.4 `problems.ts` (pure)
```ts
export const PROBLEM_STATUS: Record<ProblemStatus, { label: string; tone: Tone; patientLabel: string }>;
//   ACTIVE "Active" / "Being treated"; MONITORING "Monitoring" / "Keeping an eye on it"; RESOLVED "Resolved" / "Resolved"
export const PROBLEM_SEVERITY: Record<ProblemSeverity, { label: string; tone: Tone }>;
export const COMMON_PROBLEMS: { title: string; patientTitle: string; kind: ProblemKind }[]; // ~12 quick picks: Dental caries, Irreversible pulpitis, Periapical abscess, Gingivitis, Chronic periodontitis, Impacted third molar, Fractured tooth, Missing tooth, Dentine hypersensitivity, Malocclusion, Bruxism, Mobile tooth
export function sortProblems<T extends { status: ProblemStatus; severity: ProblemSeverity; createdAt: Date; resolvedAt: Date | null }>(list: T[]): T[];
//   ACTIVE (SEVERE→MILD, newest first), then MONITORING, then RESOLVED by resolvedAt desc
export function parseTeeth(input: string): { teeth: number[] } | { error: string }; // "36, 37 46" → [36, 37, 46]; unique, sorted, isValidTooth, max 32
export type PortalProblem = { id: string; title: string; teeth: number[]; status: ProblemStatus; statusLabel: string; since: Date | null };
export function toPortalProblem(p: { id: string; title: string; patientTitle: string | null; teeth: number[]; status: ProblemStatus; onsetDate: Date | null; createdAt: Date; visibleToPatient: boolean; deletedAt?: Date | null }): PortalProblem | null; // null if hidden/deleted; never exposes notes
```

### 6.5 `medical-history.ts` (pure)
```ts
export const MEDICAL_FIELDS = ["conditions","allergies","medications","pastDentalHistory","pregnant","smoker","alcohol","bleedingDisorder","consentSigned","consentName"] as const;
export type MedicalField = (typeof MEDICAL_FIELDS)[number];
export const MEDICAL_FIELD_LABEL: Record<MedicalField, string>; // "Allergies", "Conditions", …
export function medicalHistoryChanges(prev: Partial<Record<MedicalField, unknown>> | null, next: Partial<Record<MedicalField, unknown>>): MedicalField[];
//   null prev → every non-empty field of next; arrays compared order-insensitively; "" ≡ null
```

### 6.6 `profile.ts` (pure)
```ts
export const PATIENT_TAGS = ["VIP","Senior citizen","Anxious","Gag reflex","Needs premedication","Wheelchair access","Prefers Tamil","Prefers Hindi","Staff family"] as const;
export type PatientTag = (typeof PATIENT_TAGS)[number];
export const RECALL_INTERVALS = [0, 3, 6, 12] as const; // months; 0 = "Don't recall"
```

### 6.7 `schemas.ts` (zod 4, pure)
```ts
export const problemSchema;    // { kind: enum, title: 2..150, patientTitle?: ≤150→null, teeth: string→number[] via parseTeeth, severity: enum, status: enum, onsetDate?: "YYYY-MM-DD" not future →null, notes?: ≤2000→null, visibleToPatient: boolean, visitId?: ≤40→null }
export const noteSchema;       // { body: 1..2000 trimmed, visibility: enum default ALL_STAFF, pinned: boolean }
export const profileExtrasSchema; // { tags: PatientTag[] (unknown values rejected, max 9), recallIntervalMonths: one of RECALL_INTERVALS (coerced) }
export const messageSchema;    // { channel: "SMS" | "WHATSAPP", template: "GENERAL" | "RECALL", message: required 1..480 when GENERAL, ignored for RECALL }
export const planItemLinkSchema; // { itemId: 1..40, problemId?: ≤40→null, appointmentId?: ≤40→null }
```

### 6.8 `queries.ts` (server-only loaders; callers authorize first)
```ts
export type NoteView = { id: string; body: string; pinned: boolean; visibility: NoteVisibility; author: string | null; createdAt: Date; canDelete: boolean };
export type ProblemView = { id: string; kind: ProblemKind; title: string; patientTitle: string | null; teeth: number[]; severity: ProblemSeverity; status: ProblemStatus; onsetDate: Date | null; resolvedAt: Date | null; notes: string | null; visibleToPatient: boolean; createdAt: Date; recordedBy: string | null; visit: { id: string; date: Date } | null; planItems: { id: string; planId: string; planTitle: string; description: string; status: PlanItemStatus }[] };
export type JourneyItem = { id: string; description: string; tooth: string | null; serviceName: string | null; sitting: number; cost: number; status: PlanItemStatus; doneAt: Date | null; appointment: { id: string; code: string; startAt: Date; status: AppointmentStatus } | null; problem: { id: string; title: string } | null; billed: boolean };
export type JourneyPlan = { id: string; title: string; status: PlanStatus; notes: string | null; createdAt: Date; doctorName: string | null; progress: { done: number; total: number; pct: number }; financials: PlanFinancials | null; sittings: { sitting: number; items: JourneyItem[] }[]; nextItem: JourneyItem | null };
export type Patient360Summary = {
  patient: PatientWithHistory; // shape of clinical/queries getPatient (now incl. tags, recallIntervalMonths)
  alerts: MedicalAlert[];
  family: { id: string; name: string; relation: string; patientCode: string }[];
  stats: PatientStats;
  financial: FinancialSummary | null;   // null unless viewer.billing (no invoice query otherwise)
  pinnedNotes: NoteView[];              // max 3, visibility-filtered
  activeProblems: ProblemView[];        // ACTIVE + MONITORING, max 5; [] unless viewer.clinical
  activePlans: JourneyPlan[];           // PROPOSED/ACCEPTED/IN_PROGRESS, max 3; [] unless viewer.clinical; financials null unless billing
  counts: { activeProblems: number; notes: number; documents: number };
};
export function getPatient360Summary(patientId: string, viewer: StaffViewer): Promise<Patient360Summary | null>; // null if missing or soft-deleted
export function getPatientTimeline(patientId: string, viewer: StaffViewer, opts: { kinds?: TimelineKind[]; cursor?: string | null; pageSize?: number }): Promise<TimelinePage>;
//   loads only visible sources; each source: where at <= cursor.at, orderBy at desc, take pageSize + 1
export function getPatientProblems(patientId: string): Promise<ProblemView[]>; // sorted by sortProblems; caller ensures clinical
export function getTreatmentJourney(patientId: string, viewer: StaffViewer): Promise<JourneyPlan[]>; // caller ensures clinical; billed/financials only when viewer.billing
export function getPatientLedger(patientId: string, opts: { page: number; pageSize?: number /* 25 */ }): Promise<{
  summary: FinancialSummary; entries: LedgerEntry[] /* newest first, paged */; totalEntries: number;
  openInvoices: { id: string; number: string; issuedAt: Date; dueDate: Date | null; total: number; due: number; overdue: boolean }[];
  plans: (PlanFinancials & { title: string; status: PlanStatus })[];
}>; // caller ensures billing; loads ≤ 500 invoices
export function getPatientNotes(patientId: string, viewer: StaffViewer, opts: { page: number; pageSize?: number /* 20 */ }): Promise<{ notes: NoteView[]; total: number }>; // pinned first, then newest
export function getPatientMessages(patientId: string, opts: { page: number; pageSize?: number /* 20 */ }): Promise<{ messages: { id: string; channel: NotificationChannel; template: string; templateLabel: string; body: string; status: string; error: string | null; createdAt: Date }[]; total: number; optIn: { sms: boolean; whatsapp: boolean } }>;
export function getMedicalHistoryLog(patientId: string, take?: number /* 20 */): Promise<{ id: string; at: Date; actor: string; fields: string[] /* labels */; source: "staff" | "portal" }[]>;
//   AuditLog where entity "Patient", entityId patientId, action in ["patient.medical_history.update","patient.create","patient.register"]
export type PortalRecord = {
  problems: PortalProblem[];
  plans: (Omit<JourneyPlan, "financials" | "sittings"> & { estimate: number; paid: number; sittings: { sitting: number; items: Omit<JourneyItem, "problem" | "billed">[] }[] })[]; // non-cancelled
  payments: { billed: number; paid: number; refunded: number; outstanding: number; lastPayment: { at: Date; amount: number; receiptNo: string } | null; openInvoices: number };
  nextAppointment: PatientStats["nextAppointment"];
  recallDue: string | null;
};
export function getPortalRecord(patientId: string): Promise<PortalRecord>; // caller has validated ownership via getPortalContext
export type CaseSheet = { variant: "staff" | "patient"; generatedAt: Date;
  patient: { id: string; patientCode: string; name: string; ageGender: string; phone: string; email: string | null; address: string | null; bloodGroup: string | null; emergency: string | null; registeredAt: Date; tags: string[] /* [] for patient */ };
  alerts: MedicalAlert[];
  medicalHistory: { conditions: string[]; allergies: string | null; medications: string | null; pastDentalHistory: string | null; pregnant: boolean; smoker: boolean; alcohol: boolean; bleedingDisorder: boolean; consentSigned: boolean; consentName: string | null; consentAt: Date | null } | null;
  problems: ProblemView[] | PortalProblem[]; chart: { tooth: number; condition: string; procedure: string | null; at: Date }[] /* latest per tooth, non-Healthy */; plans: JourneyPlan[]; visits: { date: Date; doctorName: string | null; chiefComplaint: string | null; diagnosis: string | null; treatmentDone: string | null; clinicalNotes: string | null /* null for patient */ }[] /* last 20 */; prescriptions: { code: string; date: Date; medicines: { medicine: string; dosage: string; duration: string }[] }[] /* last 10 */; financial: FinancialSummary | null /* patient: always; staff: only billing */ };
export function getCaseSheet(patientId: string, viewer: RecordViewer): Promise<CaseSheet | null>;
```

### 6.9 `actions.ts` ("use server"; form actions; every one: auth → load target with patientId → validate → mutate → audit → revalidatePath(`/admin/patients/${patientId}`))

| Action | Signature | Form fields | Auth | Audit action | Notes |
|---|---|---|---|---|---|
| `saveProblemAction` | `(prev: ActionState, form: FormData) => Promise<ActionState>` | `patientId`, `problemId?`, `kind`, `title`, `patientTitle`, `teeth`, `severity`, `status`, `onsetDate`, `notes`, `visibleToPatient` (checkbox), `visitId` | `clinical` | `problem.create` / `problem.update` `{ patientId, status, severity }` | `recordedById = user.id` on create. Status → RESOLVED sets `resolvedAt = now`; leaving RESOLVED clears it. `visitId` must belong to the patient. Returns `{ ok: true, message: "Problem saved." }` |
| `setProblemStatusAction` | `(form: FormData) => Promise<void>` | `patientId`, `problemId`, `status` | `clinical` | `problem.status` `{ status }` | same `resolvedAt` rule |
| `deleteProblemAction` | `(form: FormData) => Promise<void>` | `patientId`, `problemId` | `clinical` | `problem.delete` | soft delete; also nulls `TreatmentPlanItem.problemId` for its items |
| `addNoteAction` | `(prev, form) => Promise<ActionState>` | `patientId`, `body`, `visibility`, `pinned` | `patients`; `CLINICAL` needs `clinical` | `note.create` `{ patientId, visibility, pinned }` | |
| `toggleNotePinAction` | `(form) => Promise<void>` | `patientId`, `noteId` | `patients` + `canSeeNote` | `note.pin` `{ pinned }` | |
| `deleteNoteAction` | `(form) => Promise<void>` | `patientId`, `noteId` | `canSeeNote` && `canDeleteNote` | `note.delete` | soft delete |
| `updateProfileExtrasAction` | `(prev, form) => Promise<ActionState>` | `patientId`, `tags` (multiple), `recallIntervalMonths` | `patients` | `patient.tags.update` `{ tags, recallIntervalMonths }` | |
| `sendPatientMessageAction` | `(prev, form) => Promise<ActionState>` | `patientId`, `channel`, `template`, `message` | `notifications` | `patient.message` `{ channel, template, length }` | Load patient with account. Opted-out channel → `fail("…has turned off SMS/WhatsApp messages. Call them instead.")`. GENERAL → `sendNotification({ to: patient.phone, template: "GENERAL", vars: { message }, channel, patientId })`. RECALL → vars `{ name: firstName, link: \`${siteUrl()}/portal/book\` }`. Provider status FAILED → `fail("The message couldn't be sent…")` |
| `linkPlanItemAction` | `(form) => Promise<void>` | `patientId`, `itemId`, `problemId` ("" = unlink), `appointmentId` ("" = unlink) | `clinical` | `plan.item.link` `{ problemId, appointmentId }` | Item, problem and appointment must belong to the patient; the appointment can't be CANCELLED or NO_SHOW. Linking an appointment to a PENDING item sets it SCHEDULED; unlinking a SCHEDULED item sets it PENDING |

**Billing service passthrough** (api-engineer, `src/server/billing/service.ts`): `InvoiceLine` gets an optional `planItemId?: string | null`, and `createInvoice` writes it to `InvoiceItem.planItemId`. Nothing else changes; `markPaymentSuccess` is untouched.

**Medical-history change capture** (dashboard-engineer and ui-engineer, in their own action files): before `saveMedicalHistory`, read the previous row, compute `medicalHistoryChanges(prev, next)`, and audit `patient.medical_history.update` with `details: { fields, source: "staff" | "portal" }`. Skip the audit row when `fields` is empty (staff). Portal admission keeps its existing audit row and adds this one when fields changed.

## 7. UI surface

Design system: Peacock & Marigold (`docs/plans/narayani-v1.md`, `.claude/skills/frontend-design/SKILL.md`). The staff console is dense but calm: white cards on enamel, tabular numbers, `formatPaise`, `StatusBadge`/`Badge` tones, sentence case. No ALL-CAPS eyebrows, no "→" in buttons, no middle-dot meta strings, no identical-card grids for stats. The arch avatar stays the signature.

### 7.1 Staff: `/admin/patients/[id]?tab=<key>` (owner: dashboard-engineer)

**Header** (`Patient360Header`, server component). Contents:
- Arch avatar, name, code, age and gender, `tel:` phone, and badges for registration status and tags.
- Actions: Book appointment (`appointments`), Record visit (`clinical`), Add note (`patients`, links to `?tab=notes#new-note`), Send message (`notifications`, links to `?tab=messages`), Print case sheet (`clinical`, opens `/print/patient/{id}` in a new tab), Archive (ADMIN, existing).
- Under that, the existing `MedicalAlerts` banner: prominent, same component used on queue and appointment panels.
- Then a **stat strip**: one `<dl>` row with dividers, not cards. Items: Last visit, Next appointment (relative), Visits, No-shows (warning tone if ≥ 2), Recall due (warning if overdue), and, with billing, Lifetime billed, Paid and Balance due (danger if > 0).

**Tabs.** A pure `patientTabs(viewer)` and `resolveTab(requested, viewer)` live in `src/components/dashboard/patient360/tabs.ts`. `LinkTabs` scrolls horizontally on narrow screens. A count badge is shown where noted.

| key | label | requires | content |
|---|---|---|---|
| `overview` | Overview | `patients` | Left column: Upcoming and recent appointments (existing list), Active problems (clinical; max 5, link to Problems), Treatment in progress (clinical; plan progress bars with the next sitting and its appointment date). Right column: Pinned notes (max 3, quick add), Account snapshot (billing: outstanding, overdue, last payment, "Open account"), Details (existing), Family on this number (with codes), Consent and communication opt-ins |
| `timeline` | Timeline | `patients` | Filter chips (`?f=all\|clinical\|appointments\|billing\|communication\|notes`; hide chips the viewer can't use). Vertical rail grouped by IST month heading. Each event shows an icon per kind, title, detail, status badge, amount, teeth chips, actor and an IST time, linked through `href`. A "Show older" link carries `?cursor=` |
| `problems` | Problems (count: active) | `clinical` | Grouped Active, Monitoring, Resolved. Each row shows title, teeth chips (`toothName` tooltip), severity, status menu (`setProblemStatusAction`), onset, the visit that recorded it, the linked plan items, and the patient-wording and "hidden from patient" indicator. Add/edit form with `COMMON_PROBLEMS` quick picks. `?new=1&visitId=` pre-fills the visit. Anchor `#problem-{id}` |
| `plans` | Treatment | `clinical` | **Journey** per plan: header with status, doctor, and progress. With billing, a line reading "Estimate ₹X, billed ₹Y, paid ₹Z" plus an unbilled-done chip. Sittings are a vertical stepper (Sitting 1, 2…). Each item shows tooth, status control (existing `setPlanItemStatusAction`), linked appointment date, "Addresses" problem, and a billed tick (billing). Each item has a small "Link" popover (`linkPlanItemAction`) with selects for the patient's problems and upcoming appointments. With billing and `unbilledDone > 0`: "Bill completed items" opens `/admin/billing/new?patientId={id}&planItems={ids}`. The existing PlanBuilder for new plans is unchanged. Anchor `#plan-{id}` |
| `visits` | Visits | `clinical` | Existing. Add anchor `#visit-{id}` and an "Add problem" link per visit (`?tab=problems&new=1&visitId=`) |
| `chart` | Dental chart | `clinical` | Existing |
| `prescriptions` | Prescriptions | `clinical` | Existing |
| `documents` | Documents | `patients` | Existing gallery |
| `account` | Account | `billing` | Summary figures: Billed, Discounts, Paid, Refunded, Outstanding, Overdue. Payment-method breakdown as a single stacked bar with a legend (no chart library needed). Open invoices list with due, overdue badge, and these actions: "Record payment" (links to `/admin/billing/{id}`) and "Send payment link" (existing `sendPaymentLinkAction(invoiceId)`). Plan financials table. Ledger table (Date, Description, Ref, Debit, Credit, Balance), newest first, paged with `?page=`. "Create invoice" opens `/admin/billing/new?patientId={id}`. `?tab=invoices` is an alias for this tab |
| `notes` | Notes (count) | `patients` | Composer: textarea with a 2000-char counter, Pin checkbox, and a Visibility select (only when `clinical`). List shows pinned first, then the author and IST timestamp, a "Clinical staff only" badge, and Pin/Unpin and Delete (when allowed). Anchor `#note-{id}`. Paged |
| `messages` | Messages | `patients` | Opt-in status. Composer (only `notifications`) offering Channel, Template (Free text or Recall reminder) and Message with a 480-char counter. Log: channel, template label, status badge (Sent, Logged or Failed with error), IST time, body. Paged |
| `history` | Medical history | `patients` | Existing `MedicalHistoryForm`, plus a "Change history" list ("{actor} updated Allergies, Conditions", IST time, staff or portal) and a Consent panel (signed by, when, CONSENT documents) |
| `edit` | Edit profile | `patients` | Existing `EditPatientForm`, plus a `ProfileExtrasForm` (tag toggles and recall interval select) |

A clinical tab requested by a non-clinical viewer still shows `ClinicalLocked` (existing behaviour). An `account` request without billing falls back to overview.

### 7.2 Portal: "My dental record" (owner: ui-engineer)

- Nav: the History item becomes **"My record"** (`/portal/history`; the URL is unchanged so existing links work).
- `/portal/history` sections, mobile-first:
  1. Heading "{firstName}'s dental record", with a "Download my record" button (opens `/print/patient/{id}` in a new tab).
  2. **What we're treating**: `PortalProblem`s in patient wording, with status labels ("Being treated", "Keeping an eye on it", "Resolved"), teeth shown as plain names via `toothName` ("Lower left first molar (36)"), and "since" dates. Empty state: "No ongoing dental problems recorded."
  3. **Your treatment journey**: one card per plan with progress, a sittings stepper with appointment dates for booked sittings, "Estimate ₹X, paid ₹Y", and a "Book your next sitting" CTA (accent) when the next item has no appointment.
  4. **Payments**: Paid to date, To pay (with a link to `/portal/invoices?status=due`), and Last receipt.
  5. Visits timeline and tooth map (existing; keep).
- The patient never sees the internal-only content listed in section 4.3.

### 7.3 Print: `/print/patient/[id]` (owner: ui-engineer)

An A4 case sheet built with the existing `sheet.tsx` letterhead and print button.
- Access: `documentViewer(id, "clinical")`. That returns "staff" (staff variant) or "patient" (patient variant); null gives `notFound()`.
- The staff variant includes visit clinical notes, problem notes and tags. Its financial section appears only when the staff member has `billing`.
- The patient variant excludes the internal content listed in section 4.3.
- Footer: "Confidential health record. Generated {IST datetime}."
- Each render audits `patient.print` with `{ variant }`. Use `actor: patientActor(account)` for patients.

## 8. Acceptance criteria

1. As ADMIN on Priya Raman's profile, the header shows:
   - VIP tag
   - Stat strip: last visit, next appointment, visit count, no-shows, recall due
   - Billing figures: billed, paid, balance due, where balance due equals the existing `patientBalance()`
2. As RECEPTIONIST on the same patient:
   - No Problems, Treatment, Visits, Chart or Prescriptions tabs; clinical URLs show `ClinicalLocked`
   - The timeline contains no VISIT, PROCEDURE, PROBLEM, PLAN or PRESCRIPTION events, and no CLINICAL notes
   - The Account tab works
   - The message composer is visible
3. As DOCTOR:
   - No Account tab, and no billing figures anywhere (header, plans or timeline)
   - Plans show only the estimate
   - The message log is visible, but there's no composer
   - The loaders run no invoice or payment queries
4. A doctor adds the problem "Periapical abscess" on teeth "36, 37":
   - It appears in Problems (Active), on the Overview and in the Timeline
   - A `problem.create` audit row exists, and its details contain no title text
   - Invalid teeth ("19", "99") are rejected with a field error
5. Linking a PENDING plan item to an upcoming appointment makes it SCHEDULED. The journey shows the appointment date. Unlinking it makes it PENDING again.
6. Ledger: for every seeded patient, the final running balance equals `summary.outstanding` equals `patientBalance()`. Recording a ₹500 cash payment adds a credit and lowers the balance by ₹500. A ₹200 refund adds a debit.
7. Plan financials for Priya's "Root canal and crown on 36" show estimate ₹11,500, plus non-zero billed and paid (from the seeded `planItemId` links). "Bill completed items" appears only when `unbilledDone > 0`.
8. Timeline paging: walking the `?cursor=` pages returns the same events, in the same order, as one 500-event page, with no duplicates.
9. Notes:
   - A RECEPTIONIST can add an ALL_STAFF note but can't choose or see CLINICAL notes
   - Pinned notes show on the overview
   - Only the author or an ADMIN can delete a note
10. Messages:
    - Sending a free-text SMS creates a Notification row with `patientId`, which shows in the log and the timeline
    - It is refused with a clear error when the account opted out of that channel
    - The `patient.message` audit row holds no body
11. Medical history: editing allergies as staff writes `patient.medical_history.update` with `fields: ["allergies"]`. The change log shows "{name} updated Allergies". Saving with no changes writes no row.
12. Portal: Priya (9876543210) sees:
    - "What we're treating", showing "Deep decay that reached the nerve" and not "Suspected bruxism"
    - The journey with progress and paid amount
    - The payments summary
    - "Download my record", which opens the patient-variant case sheet with no staff notes or problem notes
    - A `?p=` of another account's patient falls back to her own record (existing `getPortalContext`)
13. `/print/patient/[id]`:
    - Staff without `clinical` (RECEPTIONIST) get 404
    - Another account's patient gets 404
    - Every successful render writes `patient.print`
14. Creating an invoice from `/admin/billing/new?patientId=…&planItems=…` stores `InvoiceItem.planItemId` for those lines, and the Treatment tab marks them billed.
15. No new `console.*` with PII. `npx prisma validate`, `npm run typecheck`, `npm run lint` and `npm test` are green. Every list is paginated.

## 9. Test plan

- **Unit (pure, `tests/server/patients/`)**
  - `timeline.test.ts`:
    - ordering and ties
    - cursor encode/decode, including garbage input
    - paging completeness
    - `visibleKinds` per role
    - note visibility
    - FAILED and PENDING payment handling
    - resolved-problem double event
    - DRAFT exclusion
    - href map
  - `financials.test.ts`:
    - ledger debits and credits
    - CLOSURE for cancelled and refunded invoices
    - the invariant (property-style over generated invoices)
    - `allocatePaidToLines` sums and largest remainder
    - `planFinancials` (billed excludes DRAFT and CANCELLED; `unbilledDone`)
    - `byMethod`
    - overdue
  - `stats.test.ts`: visit counting with and without a Visit, no-shows, next appointment, recall maths (month-end clamping, interval 0), overdue.
  - `problems.test.ts`: `sortProblems`, `parseTeeth`, `toPortalProblem` hiding.
  - `medical-history.test.ts`: change detection (arrays, "" vs null, first save).
  - `schemas.test.ts`: limits, unknown tags rejected, recall values, message rules.
  - `access.test.ts`: viewer flags for all four roles, note rules.
- **Unit (UI pure)**
  - `tests/dashboard/patient360/tabs.test.ts`: tab sets per role, aliases (`invoices` maps to `account`), fallback.
  - `tests/components/portal/record-wording.test.ts`: patient labels.
  - `tests/dashboard/business/plan-billing.test.ts`: `draftLinesToPaise` keeps `planItemId`.
- **DB**
  - `tests/db/patient-360-schema.test.ts`: teeth array round trip; SetNull on plan item → invoice line, appointment → plan item, problem → plan item; Cascade on patient.
- **Integration (real DB, `tests/integration/patient-360/`)**
  - `ledger-invariant.test.ts`: all seeded patients, plus a fixture payment and refund flow.
  - `timeline-visibility.test.ts`: per-role loader output, and no billing queries for a doctor (spy on `db.invoice.findMany`).
  - `portal-record.test.ts`: hidden problems, notes, plan paid ≤ invoice paid.
  - `actions-authz.test.ts`: mocked `@/server/auth/session` per role; IDOR with another patient's ids; opt-out messaging; audit details free of text.
- **E2E (Playwright, `tests/e2e/patient-360/`)**
  - `staff-patient-360.spec.ts`: admin, receptionist and doctor journeys (criteria 1–5, 9).
  - `portal-my-record.spec.ts`: Priya OTP journey (criterion 12) and print.

## 10. Out of scope

- Automatic problem creation from visit diagnoses or chart conditions.
- Problem editing from the dental chart.
- An automated recall cron and recall lists or filters on `/admin/patients`.
- Booking an appointment directly from a plan item. Linking only; booking stays in `/admin/appointments/new`.
- A patient-list column for tags.
- Restoring archived patients.
- Editable notes. Notes are immutable; delete and re-add instead.
- A machine-readable (JSON) data export. The printable record is the DPDP access copy for now.
- An accountant view of the patient profile.
- Appointment status-change history. The timeline shows the current status at the appointment time.
- Changes to Cashfree flows or to `markPaymentSuccess`.
- Photo avatars.
