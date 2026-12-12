import type { Metadata } from "next";
import { LogOut, PenLine, Smartphone } from "lucide-react";
import { ContactForm, NotificationForm } from "@/components/portal/profile-forms";
import { Notice, PageHeading } from "@/components/portal/ui";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, DetailRow } from "@/components/ui/misc";
import { formatDate } from "@/lib/time";
import { ageFromDob, fullName } from "@/lib/utils";
import { patientLogoutAction } from "@/server/auth/actions";
import { getPortalContext, param, type SearchParamsInput } from "@/server/portal/context";

export const metadata: Metadata = { title: "Profile" };

const GENDER: Record<string, string> = { MALE: "Male", FEMALE: "Female", OTHER: "Other" };

export default async function ProfilePage({ searchParams }: { searchParams: SearchParamsInput }) {
  const { account, patient, searchParams: sp } = await getPortalContext(searchParams);
  const name = fullName(patient);
  const age = ageFromDob(patient.dob);
  const mh = patient.medicalHistory;
  const phone = `+91 ${account.phone.slice(0, 5)} ${account.phone.slice(5)}`;

  return (
    <div>
      {param(sp, "saved") && <Notice>Details saved. The clinic will see the update at your next visit.</Notice>}
      <PageHeading title="Profile" description="Your details, contact preferences and sign-in." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card>
            <CardBody className="flex items-center gap-4 py-5">
              <Avatar name={name} size={56} />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl font-semibold">{name}</h2>
                <p className="text-sm text-muted">
                  Patient ID <span className="tabular font-medium text-ink-soft">{patient.patientCode}</span>
                </p>
              </div>
              <LinkButton href={`/portal/register?edit=${patient.id}`} variant="secondary" size="sm">
                <PenLine className="size-4" aria-hidden />
                Edit
              </LinkButton>
            </CardBody>
            <CardBody className="border-t border-line">
              <dl className="divide-y divide-line/70">
                <DetailRow label="Relationship">{patient.relation === "Self" ? "Account holder" : patient.relation}</DetailRow>
                <DetailRow label="Date of birth">{patient.dob ? `${formatDate(patient.dob)}${age !== null ? ` (${age} yrs)` : ""}` : null}</DetailRow>
                <DetailRow label="Gender">{patient.gender ? GENDER[patient.gender] : null}</DetailRow>
                <DetailRow label="Blood group">{patient.bloodGroup}</DetailRow>
                <DetailRow label="Medical conditions">{mh?.conditions.length ? mh.conditions.join(", ") : "None noted"}</DetailRow>
                <DetailRow label="Allergies">{mh?.allergies || "None noted"}</DetailRow>
                <DetailRow label="Consent">{mh?.consentSigned && mh.consentAt ? `Signed by ${mh.consentName} on ${formatDate(mh.consentAt)}` : "Not signed yet"}</DetailRow>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact and address</CardTitle>
            </CardHeader>
            <CardBody>
              <ContactForm
                key={patient.id}
                patientId={patient.id}
                initial={{
                  email: patient.email ?? "",
                  address: patient.address ?? "",
                  city: patient.city ?? "Hosur",
                  pincode: patient.pincode ?? "",
                  emergencyName: patient.emergencyName ?? "",
                  emergencyPhone: patient.emergencyPhone ?? "",
                }}
              />
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
            </CardHeader>
            <CardBody>
              <NotificationForm smsOptIn={account.smsOptIn} whatsappOptIn={account.whatsappOptIn} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sign-in</CardTitle>
            </CardHeader>
            <CardBody className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-mist text-peacock">
                  <Smartphone className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="tabular font-medium text-ink">{phone}</p>
                  <p className="text-sm text-muted">You sign in with a code sent to this number. To change it, call the clinic.</p>
                </div>
              </div>
              <form action={patientLogoutAction}>
                <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-danger ring-1 ring-danger/25 hover:bg-danger/5">
                  <LogOut className="size-4" aria-hidden />
                  Sign out
                </button>
              </form>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
