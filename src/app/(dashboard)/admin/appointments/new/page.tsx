import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { NewAppointmentForm } from "@/components/dashboard/clinical/new-appointment-form";
import { db } from "@/lib/db";
import { istDateStr, isValidDateStr } from "@/lib/time";
import { ageFromDob, fullName } from "@/lib/utils";
import { requireStaff } from "@/server/auth/session";
import { doctorLabel, GENDER_LABEL } from "@/server/clinical/format";
import { getChairs, getDoctorsLite } from "@/server/clinical/queries";

export const metadata: Metadata = { title: "New appointment" };

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ date?: string; patientId?: string }> }) {
  await requireStaff("appointments");
  const sp = await searchParams;
  const today = istDateStr();
  const date = sp.date && isValidDateStr(sp.date) && sp.date >= today ? sp.date : today;

  const [services, doctors, chairs, patient] = await Promise.all([
    db.service.findMany({ where: { active: true, bookable: true }, orderBy: [{ order: "asc" }, { name: "asc" }], select: { id: true, name: true, durationMins: true } }),
    getDoctorsLite(),
    getChairs(),
    sp.patientId ? db.patient.findFirst({ where: { id: sp.patientId, deletedAt: null } }) : null,
  ]);

  const age = patient ? ageFromDob(patient.dob) : null;
  return (
    <>
      <PageHeader title="New appointment" description="Book a walk-in or a phone call. Walk-ins can be checked in straight away." back={{ href: "/admin/appointments", label: "Appointments" }} />
      <NewAppointmentForm
        services={services.map((s) => ({ id: s.id, label: s.name, duration: s.durationMins }))}
        doctors={doctors.map((d) => ({ id: d.id, label: doctorLabel(d) }))}
        chairs={chairs.map((c) => ({ id: c.id, label: c.name }))}
        defaultDate={date}
        today={today}
        initialPatient={
          patient
            ? {
                id: patient.id,
                name: fullName(patient),
                code: patient.patientCode,
                phone: patient.phone,
                meta: [age !== null ? `${age} y` : null, patient.gender ? GENDER_LABEL[patient.gender] : null].filter(Boolean).join(", "),
              }
            : null
        }
      />
    </>
  );
}
