-- CreateEnum
CREATE TYPE "ProblemKind" AS ENUM ('COMPLAINT', 'DIAGNOSIS');

-- CreateEnum
CREATE TYPE "ProblemStatus" AS ENUM ('ACTIVE', 'MONITORING', 'RESOLVED');

-- CreateEnum
CREATE TYPE "ProblemSeverity" AS ENUM ('MILD', 'MODERATE', 'SEVERE');

-- CreateEnum
CREATE TYPE "NoteVisibility" AS ENUM ('ALL_STAFF', 'CLINICAL');

-- AlterTable
ALTER TABLE "InvoiceItem" ADD COLUMN     "planItemId" TEXT;

-- AlterTable
ALTER TABLE "Patient" ADD COLUMN     "recallIntervalMonths" INTEGER NOT NULL DEFAULT 6,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "TreatmentPlanItem" ADD COLUMN     "appointmentId" TEXT,
ADD COLUMN     "problemId" TEXT;

-- CreateTable
CREATE TABLE "PatientProblem" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "visitId" TEXT,
    "recordedById" TEXT,
    "kind" "ProblemKind" NOT NULL DEFAULT 'DIAGNOSIS',
    "title" TEXT NOT NULL,
    "patientTitle" TEXT,
    "teeth" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "severity" "ProblemSeverity" NOT NULL DEFAULT 'MODERATE',
    "status" "ProblemStatus" NOT NULL DEFAULT 'ACTIVE',
    "onsetDate" DATE,
    "resolvedAt" TIMESTAMP(3),
    "notes" TEXT,
    "visibleToPatient" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PatientProblem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PatientNote" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "authorId" TEXT,
    "body" TEXT NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "visibility" "NoteVisibility" NOT NULL DEFAULT 'ALL_STAFF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PatientNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PatientProblem_patientId_status_idx" ON "PatientProblem"("patientId", "status");

-- CreateIndex
CREATE INDEX "PatientProblem_visitId_idx" ON "PatientProblem"("visitId");

-- CreateIndex
CREATE INDEX "PatientProblem_recordedById_idx" ON "PatientProblem"("recordedById");

-- CreateIndex
CREATE INDEX "PatientNote_patientId_pinned_createdAt_idx" ON "PatientNote"("patientId", "pinned", "createdAt");

-- CreateIndex
CREATE INDEX "PatientNote_authorId_idx" ON "PatientNote"("authorId");

-- CreateIndex
CREATE INDEX "InvoiceItem_invoiceId_idx" ON "InvoiceItem"("invoiceId");

-- CreateIndex
CREATE INDEX "InvoiceItem_planItemId_idx" ON "InvoiceItem"("planItemId");

-- CreateIndex
CREATE INDEX "Notification_patientId_createdAt_idx" ON "Notification"("patientId", "createdAt");

-- CreateIndex
CREATE INDEX "TreatmentPlanItem_planId_idx" ON "TreatmentPlanItem"("planId");

-- CreateIndex
CREATE INDEX "TreatmentPlanItem_problemId_idx" ON "TreatmentPlanItem"("problemId");

-- CreateIndex
CREATE INDEX "TreatmentPlanItem_appointmentId_idx" ON "TreatmentPlanItem"("appointmentId");

-- AddForeignKey
ALTER TABLE "TreatmentPlanItem" ADD CONSTRAINT "TreatmentPlanItem_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "PatientProblem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlanItem" ADD CONSTRAINT "TreatmentPlanItem_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientProblem" ADD CONSTRAINT "PatientProblem_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientProblem" ADD CONSTRAINT "PatientProblem_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientProblem" ADD CONSTRAINT "PatientProblem_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientNote" ADD CONSTRAINT "PatientNote_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientNote" ADD CONSTRAINT "PatientNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_planItemId_fkey" FOREIGN KEY ("planItemId") REFERENCES "TreatmentPlanItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

