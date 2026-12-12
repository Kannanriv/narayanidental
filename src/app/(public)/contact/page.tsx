import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck2, Mail, MessageCircle, Phone } from "lucide-react";
import { LocationBlock } from "@/components/site/blocks";
import { EnquiryForm } from "@/components/site/enquiry-form";
import { contactLinks, getSiteSettings } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Contact and directions",
  description: "Call, WhatsApp or message Narayani Dental Clinic, opposite Sabhari Eye Hospital, Hosur. Opening hours, map and directions.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const settings = await getSiteSettings();
  const links = contactLinks(settings);
  const channels = [
    { href: links.tel, label: "Call the front desk", value: settings.phone, Icon: Phone, external: false },
    { href: links.whatsapp, label: "WhatsApp", value: "Message us any time", Icon: MessageCircle, external: true },
    { href: links.email, label: "Email", value: settings.email, Icon: Mail, external: false },
  ];

  return (
    <>
      <header className="border-b border-line bg-mist-2">
        <div className="container-page grid gap-12 py-12 sm:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <h1 className="text-4xl font-semibold leading-[1.05] sm:text-5xl">Talk to us</h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-soft">
              In pain right now? Call. For anything else, a message works too, and we&rsquo;ll get back to you during opening hours.
            </p>
            <ul className="mt-8 space-y-3">
              {channels.map(({ href, label, value, Icon, external }) => (
                <li key={label}>
                  <a
                    href={href}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-white p-4 transition-colors hover:border-peacock/40"
                  >
                    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-mist text-peacock">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink">{label}</span>
                      <span className="block truncate text-sm text-muted">{value}</span>
                    </span>
                  </a>
                </li>
              ))}
              <li>
                <Link href="/book" className="flex items-center gap-4 rounded-[var(--radius-card)] bg-marigold p-4 text-ink hover:bg-marigold-600">
                  <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white/60">
                    <CalendarCheck2 className="size-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-semibold">Book a visit online</span>
                    <span className="block text-sm text-ink/75">Pick a time that suits you, in about a minute</span>
                  </span>
                </Link>
              </li>
            </ul>
          </div>
          <section aria-labelledby="form-heading" className="rounded-[1.5rem] border border-line bg-white p-6 shadow-soft sm:p-8">
            <h2 id="form-heading" className="text-2xl font-semibold">
              Send us a message
            </h2>
            <p className="mb-6 mt-1 text-ink-soft">We&rsquo;ll call you back. Please don&rsquo;t include medical records here.</p>
            <EnquiryForm source="contact-form" />
          </section>
        </div>
      </header>
      <LocationBlock settings={settings} />
    </>
  );
}
