import { db } from "@/lib/db";
import { billableServices } from "@/server/admin/billing";
import { MANUAL_METHODS } from "@/server/admin/billing";
import { CONDITION_STYLE, TOOTH_CONDITIONS } from "@/server/clinical/dental-chart";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABEL } from "@/server/clinical/format";
import { RX_TEMPLATES } from "@/server/clinical/rx-templates";
import { getChairs, getDoctorsLite } from "@/server/clinical/queries";
import { handler, json, requireApiStaff } from "@/server/mobile/http";
import { BLOOD_GROUPS, CONDITIONS, RELATIONS } from "@/server/patients/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Reference lists the app caches for its forms (doctors, chairs, services, tooth conditions, Rx templates…). */
export const GET = handler(async () => {
  await requireApiStaff();
  const [doctors, chairs, services, bookable] = await Promise.all([
    getDoctorsLite(),
    getChairs(),
    billableServices(),
    db.service.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { name: "asc" }], select: { id: true, durationMins: true, bookable: true } }),
  ]);
  const meta = new Map(bookable.map((s) => [s.id, s]));
  return json({
    doctors: doctors.map((d) => ({ id: d.id, name: `${d.title} ${d.user.name.replace(/^Dr\.?\s+/i, "")}`, color: d.color })),
    chairs,
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price, // rupees
      gstPercent: s.gstPercent,
      category: s.category?.name ?? null,
      durationMins: meta.get(s.id)?.durationMins ?? 30,
      bookable: meta.get(s.id)?.bookable ?? false,
    })),
    toothConditions: TOOTH_CONDITIONS.map((c) => ({ key: c, ...CONDITION_STYLE[c] })),
    documentTypes: DOCUMENT_TYPES.map((t) => ({ key: t, label: DOCUMENT_TYPE_LABEL[t] })),
    rxTemplates: RX_TEMPLATES,
    paymentMethods: MANUAL_METHODS,
    medicalConditions: CONDITIONS,
    bloodGroups: BLOOD_GROUPS,
    relations: RELATIONS,
  });
});
