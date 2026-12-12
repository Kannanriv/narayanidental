# Glossary — Narayani Dental Clinic

Domain language only. No implementation details. When code and this file disagree, raise it.

## People and identity

**Patient Account**
The login a family shares: one mobile number, verified by OTP. It owns one or more Patients.
_Avoid_: user (that is staff), customer.

**Patient**
One person who receives care. Belongs to at most one Patient Account. Identified to humans by a **Patient code** (`NDC-00001`).
_Avoid_: client, account (an account is the login, not the person).

**Family member**
A Patient on the same Patient Account as the account holder (relation: Spouse, Son, Mother…). The account holder can see and act for every family member.

**Staff**
A clinic employee with a role: Administrator, Doctor, Front Desk (receptionist), Accounts (accountant). Staff never log in as patients.

**Patient tag**
A short staff-only label from a fixed list that changes how the team treats a patient (VIP, Senior citizen, Anxious, Needs premedication…). Never shown to the patient.

## Scheduling

**Appointment**
A booked time slot for a Patient with a Doctor, usually in a Chair. Has a status (Requested, Confirmed, Checked in, In progress, Completed, Cancelled, No-show).
_Avoid_: booking (the act), visit (that is the clinical record).

**Chair**
A dental operatory. A Chair can hold only one Appointment at a time.

**No-show**
An Appointment the patient did not attend and did not cancel.

**Recall**
A routine check-up the clinic invites the patient back for. It is due a set number of months (the **recall interval**) after the patient's last visit. A recall interval of zero means "do not recall".

## Clinical

**Visit**
The clinical record of one encounter: chief complaint, diagnosis, treatment done, notes, vitals. A Visit usually belongs to an Appointment, but walk-ins can have a Visit without one.

**Chief complaint**
What the patient says is wrong, in their words ("pain on the lower left while chewing").

**Diagnosis**
The clinician's finding ("irreversible pulpitis, 36").

**Problem**
One entry on the patient's problem list: a chief complaint or a diagnosis that is tracked over time. It has a status (Active, Monitoring, Resolved), a severity, an onset date and the teeth involved. A Problem is recorded at a Visit and is addressed by Plan items. A Visit's free-text diagnosis is a note about that day. A Problem persists until it is resolved.
_Avoid_: issue, condition (a condition is the state of a tooth on the chart, or a systemic disease in the medical history).

**Tooth (FDI notation)**
Teeth are numbered with two digits: the quadrant (1–4 permanent, 5–8 primary) and then the position from the midline. 11–48 are adult teeth and 51–85 are primary teeth. Example: 36 is the lower left first molar.

**Tooth record**
One charted observation or procedure on one tooth at a point in time (Caries, Filled, RCT, Crown, Missing…). The latest record for each tooth is its current state on the **dental chart**.

**Procedure**
Clinical work done on a patient, usually on a tooth (root canal treatment, filling, extraction). It appears as a Tooth record and/or in a Visit's treatment done.

**Treatment Plan**
A proposed course of treatment for a Patient: an ordered list of Plan items with costs. Status: Proposed, Accepted, In progress, Completed, Cancelled.

**Plan item / Sitting**
One step of a Treatment Plan. The **sitting** number groups steps done in the same chair session. A Plan item can address a Problem, be scheduled into an Appointment, and be billed on an Invoice line.

**Estimate**
The total cost of a plan's non-skipped Plan items. It is a quote, not money owed.

**Prescription**
Medicines a doctor prescribes, with dosage, duration and advice. Identified by an `RX-` code.

**Document**
A file in the patient record: X-ray (IOPA), OPG, report, clinical photo or consent form. A Document is either shared with the patient or kept staff-only.

**Clinical alert**
A safety flag taken from the medical history (allergy, bleeding disorder, pregnancy, blood thinners, serious systemic conditions, smoker). It is shown on every staff screen about the patient.

**Medical history**
The patient's systemic health record: conditions, allergies, medications, pregnancy, habits, and the treatment consent.

**Consent**
The patient's (or guardian's) signed agreement to treatment, with the signer's name and the time it was given. Communication consent (SMS and WhatsApp opt-in) is separate and belongs to the Patient Account.

**Staff note**
An internal note about a patient, written by staff, with the author and time. It can be pinned to the top of the profile. A staff note is visible to all staff, or only to clinical staff. Patients never see staff notes.

**Case sheet**
A printable summary of a patient's record: identity, alerts, problems, chart, plans, visits, prescriptions and account. The patient's own copy leaves out internal content.

## Money

**Invoice**
A bill for services. Amounts are in paise. Status: Draft, Issued, Partially paid, Paid, Cancelled, Refunded.

**Payment**
Money received against one Invoice (cash, UPI, card, bank transfer or online through Cashfree). Each Payment has a **receipt number**.

**Refund**
Money returned against a Payment. It reduces what has been paid on the Invoice.

**Ledger**
The patient's account statement in date order. Invoices are debits. Payments are credits. Refunds are debits. Closing a cancelled or refunded invoice is a credit. The **running balance** after the last entry equals the outstanding balance.

**Outstanding balance**
The total of (invoice total minus amount paid) over the patient's Issued and Partially paid invoices.
_Avoid_: dues, pending (ambiguous with payment status).

**Billed (for a plan)**
The pre-tax value of Invoice lines linked to a plan's items, on invoices that are not drafts or cancelled.

## Records and access

**Timeline**
The single newest-first history of everything that happened to a patient: appointments, visits, procedures, problems, plans, prescriptions, documents, invoices, payments, refunds, messages, reviews, staff notes and medical-history changes. Each viewer sees only what their role allows.

**Patient 360**
The staff view of one patient's whole record (profile, alerts, problems, treatment, timeline, account, notes, messages). "My dental record" is the patient-facing counterpart in the portal.
