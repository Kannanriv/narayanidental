# Narayani Dental Clinic — v1 Build Spec (shared by all agents)

Approved product plan: `C:\Users\kanna\.claude\plans\build-a-web-application-synthetic-moler.md` (read it for feature scope).
This file is the **engineering contract**: stack, conventions, existing modules, ownership, routes, design system.

## Stack (installed — do not add heavy deps without need)
Next.js **16.4** App Router (Turbopack, `src/proxy.ts` instead of middleware, async `params`/`searchParams`/`cookies()`), React 19.3, TypeScript strict,
Prisma **6.19** + PostgreSQL 17 (local via `npm run db:start` → port 5433, already running), Tailwind CSS **4** (tokens in `src/app/globals.css` `@theme`),
zod **4** (`z.email()`, `z.iso.datetime()`), jose, bcryptjs, lucide-react 0.511, recharts 3, `@cashfreepayments/cashfree-js`, vitest 3.
No component library — use our primitives in `src/components/ui/**`.

## Conventions
- **Money = integer paise** (`Int`) everywhere in DB and services (₹1,500 → `150000`). Display with `formatPaise()` / `formatINR()` from `@/lib/utils`.
  Service prices (`Service.price`, `priceFrom`) and `Doctor.consultationFee` and `ClinicSettings.bookingAdvance` are **whole rupees**; invoices, payments and `TreatmentPlanItem.cost` are paise. (Integer minor units are exact; this satisfies "never Float".)
- **Time:** DB stores UTC. Clinic runs in IST. Use `@/lib/time` (`istToUtc`, `istDateStr`, `istDayRange`, `formatDate/Time/DateTime`, `addDays`, `weekdayOf`). Never use `toLocaleString` without `timeZone: "Asia/Kolkata"`.
- **Soft delete:** `Patient`, `Visit`, `ToothRecord`, `TreatmentPlan`, `Prescription`, `Document` have `deletedAt`. Always filter `deletedAt: null`; "delete" sets `deletedAt`.
- **Double booking:** Postgres exclusion constraints on Appointment (doctor & chair overlap, excluding CANCELLED/NO_SHOW). Use `bookAppointment` / `rescheduleAppointment` / `allocateAppointment` from `@/server/appointments/service` which translate violations into `BookingError`.
- **Server actions** live next to the feature as `actions.ts` files with `"use server"` (only async exports!). Signature for forms: `(prev: ActionState, form: FormData) => Promise<ActionState>` with `ActionState` from `@/lib/validators`. Use `useActionState` in client components. Revalidate with `revalidatePath`.
- **AuthZ in every page and action** (proxy is coarse only):
  - staff: `const user = await requireStaff("permission")` or `requireRole("ADMIN", ...)` from `@/server/auth/session`. Permissions matrix: `@/server/auth/permissions` (`can(role, perm)`).
  - patient: `requirePatient()` → account with `patients[]` (self + family). For any patient-scoped id use `requireOwnPatient(patientId)` or check `account.patients.some(p => p.id === x)`. Never trust ids from the client (IDOR).
- **Audit** clinical/billing/settings mutations with `audit({ user, action: "invoice.create", entity: "Invoice", entityId })` from `@/server/audit`.
- **Notifications:** `notifyPatient(patient(with account), "TEMPLATE", vars)` / `sendNotification` from `@/server/notify`. Dev provider logs to console + `Notification` table.
- **Files:** `saveUpload(file, { public })` → `StoredFile`; serve via `/api/files/[id]` (`fileUrl(id)`) from `@/server/storage`.
- Never log PII. Paginate lists (take 20–50 + page param). `import "server-only"` in server-only modules that touch secrets.
- Images: `next/image` (remote `images.unsplash.com`, `i.ytimg.com` allowed). Plain `<img>` only for user-uploaded `/api/files/*` URLs.

