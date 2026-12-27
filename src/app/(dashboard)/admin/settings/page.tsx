import { reelUrl } from "@/lib/instagram";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CheckCircle2, CircleDashed, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Input, Select, Textarea } from "@/components/ui/form";
import { ActionForm, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { HoursEditor } from "@/components/dashboard/business/hours-editor";
import { MediaField } from "@/components/dashboard/business/inputs";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { saveSettingsAction } from "@/server/admin/settings-actions";
import { sendTestSmsAction } from "@/server/admin/notification-actions";
import { otpChannel } from "@/server/auth/otp";
import { whatsappProvider } from "@/server/notify";
import type { TemplateKey } from "@/server/notify/templates";

const TEST_MESSAGES: [TemplateKey, string][] = [
  ["OTP", "Login code"],
  ["APPOINTMENT_REQUESTED", "Booking received"],
  ["APPOINTMENT_CONFIRMED", "Booking confirmed"],
  ["APPOINTMENT_RESCHEDULED", "Booking moved"],
  ["APPOINTMENT_CANCELLED", "Booking cancelled"],
  ["REMINDER", "Visit reminder"],
  ["PAYMENT_RECEIVED", "Payment received"],
  ["PAYMENT_DUE", "Payment due"],
  ["REVIEW_REQUEST", "Review request"],
  ["RECALL", "Check-up recall"],
];
import { cashfreeMode, isCashfreeMock } from "@/server/payments/cashfree";
import type { OpeningHours } from "@/server/settings";

export const metadata: Metadata = { title: "Clinic settings" };

const NAV = [
  { id: "profile", label: "Clinic profile" },
  { id: "hours", label: "Opening hours" },
  { id: "homepage", label: "Home page" },
  { id: "social", label: "Social & reviews" },
  { id: "billing", label: "Billing" },
  { id: "integrations", label: "Integrations" },
];

function Section({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-6 rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
      <header className="border-b border-line px-5 py-4">
        <h2 id={`${id}-h`} className="text-base font-semibold">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-muted">{description}</p>
      </header>
      <div className="px-5 py-5">{children}</div>
    </section>
  );
}

type Status = "ok" | "warn" | "off";
function Integration({ name, status, detail }: { name: string; status: Status; detail: string }) {
  const Ico = status === "ok" ? CheckCircle2 : status === "warn" ? TriangleAlert : CircleDashed;
  return (
    <li className="flex items-start gap-3 py-3">
      <Ico className={cn("mt-0.5 size-5 shrink-0", status === "ok" ? "text-success" : status === "warn" ? "text-warning" : "text-muted")} aria-hidden />
      <div>
        <p className="font-medium text-ink">
          {name}
          <span className="sr-only">: {status === "ok" ? "configured" : status === "warn" ? "needs attention" : "not configured"}</span>
        </p>
        <p className="text-sm text-muted">{detail}</p>
      </div>
    </li>
  );
}

export default async function SettingsPage() {
  await requireStaff("settings");
  // Read fresh (not the cached public copy) so the form always shows what's saved.
  const s = await db.clinicSettings.findUnique({ where: { id: "clinic" } });
  if (!s) throw new Error("Clinic settings are missing. Run the database seed.");
  const hours = (s.hours as OpeningHours) ?? [];

  // Presence checks only. Never render secret values.
  const env = (k: string) => Boolean(process.env[k]?.trim());
  const cfMock = isCashfreeMock();
  const cfMode = cashfreeMode();
  const msg91 = process.env.NOTIFY_PROVIDER === "msg91";
  const siteUrlSet = env("NEXT_PUBLIC_SITE_URL");
  const otpByWhatsApp = otpChannel() === "WHATSAPP";
  const wa = whatsappProvider();
  const waReady = wa === "meta" ? env("META_WA_TOKEN") && env("META_WA_PHONE_NUMBER_ID") : wa === "msg91" ? env("MSG91_AUTH_KEY") && env("MSG91_WHATSAPP_NUMBER") : false;

  return (
    <>
      <PageHeader title="Clinic settings" description={`Contact details, hours and website content. Last changed ${formatDateTime(s.updatedAt)}.`} />
      <div className="grid gap-6 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-6 space-y-0.5 text-sm">
            {NAV.map((n) => (
              <li key={n.id}>
                <a href={`#${n.id}`} className="block rounded-lg px-3 py-1.5 text-ink-soft hover:bg-white hover:text-ink">
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="max-w-3xl space-y-6">
          <Section id="profile" title="Clinic profile" description="Shown in the website header, footer, contact page, invoices and messages.">
            <ActionForm action={saveSettingsAction.bind(null, "profile")} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField name="name" label="Clinic name" required>
                  <Input name="name" defaultValue={s.name} maxLength={100} required />
                </FormField>
                <FormField name="tagline" label="Tagline">
                  <Input name="tagline" defaultValue={s.tagline} maxLength={160} />
                </FormField>
                <FormField name="phone" label="Phone" required>
                  <Input name="phone" type="tel" defaultValue={s.phone} maxLength={20} required />
                </FormField>
                <FormField name="altPhone" label="Alternate phone">
                  <Input name="altPhone" type="tel" defaultValue={s.altPhone ?? ""} maxLength={20} />
                </FormField>
                <FormField name="whatsapp" label="WhatsApp number" required>
                  <Input name="whatsapp" type="tel" defaultValue={s.whatsapp} maxLength={20} required />
                </FormField>
                <FormField name="email" label="Email" required>
                  <Input name="email" type="email" defaultValue={s.email} maxLength={160} required />
                </FormField>
              </div>
              <fieldset className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                <legend className="sr-only">Address</legend>
                <FormField name="addressLine" label="Street address" required className="sm:col-span-2">
                  <Input name="addressLine" defaultValue={s.addressLine} maxLength={200} required />
                </FormField>
                <FormField name="landmark" label="Landmark" className="sm:col-span-2">
                  <Input name="landmark" defaultValue={s.landmark} maxLength={120} />
                </FormField>
                <FormField name="city" label="City" required>
                  <Input name="city" defaultValue={s.city} maxLength={60} required />
                </FormField>
                <div className="grid grid-cols-[1fr_8rem] gap-4">
                  <FormField name="state" label="State" required>
                    <Input name="state" defaultValue={s.state} maxLength={60} required />
                  </FormField>
                  <FormField name="pincode" label="PIN code" required>
                    <Input name="pincode" defaultValue={s.pincode} inputMode="numeric" maxLength={6} required className="tabular" />
                  </FormField>
                </div>
              </fieldset>
              <fieldset className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                <legend className="sr-only">Map</legend>
                <FormField name="mapEmbedUrl" label="Map embed" hint="In Google Maps: Share, Embed a map. Paste the link or the whole code." className="sm:col-span-2">
                  <Input name="mapEmbedUrl" defaultValue={s.mapEmbedUrl ?? ""} maxLength={1500} />
                </FormField>
                <FormField name="mapLink" label="Directions link" hint="Opens Google Maps on phones." className="sm:col-span-2">
                  <Input name="mapLink" defaultValue={s.mapLink ?? ""} maxLength={500} />
                </FormField>
                <FormField name="latitude" label="Latitude">
                  <Input name="latitude" defaultValue={s.latitude ?? ""} inputMode="decimal" className="tabular" />
                </FormField>
                <FormField name="longitude" label="Longitude">
                  <Input name="longitude" defaultValue={s.longitude ?? ""} inputMode="decimal" className="tabular" />
                </FormField>
              </fieldset>
              <FormActions>
                <FormSubmit pendingLabel="Saving…">Save profile</FormSubmit>
              </FormActions>
            </ActionForm>
          </Section>

          <Section id="hours" title="Opening hours" description="The hours patients see on the website and in Google results.">
            <HoursEditor action={saveSettingsAction.bind(null, "hours")} initial={hours} />
          </Section>

          <Section id="homepage" title="Home page" description="The first thing patients read. Keep the headline short and specific.">
            <ActionForm action={saveSettingsAction.bind(null, "homepage")} className="space-y-4">
              <FormField name="heroTitle" label="Headline" hint="Wrap one word in *asterisks* to show it in the italic accent." required>
                <Input name="heroTitle" defaultValue={s.heroTitle} maxLength={140} required />
              </FormField>
              <FormField name="heroSubtitle" label="Supporting line">
                <Textarea name="heroSubtitle" defaultValue={s.heroSubtitle} rows={2} maxLength={400} />
              </FormField>
              <MediaField urlName="heroImageUrl" fileName="heroImageFile" label="Hero image" defaultUrl={s.heroImageUrl} hint="Optional. Leave empty to use the built-in 4K photo. A replacement should be landscape, at least 3000 px wide, with the subject on the right." />
              <div className="border-t border-line pt-4" />
              <FormField name="aboutTitle" label="About heading" required>
                <Input name="aboutTitle" defaultValue={s.aboutTitle} maxLength={140} required />
              </FormField>
              <FormField name="aboutText" label="About text" hint="Blank lines start new paragraphs.">
                <Textarea name="aboutText" defaultValue={s.aboutText} rows={6} maxLength={5000} />
              </FormField>
              <MediaField urlName="aboutImageUrl" fileName="aboutImageFile" label="About image" defaultUrl={s.aboutImageUrl} />
              <FormActions>
                <FormSubmit pendingLabel="Saving…">Save home page</FormSubmit>
              </FormActions>
            </ActionForm>
          </Section>

          <Section id="social" title="Social & reviews" description="Links in the footer, and where the review page sends happy patients.">
            <ActionForm action={saveSettingsAction.bind(null, "social")} className="space-y-4">
              <FormField name="googleReviewUrl" label="Google review link" hint="From your Google Business Profile: Ask for reviews.">
                <Input name="googleReviewUrl" defaultValue={s.googleReviewUrl ?? ""} maxLength={500} />
              </FormField>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField name="facebookUrl" label="Facebook">
                  <Input name="facebookUrl" defaultValue={s.facebookUrl ?? ""} maxLength={300} />
                </FormField>
                <FormField name="instagramUrl" label="Instagram">
                  <Input name="instagramUrl" defaultValue={s.instagramUrl ?? ""} maxLength={300} />
                </FormField>
                <FormField name="youtubeUrl" label="YouTube">
                  <Input name="youtubeUrl" defaultValue={s.youtubeUrl ?? ""} maxLength={300} />
                </FormField>
              </div>
              <FormField
                name="instagramReels"
                label="Instagram reels on the home page"
                hint="One reel link per line, in the order to show them (up to 12). On Instagram: ⋯ → Copy link. Leave empty to hide the section."
              >
                <Textarea name="instagramReels" defaultValue={s.instagramReels.map(reelUrl).join("\n")} rows={5} maxLength={4000} />
              </FormField>
              <FormActions>
                <FormSubmit pendingLabel="Saving…">Save links</FormSubmit>
              </FormActions>
            </ActionForm>
          </Section>

          <Section id="billing" title="Billing" description="Printed on invoices and used for online booking.">
            <ActionForm action={saveSettingsAction.bind(null, "billing")} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField name="gstin" label="GSTIN" hint="Leave empty if not registered.">
                  <Input name="gstin" defaultValue={s.gstin ?? ""} maxLength={15} className="tabular uppercase" />
                </FormField>
                <FormField name="invoicePrefix" label="Invoice prefix" hint={`Next invoices look like ${s.invoicePrefix}-${new Date().getFullYear()}-00042.`} required>
                  <Input name="invoicePrefix" defaultValue={s.invoicePrefix} maxLength={8} className="uppercase" required />
                </FormField>
                <FormField name="bookingAdvance" label="Booking advance (₹)" hint="Paid online when booking. 0 means no advance.">
                  <Input name="bookingAdvance" type="number" min={0} max={50000} step={1} defaultValue={s.bookingAdvance} className="tabular" />
                </FormField>
              </div>
              <FormActions>
                <FormSubmit pendingLabel="Saving…">Save billing</FormSubmit>
              </FormActions>
            </ActionForm>
          </Section>

          <Section id="integrations" title="Integrations" description="Set in the server's environment by your developer. Values are never shown here.">
            <ul className="divide-y divide-line/70">
              <Integration
                name={`Cashfree payments: ${cfMock ? "Mock" : cfMode === "production" ? "Production" : "Sandbox"}`}
                status={cfMock ? "warn" : env("CASHFREE_SECRET_KEY") ? (cfMode === "production" ? "ok" : "warn") : "warn"}
                detail={
                  cfMock
                    ? "No app ID set, so online payments use the built-in test checkout. No real money moves."
                    : !env("CASHFREE_SECRET_KEY")
                      ? "App ID is set but the secret key is missing. Payments and webhooks will fail."
                      : cfMode === "production"
                        ? "Live payments are on. Webhook signatures are verified with the secret key."
                        : "Connected to the Cashfree sandbox. Switch CASHFREE_ENV to production to take real payments."
                }
              />
              <Integration
                name={`SMS (MSG91): ${msg91 ? "On" : "Off"}`}
                status={msg91 ? (env("MSG91_AUTH_KEY") ? "ok" : "warn") : "off"}
                detail={
                  msg91
                    ? env("MSG91_AUTH_KEY")
                      ? "Text messages go to patients."
                      : "MSG91 is selected but the auth key is missing, so every message fails."
                    : "Messages are only written to the log and the server console (development mode)."
                }
              />
              <Integration
                name={`WhatsApp (${wa === "meta" ? "Meta Cloud API" : wa === "msg91" ? "MSG91" : "off"})`}
                status={wa === "console" ? "off" : waReady ? "ok" : "warn"}
                detail={
                  wa === "console"
                    ? "WhatsApp messages are only written to the log (development mode)."
                    : waReady
                      ? `Messages go to patients on WhatsApp.${otpByWhatsApp ? " Login codes are sent here first." : ""}`
                      : wa === "meta"
                        ? "META_WA_TOKEN or META_WA_PHONE_NUMBER_ID is missing, so WhatsApp messages fail."
                        : "The MSG91 auth key or WhatsApp number is missing, so WhatsApp messages fail."
                }
              />
              <Integration
                name="Appointment reminders"
                status={env("CRON_SECRET") ? "ok" : "warn"}
                detail={env("CRON_SECRET") ? "The scheduled reminder job is protected with a secret." : "CRON_SECRET is not set, so automatic reminders won't run."}
              />
              <Integration
                name="Website address"
                status={siteUrlSet ? "ok" : "warn"}
                detail={siteUrlSet ? "Links in messages point to the public website." : "NEXT_PUBLIC_SITE_URL is not set, so payment links in messages point to localhost."}
              />
            </ul>

            <div className="mt-4 border-t border-line pt-5">
              <h3 className="text-sm font-semibold">Send a test message</h3>
              <p className="mt-0.5 text-sm text-muted">
                Login codes go by {otpByWhatsApp ? "WhatsApp" : "SMS"}. Sends sample details, not patient data.
              </p>
              <ActionForm action={sendTestSmsAction} className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_9rem_auto] sm:items-end">
                <FormField name="phone" label="Mobile number" required>
                  <Input inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" />
                </FormField>
                <FormField name="template" label="Message">
                  <Select defaultValue="OTP">
                    {TEST_MESSAGES.map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField name="channel" label="Send by">
                  <Select defaultValue={otpByWhatsApp ? "WHATSAPP" : "SMS"}>
                    <option value="SMS">SMS</option>
                    <option value="WHATSAPP">WhatsApp</option>
                  </Select>
                </FormField>
                <FormSubmit pendingLabel="Sending…">Send test</FormSubmit>
              </ActionForm>
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}
