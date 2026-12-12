import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { NewPatientForm } from "@/components/dashboard/clinical/patient-form";
import { istDateStr } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { BLOOD_GROUPS, CONDITIONS, RELATIONS } from "@/server/patients/service";

export const metadata: Metadata = { title: "Admit patient" };

export default async function NewPatientPage() {
  await requireStaff("patients");
  return (
    <div className="max-w-5xl">
      <PageHeader title="Admit patient" description="Register a patient at the desk. They can sign in to the portal later with this mobile number." back={{ href: "/admin/patients", label: "Patients" }} />
      <NewPatientForm lists={{ conditions: CONDITIONS, bloodGroups: BLOOD_GROUPS, relations: RELATIONS }} today={istDateStr()} />
    </div>
  );
}
