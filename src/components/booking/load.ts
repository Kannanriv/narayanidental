import "server-only";
import { getBookableDoctors, getBookableServices } from "@/server/appointments/service";
import { contactLinks, getSiteSettings } from "@/server/site/queries";
import { serviceFallbackImage } from "@/components/site/images";
import type { WizardClinic, WizardDoctor, WizardService } from "./types";

/** Serializable props for the booking wizard (services, doctors and clinic contact details). */
export async function loadWizardData(): Promise<{ services: WizardService[]; doctors: WizardDoctor[]; clinic: WizardClinic }> {
  const [services, doctors, settings] = await Promise.all([
    getBookableServices().catch(() => []),
    getBookableDoctors().catch(() => []),
    getSiteSettings(),
  ]);
  const links = contactLinks(settings);
  return {
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category?.name ?? null,
      tagline: s.tagline,
      durationMins: s.durationMins,
      image: s.imageUrl || serviceFallbackImage(s),
    })),
    doctors: doctors
      .filter((d) => d.showOnWebsite)
      .map((d) => ({
        id: d.id,
        name: /^dr\.?\s/i.test(d.user.name) ? d.user.name : `${d.title} ${d.user.name}`.trim(),
        specialization: d.specialization,
        photoUrl: d.photoUrl,
      })),
    clinic: { name: settings.name, phone: settings.phone, tel: links.tel, address: links.address },
  };
}
