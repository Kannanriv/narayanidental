# Mobile app API (`/api/mobile/v1`)

JSON API for the Narayani Dental phone app (one app, two modes: **Clinic staff** and **Patient**).
The app lives in `D:\Kannan Projects\Dental Clinic Mobile APP`.

## Principles
- **Same rules as the web.** Every write calls the web app's own server action through `runFormAction`
  (`src/server/mobile/http.ts`), so validation, double-booking guards, audit log and SMS/WhatsApp notices are identical.
- **Same sessions.** Sign-in creates a normal `Session` row. The app sends `Authorization: Bearer <token>`; `getStaff()` /
  `getPatientAccount()` accept the bearer when there is no cookie. A staff token never works as a patient token and vice versa.
  Staff app sessions last 7 days, patient sessions 30 days. Signing out deletes the session.
- **Explicit output.** Responses are built field by field in `src/server/mobile/views.ts`. Patients never get internal
  clinical notes or vitals; staff get only the sections their role allows (doctors: clinical, front desk and accounts: billing).
- **Errors:** `{ error: { code, message, fields? } }` with 400/401/403/404/409/422/500. Field keys match the web form fields.
- Dates are ISO (UTC); show them in Asia/Kolkata. Money is integer **paise**, except fields named `…Rupees` and
  `lookups.services[].price` (rupees).

## Auth
| Method | Path | Body → result |
|---|---|---|
| POST | `/auth/staff` | `{ email, password }` → `{ token, expiresAt, me }` |
| POST | `/auth/otp` | `{ phone }` → `{ ok, devCode? }` (devCode only in development with the console notifier) |
| POST | `/auth/verify` | `{ phone, code }` → `{ token, expiresAt, needsRegistration }` |
| POST | `/auth/logout` | ends the bearer's session |
| GET | `/me` | staff profile with `permissions[]`, or patient account with `patients[]` (family) |
| POST | `/handoff` | `{ next }` → `{ url }`, a 2-minute link that signs the phone's browser in and opens `next` (staff: `/admin…`, patients: `/portal…`, `/pay…`, `/print…`) |

## Staff (`/staff/…`, permission in brackets)
- `GET today` [dashboard]: stats, live queue (arriving, waiting, inChair, done), `mine` for doctors, pending requests, new enquiries
- `GET lookups`: doctors, chairs, services, tooth conditions, document types, Rx templates, payment methods, form lists
- `GET appointments?date&days&doctorId&status&mine=1`, `POST appointments` (walk-in/phone) [appointments]
- `GET|PATCH appointments/:id` (notes), `POST appointments/:id/status|reschedule|allocate` [appointments]
- `GET slots?serviceId&date&doctorId&walkIn=1` [appointments]
- `GET patients?q&page`, `POST patients`, `GET|PATCH patients/:id`, `PUT patients/:id/medical-history` [patients]
- `POST patients/:id/visits|teeth|plans|prescriptions`, `DELETE patients/:id/teeth/:recordId`,
  `PATCH patients/:id/plans/:planId`, `PATCH patients/:id/plan-items/:itemId` [clinical]
- `POST patients/:id/documents` (multipart: file, type, title, sharedWithPatient, visitId?), `PATCH patients/:id/documents/:docId` (toggle sharing) [patients]
- `GET invoices?tab&q&page`, `POST invoices`, `GET invoices/:id`, `POST invoices/:id/payments`, `POST invoices/:id/payment-link` [billing]
- `GET enquiries?status`, `PATCH enquiries/:id`, `POST enquiries/:id` (convert to patient) [enquiries]
- `GET reports?preset=7d|30d|90d|month` [reports]

## Patient (`/patient/…`; `?p=<patientId>` picks a family member, default the account holder)
- `GET home`, `GET appointments`, `POST appointments/:id/cancel`, `POST appointments/:id/reschedule`
- `GET booking` (treatments + doctors), `GET booking?serviceId&doctorId` (14-day strip), `GET booking?…&date` (slots), `POST booking`
- `GET history` (visits without internal notes, tooth chart, plans), `GET prescriptions`, `GET documents`, `GET invoices`
- `POST invoices/:id/pay` → handoff link to the web checkout (Cashfree, or the mock checkout in development)
- `POST register` (admission form: `mode` self/new/edit), `PATCH profile` (contact or notifications), `POST review`

Files (`/api/files/:id`) and print pages accept the same bearer token.

## Tests
`tests/api/mobile-*.test.ts`: the action bridge, bearer sessions, handoff links, and privacy and role trimming.
