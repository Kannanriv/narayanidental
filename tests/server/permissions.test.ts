import { describe, expect, it } from "vitest";
import type { Role } from "@prisma/client";
import { can, ROLE_LABELS, type Permission } from "@/server/auth/permissions";

const PERMS: Permission[] = [
  "dashboard",
  "patients",
  "appointments",
  "clinical",
  "billing",
  "refunds",
  "reports",
  "services",
  "staff",
  "cms",
  "enquiries",
  "settings",
  "audit",
  "notifications",
];

// Explicit expected matrix — any change to permissions must be reflected here deliberately.
const EXPECTED: Record<Role, Record<Permission, boolean>> = {
  ADMIN: {
    dashboard: true, patients: true, appointments: true, clinical: true, billing: true, refunds: true, reports: true,
    services: true, staff: true, cms: true, enquiries: true, settings: true, audit: true, notifications: true,
  },
  DOCTOR: {
    dashboard: true, patients: true, appointments: true, clinical: true, billing: false, refunds: false, reports: false,
    services: false, staff: false, cms: false, enquiries: false, settings: false, audit: false, notifications: false,
  },
  RECEPTIONIST: {
    dashboard: true, patients: true, appointments: true, clinical: false, billing: true, refunds: false, reports: false,
    services: false, staff: false, cms: false, enquiries: true, settings: false, audit: false, notifications: true,
  },
  ACCOUNTANT: {
    dashboard: true, patients: false, appointments: false, clinical: false, billing: true, refunds: true, reports: true,
    services: false, staff: false, cms: false, enquiries: false, settings: false, audit: false, notifications: false,
  },
};

describe("can(role, permission)", () => {
  for (const role of Object.keys(EXPECTED) as Role[]) {
    for (const perm of PERMS) {
      it(`${role} ${EXPECTED[role][perm] ? "can" : "cannot"} ${perm}`, () => {
        expect(can(role, perm)).toBe(EXPECTED[role][perm]);
      });
    }
  }

  it("has a label for every role", () => {
    expect(Object.keys(ROLE_LABELS).sort()).toEqual(Object.keys(EXPECTED).sort());
  });
});
