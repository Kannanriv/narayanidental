import type { Role } from "@prisma/client";

export type Permission =
  | "dashboard"
  | "patients"
  | "appointments"
  | "clinical"
  | "billing"
  | "refunds"
  | "reports"
  | "services"
  | "staff"
  | "cms"
  | "enquiries"
  | "settings"
  | "audit"
  | "notifications";

const MATRIX: Record<Role, Permission[] | "*"> = {
  ADMIN: "*",
  DOCTOR: ["dashboard", "patients", "appointments", "clinical"],
  RECEPTIONIST: ["dashboard", "patients", "appointments", "billing", "enquiries", "notifications"],
  ACCOUNTANT: ["dashboard", "billing", "refunds", "reports"],
};

export function can(role: Role, perm: Permission): boolean {
  const perms = MATRIX[role];
  return perms === "*" || perms.includes(perm);
}

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrator",
  DOCTOR: "Doctor",
  RECEPTIONIST: "Front Desk",
  ACCOUNTANT: "Accounts",
};
