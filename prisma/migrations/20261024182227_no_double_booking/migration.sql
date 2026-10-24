-- Prevent double-booking at the database level (defense in depth on top of app checks).
-- A doctor, and a chair, can each only have one active appointment at any instant.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Appointment"
  ADD CONSTRAINT appointment_doctor_no_overlap
  EXCLUDE USING gist ("doctorId" WITH =, tstzrange("startAt" AT TIME ZONE 'UTC', "endAt" AT TIME ZONE 'UTC') WITH &&)
  WHERE ("doctorId" IS NOT NULL AND status NOT IN ('CANCELLED', 'NO_SHOW'));

ALTER TABLE "Appointment"
  ADD CONSTRAINT appointment_chair_no_overlap
  EXCLUDE USING gist ("chairId" WITH =, tstzrange("startAt" AT TIME ZONE 'UTC', "endAt" AT TIME ZONE 'UTC') WITH &&)
  WHERE ("chairId" IS NOT NULL AND status NOT IN ('CANCELLED', 'NO_SHOW'));
