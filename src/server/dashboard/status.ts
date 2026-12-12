import type { AppointmentStatus } from "@prisma/client";

/** Allowed staff transitions for an appointment's status. Pure — used by UI and server actions. */
export const STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  REQUESTED: ["CONFIRMED", "CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CHECKED_IN: ["IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: ["CONFIRMED"],
};

export function canTransition(from: AppointmentStatus, to: AppointmentStatus) {
  return STATUS_TRANSITIONS[from].includes(to);
}

/** Verb labels for status buttons. */
export const STATUS_ACTION_LABEL: Record<AppointmentStatus, string> = {
  REQUESTED: "Mark requested",
  CONFIRMED: "Confirm",
  CHECKED_IN: "Check in",
  IN_PROGRESS: "Start treatment",
  COMPLETED: "Complete",
  CANCELLED: "Cancel",
  NO_SHOW: "Mark no-show",
};

export const ALL_STATUSES: AppointmentStatus[] = ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"];

export function isAppointmentStatus(v: string): v is AppointmentStatus {
  return (ALL_STATUSES as string[]).includes(v);
}
