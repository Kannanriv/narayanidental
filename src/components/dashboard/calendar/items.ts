import { formatTime, istDateStr, istMinutes } from "@/lib/time";
import { fullName } from "@/lib/utils";
import { doctorLabel } from "@/server/clinical/format";

export type CalItem = {
  id: string;
  code: string;
  date: string;
  startMin: number;
  endMin: number;
  timeLabel: string;
  patient: string;
  patientCode: string;
  service: string;
  doctorId: string | null;
  doctor: string | null;
  color: string;
  chairId: string | null;
  chair: string | null;
  status: string;
  token: number | null;
};

type Row = {
  id: string;
  code: string;
  startAt: Date;
  endAt: Date;
  status: string;
  tokenNumber: number | null;
  patient: { firstName: string; lastName: string; patientCode: string };
  service: { name: string } | null;
  doctor: { id: string; title: string; color: string; user: { name: string } } | null;
  chair: { id: string; name: string } | null;
};

export function toCalItem(a: Row): CalItem {
  const startMin = istMinutes(a.startAt);
  // Appointments never span midnight in this clinic; guard anyway.
  const endMin = istDateStr(a.endAt) === istDateStr(a.startAt) ? istMinutes(a.endAt) : 24 * 60;
  return {
    id: a.id,
    code: a.code,
    date: istDateStr(a.startAt),
    startMin,
    endMin,
    timeLabel: `${formatTime(a.startAt)} – ${formatTime(a.endAt)}`,
    patient: fullName(a.patient),
    patientCode: a.patient.patientCode,
    service: a.service?.name ?? "Consultation",
    doctorId: a.doctor?.id ?? null,
    doctor: a.doctor ? doctorLabel(a.doctor) : null,
    color: a.doctor?.color ?? "#6b8189",
    chairId: a.chair?.id ?? null,
    chair: a.chair?.name ?? null,
    status: a.status,
    token: a.tokenNumber,
  };
}
