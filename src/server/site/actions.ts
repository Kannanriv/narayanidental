"use server";

import { db } from "@/lib/db";
import { str } from "@/lib/utils";
import { enquirySchema, fieldErrors, type ActionState } from "@/lib/validators";

const SOURCES = new Set(["contact-form", "service-page", "home"]);

/** Website contact form → Enquiry (admin follows up from /admin/enquiries). */
export async function submitEnquiryAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  // Honeypot: real people never see or fill this field. Pretend success so bots learn nothing.
  if (str(form, "company_website")) return { ok: true, message: "Thanks, we'll call you back shortly." };

  const parsed = enquirySchema.safeParse({
    name: str(form, "name"),
    phone: str(form, "phone"),
    email: str(form, "email"),
    subject: str(form, "subject"),
    message: str(form, "message"),
  });
  if (!parsed.success) return { error: "Please fix the highlighted fields and send again.", fields: fieldErrors(parsed.error) };

  const source = str(form, "source");
  try {
    await db.enquiry.create({ data: { ...parsed.data, source: SOURCES.has(source) ? source : "contact-form" } });
  } catch {
    return { error: "We couldn't send your message just now. Please call or WhatsApp us instead." };
  }
  return { ok: true, message: `Thanks, ${parsed.data.name.split(" ")[0]}. We'll call you on ${parsed.data.phone} within working hours.` };
}