## Existing modules (USE, don't duplicate)
| Module | Exports |
|---|---|
| `@/lib/db` | `db` (PrismaClient) |
| `@/lib/utils` | `cn, formatPaise, formatINR, rupeesToPaise, slugify, normalizePhone, maskPhone, fullName, initials, ageFromDob, str, optStr, num, bool, lines` |
| `@/lib/time` | IST helpers listed above + `WEEKDAYS`, `minutesToLabel`, `hhmmToMinutes`, `minutesToHHMM`, `dateOnly`, `dateOnlyStr`, `isValidDateStr`, `relativeDays`, `formatDateStr` |
| `@/lib/validators` | `phoneSchema, otpSchema, enquirySchema, admissionSchema, bookingSchema, reviewSchema, fieldErrors, ActionState` |
| `@/server/auth/session` | `getStaff, getPatientAccount, getSession, requireStaff(perm?), requireRole(...roles), requirePatient, requireOwnPatient(id), createStaffSession, createPatientSession, destroySession` |
| `@/server/auth/actions` | `sendOtpAction, verifyOtpAction (OtpState), staffLoginAction, patientLogoutAction, staffLogoutAction` |
| `@/server/auth/permissions` | `can, ROLE_LABELS, Permission` |
| `@/server/auth/otp` | `requestOtp(phone) → {ok, devCode?}`, `verifyOtp(phone, code)` |
| `@/server/patients/service` | `findOrCreateAccount, createPatient, findOrCreateSelfPatient, saveMedicalHistory, searchPatients, CONDITIONS, BLOOD_GROUPS, RELATIONS` |
| `@/server/appointments/service` | `getBookableServices, getBookableDoctors, getAvailableSlots({serviceId, doctorId|null, dateStr}), getAvailabilityStrip, bookAppointment, setAppointmentStatus, rescheduleAppointment, allocateAppointment, sendAppointmentNotice, BookingError, ACTIVE_STATUSES` |
| `@/server/appointments/slots` | pure `computeSlots`, `groupSlots` |
| `@/server/billing/service` | `createInvoice, markPaymentSuccess (idempotent), markPaymentFailed, recordManualPayment, createPendingOnlinePayment, applyRefund, invoiceInclude` |
| `@/server/billing/calc` | pure `computeInvoice, invoiceStatusAfterPayment, balanceDue` |
| `@/server/payments/cashfree` | `createOrder, getOrder, getOrderPayments, createRefund, verifyWebhookSignature, isCashfreeMock, cashfreeMode` |
| `@/server/notify` | `sendNotification, notifyPatient` |
| `@/server/settings` | `getSettings()` (cached; `hours` typed), `siteUrl()`, `fullAddress()` |
| `@/server/storage` | `saveUpload, readStored, deleteStored, fileUrl, ALLOWED_TYPES` |
| `@/server/audit` | `audit` |
| `@/server/codes` | `nextPatientCode, nextAppointmentCode, nextInvoiceNumber, nextReceiptNumber, nextPrescriptionCode, nextToken` |
| `@/components/ui/button` | `Button, LinkButton, buttonClass` (variants: primary, accent, secondary, ghost, danger, outline-light; sizes sm/md/lg) |
| `@/components/ui/form` | `Input, Textarea, Select, Label, Field, Checkbox, FormMessage` |
| `@/components/ui/submit-button` | `SubmitButton` (client, pending state) |
| `@/components/ui/card` | `Card, CardHeader, CardTitle, CardBody` |
| `@/components/ui/badge` | `Badge, StatusBadge, APPOINTMENT_STATUS, INVOICE_STATUS` |
| `@/components/ui/misc` | `Stars, Avatar, EmptyState, DetailRow` |
| `@/components/ui/icon` | `Icon` (by CMS name), `ICON_NAMES` |
| `@/components/dashboard/page-header` | `PageHeader, StatTile, DataTable` |
| `@/components/dashboard/nav` | `NAV` (sidebar routes — the admin route list below must match) |

`src/components/ui/**` is shared: **don't modify existing files**; you may add new primitive files there if needed (prefix your name to avoid collisions, report them).

