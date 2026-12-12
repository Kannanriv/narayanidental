# 0001: Track the problem list in its own model, not as a derivation of Visit text

Date: 2026-10-25. Status: accepted (Patient 360).

## Context
Patient 360 needs a problem list. Each problem records a complaint or diagnosis, with teeth (FDI), severity, a status (Active, Monitoring or Resolved), an onset date, the Visit that recorded it, and the plan items that address it. Two existing sources already hold some of this:
- `Visit.chiefComplaint` / `Visit.diagnosis`: free text written per encounter.
- `ToothRecord`: per-tooth conditions and procedures.

## Decision
Add a `PatientProblem` model (soft-deleted, `visitId` optional) and a nullable `TreatmentPlanItem.problemId`. Don't parse problems out of Visit text or ToothRecords.

## Why
- Lifecycle. A problem outlives the visit that found it: it goes from Active to Monitoring to Resolved over months. Free text on a Visit has no status, and ToothRecords are point-in-time observations.
- Linkage. "Which plan items treat this problem?" needs a foreign key. A text match can't answer it.
- Patient-facing wording. The portal shows a plain-language title (`patientTitle`) and hides internal problems (`visibleToPatient`). Visit text is clinical shorthand, and the portal must never show it as a problem list.
- Problems that span teeth, or involve none (bruxism, gingivitis), don't fit a per-tooth record.

## Consequences
- Doctors record problems on purpose. Visit diagnoses don't create problems automatically. The visit row offers a quick "Add problem" link that pre-fills the visit.
- Old visits have no problems until someone records them. The seed adds examples.
- Undoing this later would mean migrating problem rows back into text, and the links and statuses would be lost.
