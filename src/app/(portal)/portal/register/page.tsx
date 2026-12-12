import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdmissionForm } from "@/components/portal/admission-form";
import { istDateStr } from "@/lib/time";
import { requirePatient } from "@/server/auth/session";
import { activePatients, param, withP, type SearchParamsInput } from "@/server/portal/context";
import type { AdmissionValues } from "@/server/portal/actions";
import { BLOOD_GROUPS, CONDITIONS, RELATIONS } from "@/server/patients/service";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Your details" };

export default async function RegisterPage({ searchParams }: { searchParams: SearchParamsInput }) {
  const account = await requirePatient();
  const sp = (await searchParams) ?? {};
  const settings = await getSettings();
  const patients = activePatients(account);
  const self = patients.find((p) => p.relation === "Self");
  const anyComplete = patients.some((p) => p.registrationComplete);

  const editId = param(sp, "edit");
  const editing = editId ? patients.find((p) => p.id === editId) : undefined;
  if (editId && !editing) redirect("/portal/family");

  const isNew = !editing && param(sp, "new") === "1";
  // First-time setup completes (or creates) the account holder's own record.
  if (!editing && !isNew && self?.registrationComplete) redirect("/portal");

  const target = editing ?? (isNew ? undefined : self);
  const mode: "self" | "new" | "edit" = editing && editing.registrationComplete ? "edit" : isNew ? "new" : editing ? "edit" : "self";
  const isSelf = target ? target.relation === "Self" : !isNew;
  const mh = target?.medicalHistory;

  const initial: AdmissionValues = target
    ? {
        firstName: target.firstName === "Patient" && !target.registrationComplete ? "" : target.firstName,
        lastName: target.lastName,
        relation: target.relation === "Self" ? "" : target.relation,
        dob: target.dob ? istDateStr(target.dob) : "",
        gender: target.gender ?? "",
        email: target.email ?? "",
        bloodGroup: target.bloodGroup ?? "",
        address: target.address ?? "",
        city: target.city ?? "Hosur",
        pincode: target.pincode ?? "",
        occupation: target.occupation ?? "",
        emergencyName: target.emergencyName ?? "",
        emergencyPhone: target.emergencyPhone ?? "",
        referredBy: target.referredBy ?? "",
        conditions: mh?.conditions ?? [],
        allergies: mh?.allergies ?? "",
        medications: mh?.medications ?? "",
        pastDentalHistory: mh?.pastDentalHistory ?? "",
        pregnant: mh?.pregnant ?? false,
        smoker: mh?.smoker ?? false,
        alcohol: mh?.alcohol ?? false,
        bleedingDisorder: mh?.bleedingDisorder ?? false,
        consent: false,
        consentName: "",
      }
    : { city: "Hosur", address: self?.address ?? "", pincode: self?.pincode ?? "", lastName: self?.lastName ?? "" };

  const title = mode === "edit" ? `Edit details for ${target?.firstName}` : isNew ? "Add a family member" : "Welcome. Let's get you set up.";
  const description =
    mode === "edit"
      ? "Keep your details current so the dentist has the full picture before each visit."
      : isNew
        ? "Children, parents or your partner can all be managed from your number. It takes about three minutes."
        : "Fill this in once, before your first visit. It takes about three minutes and saves time at the front desk.";

  return (
    <div>
      {anyComplete && (
        <Link
          href={editing ? withP("/portal/profile", editing.id) : "/portal/family"}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-peacock underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {editing ? "Back to profile" : "Back to family"}
        </Link>
      )}
      <div className="mb-8 max-w-2xl">
        <h1 className="text-[1.75rem] leading-tight font-semibold md:text-[2.2rem]">{title}</h1>
        <p className="mt-2 text-[0.95rem] text-muted">{description}</p>
      </div>
      <AdmissionForm
        mode={mode}
        patientId={mode === "edit" ? target?.id : undefined}
        isSelf={isSelf}
        initial={initial}
        relations={RELATIONS.filter((r) => r !== "Self")}
        conditions={[...CONDITIONS]}
        bloodGroups={[...BLOOD_GROUPS]}
        clinicName={settings.name}
        today={istDateStr()}
      />
    </div>
  );
}