## Ownership (parallel agents — touch only your files)
| Agent | Owns |
|---|---|
| db-engineer | `prisma/seed.ts`, `tests/db/**` |
| ui-engineer **A (public site + booking)** | `src/app/(public)/**`, `src/app/(portal)/portal/book/**`, `src/components/site/**`, `src/components/booking/**`, `src/server/appointments/actions.ts`, `src/server/site/**`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/not-found.tsx`, `tests/components/site/**` |
| ui-engineer **B (patient portal + auth screens + print)** | `src/app/(auth)/**`, `src/app/(portal)/**` (except `portal/book/**` and `portal/payments/**`), `src/components/portal/**`, `src/app/(print)/**`, `src/server/portal/**` |
| dashboard-engineer **A (clinical ops)** | `src/app/(dashboard)/admin/page.tsx`, `admin/appointments/**`, `admin/queue/**`, `admin/patients/**`, `src/components/dashboard/clinical/**`, `src/components/dashboard/calendar/**`, `src/server/clinical/**`, `src/server/dashboard/**`, `tests/dashboard/clinical/**` |
| dashboard-engineer **B (business & CMS)** | `admin/billing/**`, `admin/payments/**`, `admin/reports/**`, `admin/services/**`, `admin/staff/**`, `admin/schedule/**`, `admin/enquiries/**`, `admin/cms/**`, `admin/notifications/**`, `admin/settings/**`, `admin/audit/**`, `src/components/dashboard/business/**`, `src/components/charts/**`, `src/server/admin/**`, `tests/dashboard/business/**` |
| payments-engineer | `src/server/payments/**`, `src/app/api/payments/**`, `src/components/payments/**`, `src/app/(portal)/portal/payments/**`, `src/app/(public)/pay/**` (mock checkout), `tests/payments/**` |
| api-engineer | `src/app/api/cron/**`, `src/app/api/files/**`, `src/app/api/health/**`, `src/server/reminders/**`, `tests/server/**`, `tests/api/**` |

Already written by the orchestrator (read-only for agents unless glue): everything in "Existing modules", `src/app/layout.tsx`, `globals.css`, `src/proxy.ts`, `src/app/(dashboard)/admin/layout.tsx`, `src/components/dashboard/{nav,sidebar,page-header}`.

## Routes
Public `(public)`: `/` · `/about` · `/why-narayani` · `/services` · `/services/[slug]` · `/doctors` · `/reviews` · `/videos` · `/gallery` · `/blog` · `/blog/[slug]` · `/faq` · `/contact` · `/book` (guest booking with inline OTP) · `/pay/mock` (payments-engineer).
Auth `(auth)`: `/auth/login` (patient OTP; `?next=`) · `/auth/staff-login`.
Portal `(portal)`: `/portal` · `/portal/register` (admission + medical history + consent; also used to add family `?new=1`) · `/portal/family` · `/portal/book` (A) · `/portal/appointments` (+ reschedule/cancel) · `/portal/history` (timeline: visits, procedures, tooth chart summary) · `/portal/prescriptions` · `/portal/documents` · `/portal/invoices` (+ Pay now from `@/components/payments`) · `/portal/payments/return` (payments) · `/portal/review` · `/portal/profile`. Portal pages accept `?p=<patientId>` to switch family member (validate ownership!).
Print `(print)`: `/print/invoice/[id]` · `/print/prescription/[id]` — clean A4 layouts with `window.print()` button; accessible to the owning patient or staff with `billing`/`clinical` permission.
Admin `(dashboard)` — must match `NAV` in `src/components/dashboard/nav.ts`: `/admin` · `/admin/appointments` (day/week calendar per doctor/chair + list + new/walk-in + approve/allocate/reschedule) · `/admin/queue` · `/admin/patients` (+ `/new`, `/[id]` tabs: overview, medical history, visits, dental chart, treatment plans, prescriptions, documents, invoices) · `/admin/enquiries` · `/admin/billing` (+ `/new`, `/[id]`) · `/admin/payments` · `/admin/reports` · `/admin/services` · `/admin/staff` · `/admin/schedule` · `/admin/cms/{reviews,videos,content,gallery,blog,faq}` · `/admin/notifications` · `/admin/settings` · `/admin/audit`.
APIs: `/api/payments/cashfree/webhook` · `/api/payments/...` · `/api/cron/reminders` (Bearer `CRON_SECRET`) · `/api/files/[id]` · `/api/health`.

## Demo logins (seeded)
Staff password for all: `Narayani@2026` — `admin@narayanidental.in` (ADMIN), `dr.narayani@narayanidental.in` (DOCTOR), `dr.arjun@narayanidental.in` (DOCTOR), `frontdesk@narayanidental.in` (RECEPTIONIST), `accounts@narayanidental.in` (ACCOUNTANT).
Patients: log in with OTP (dev shows code on screen). Seed patient phone `9876543210` (Priya Raman + family), `9876501234` (Rajesh Kumar).

## Design system — "Peacock & Marigold" (world-class bar; read `.claude/skills/frontend-design/SKILL.md`)
- Tokens (Tailwind classes): `ink`, `ink-soft`, `muted`, `peacock` (primary, `-600/-700`), `lagoon`, `marigold` (accent: book CTA + stars only, `-600`), `enamel` (page bg), `mist`, `mist-2`, `line`, `danger`, `success`, `warning`; `shadow-soft`, `shadow-lift`; `font-display` (Bricolage Grotesque — headings), `font-sans` (Figtree). Utilities: `.arch` (signature arch-mask for imagery), `.container-page`, `.tabular`, `.prose-clinic`, `animate-rise`, `animate-fade`.
- **Signature motif = the arch** (tooth crown / temple arch) on key imagery. Spend boldness there; keep everything else calm and disciplined.
- Avoid generic-AI tells: no ALL-CAPS tracked eyebrow labels, no "→" glued to button text, no middle-dot meta strings, no identical-card grids everywhere, no scattered fade-in-on-scroll on every section (one orchestrated hero entrance is enough), no gradient washes as decoration. Vary radii by hierarchy (pill buttons, 1rem cards, arch imagery).
- Sentence case, active-voice CTAs ("Book a visit", "Pay ₹1,200", "Save changes"). Errors say what happened + how to fix. Empty states invite action.
- Mobile-first (most patients book on phones), visible focus, 4.5:1 contrast, labels on every input, keyboard-operable slot pickers, `prefers-reduced-motion` respected.
- Staff console: dense but calm — white cards on `#f5f8f7`, `ink` sidebar, status chips via `StatusBadge`, tabular numbers, INR via `formatPaise`.
- Reference quality bar: Tend (hellotend.com), One Medical, Clove Dental, Apollo White Dental, top US/UK private practices.

## Curated imagery (verified URLs; append `?w=<px>&q=80&auto=format&fit=crop`)
Base: `https://images.unsplash.com/photo-<id>`
- Clinic interiors: `1629909615184-74f495363b67`, `1629909613654-28e377c37b09`, `1445527815219-ecbfec67492e`, `1598256989800-fe5f95da9787`
- Dentist with patient: `1606811841689-23dfddce3e95`, `1588776814546-daab30f310ce`, `1606811971618-4486d14f3f99` (close-up), `1606265752439-1f18756aa5fc`, `1588776813677-77aaf5595b83` (dentist with loupes)
- X-ray review: `1588776814546-1ffcf47267a5` · digital scan tablet: `1600170311833-c2cf5280ce49` · implant model: `1593022356769-11f762e25ed9` · clear aligner: `1609840114035-3c981b782dfe` · denture/appliance: `1468493858157-0da44aaf1d13` · oral care: `1607613009820-a29f7bb81c04` · surgery: `1551601651-2a8555f1a136`
- Doctor portraits: `1612349317150-e413f6a5b16d` (male), `1614608682850-e0d6ed316d47` (female), `1622253692010-333f2da6031d` (male, scrubs), `1594824476967-48c8b964273f` (female, scrubs)
- Smiling people (reviews/hero): `1494790108377-be9c29b29330`, `1507003211169-0a1dd7228f2d`, `1500648767791-00dcc994a43e`, `1438761681033-6461ffad8d80`, `1544005313-94ddf0286df2`, `1531123897727-8f129e1688ce`, `1607990281513-2c110a25bd8c`

## Verified YouTube videos (embeddable — use `https://www.youtube-nocookie.com/embed/<id>`, thumbs `https://i.ytimg.com/vi/<id>/hqdefault.jpg`)
RCT: `0s35QCFg7p0` (Root Canal Treatment step by step), `P3BJ6jR-_cI` (RCT 3D) · Implants: `vjhHnTCSy0U`, `g-i3P-D6p7M`, `KBXr8V7raLM` (All-on-4) · Crown: `VXTJPFRzkvk`, `6XuYAT7vUzw` · Aligners: `lM5njl4u8_A` · Whitening: `lsSE1BPxxUs` · Brushing: `BapR9J86ZZw` (NHS), `3oG_JLuQ8T8` · Flossing: `WviE5aa5Ha0`, `SRivxlG8Bmc`.
Patient video testimonials: none exist yet — the admin uploads them; the UI must handle that category being empty gracefully.

## Clinic facts (seeded into ClinicSettings; editable in admin)
Narayani Dental Clinic — Root Canal & Implant Foundation. Opposite Sabhari Eye Hospital, Hosur, Tamil Nadu 635109. Phone/WhatsApp/email are placeholders until the clinic confirms (seeded as `+91 98765 43210`-style values). Hours placeholder: Mon–Sat 9:30 AM–1:30 PM & 4:30 PM–8:30 PM; Sun 10:00 AM–1:00 PM.

## Checks every agent runs before reporting
`npx tsc --noEmit` (whole project must stay clean for your files) and `npx eslint <your paths>`; run your tests with `npx vitest run <your test dir>`. Don't run `next build` (the integrator does). Don't start/stop the DB or run migrations (db-engineer only; schema is frozen — report needed schema changes instead).
