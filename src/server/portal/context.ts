import "server-only";
import { redirect } from "next/navigation";
import { maskPhone } from "@/lib/utils";
import { requirePatient, type PatientAccountWithPatients } from "@/server/auth/session";

export type SearchParams = Record<string, string | string[] | undefined>;
export type SearchParamsInput = Promise<SearchParams> | SearchParams | undefined;

export type PortalPatient = PatientAccountWithPatients["patients"][number];

/** First value of a search param. */
export function param(sp: SearchParams, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

/** Patients on the account that are visible in the portal (not deleted), self first. */
export function activePatients(account: PatientAccountWithPatients) {
  return account.patients
    .filter((p) => !p.deletedAt)
    .sort((a, b) => (a.relation === "Self" ? -1 : b.relation === "Self" ? 1 : a.createdAt.getTime() - b.createdAt.getTime()));
}

/** Audit actor for patient-initiated changes. Never the raw phone number. */
export const patientActor = (account: { phone: string }) => `patient:${maskPhone(account.phone)}`;

/**
 * Resolve the signed-in account, the family members it can view, and the active patient (`?p=<patientId>`).
 * `?p` is validated against the account — an unknown id silently falls back to the account holder.
 * Redirects to the admission form while no patient on the account has completed registration.
 */
export async function getPortalContext(searchParams?: SearchParamsInput) {
  const account = await requirePatient();
  const sp: SearchParams = (await searchParams) ?? {};
  const patients = activePatients(account).filter((p) => p.registrationComplete);
  if (!patients.length) redirect("/portal/register");

  const requested = param(sp, "p");
  const patient = patients.find((p) => p.id === requested) ?? patients.find((p) => p.relation === "Self") ?? patients[0];
  return { account, patient, patients, searchParams: sp };
}

export type PortalContext = Awaited<ReturnType<typeof getPortalContext>>;

/** Append the active-patient switch to a portal href (omitted for the account holder's default view). */
export function withP(href: string, patientId: string | undefined) {
  if (!patientId) return href;
  const [path, query = ""] = href.split("?");
  const qs = new URLSearchParams(query);
  qs.set("p", patientId);
  return `${path}?${qs.toString()}`;
}
