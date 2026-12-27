import Link from "next/link";
import { Facebook, Instagram, Mail, MapPin, Phone, Youtube } from "lucide-react";
import { WhatsAppIcon } from "./whatsapp-icon";
import { contactLinks, getSiteSettings, getWebsiteServices, todaysHours } from "@/server/site/queries";
import { intlDigits } from "@/server/site/hours";
import { ClinicChat } from "./clinic-chat";
import { Wordmark } from "./site-header";

const QUICK_LINKS = [
  { href: "/why-narayani", label: "Why Narayani" },
  { href: "/doctors", label: "Our doctors" },
  { href: "/reviews", label: "Patient reviews" },
  { href: "/videos", label: "Videos" },
  { href: "/gallery", label: "Smile gallery" },
  { href: "/blog", label: "Dental guides" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export async function SiteFooter() {
  const [settings, services] = await Promise.all([getSiteSettings(), getWebsiteServices()]);
  const links = contactLinks(settings);
  const socials = [
    { href: settings.facebookUrl, label: "Facebook", Icon: Facebook },
    { href: settings.instagramUrl, label: "Instagram", Icon: Instagram },
    { href: settings.youtubeUrl, label: "YouTube", Icon: Youtube },
  ].filter((s): s is typeof s & { href: string } => !!s.href);

  return (
    <footer className="px-2 pb-24 pt-2 sm:px-3 sm:pt-3 lg:pb-3">
      <div className="rounded-[1.75rem] bg-ink pb-10 pt-16 text-white/75 sm:rounded-[2.5rem]">
      <div className="container-page">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr_1fr_1.2fr]">
          <div>
            <Wordmark name={settings.name} tone="light" />
            <p className="mt-5 max-w-xs leading-relaxed">{settings.tagline}. Specialist root canal and implant care, and everyday dentistry for the whole family.</p>
            {socials.length > 0 && (
              <ul className="mt-6 flex gap-2">
                {socials.map(({ href, label, Icon }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex size-10 items-center justify-center rounded-full ring-1 ring-white/20 hover:bg-white/10 hover:text-white"
                    >
                      <Icon className="size-4" aria-hidden />
                      <span className="sr-only">{label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <nav aria-label="Treatments">
            <h2 className="font-display text-base font-semibold text-white">Treatments</h2>
            <ul className="mt-4 space-y-2.5">
              {services.slice(0, 8).map((s) => (
                <li key={s.id}>
                  <Link href={`/services/${s.slug}`} className="hover:text-white">
                    {s.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/services" className="font-semibold text-marigold hover:text-white">
                  All treatments
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Clinic">
            <h2 className="font-display text-base font-semibold text-white">Clinic</h2>
            <ul className="mt-4 space-y-2.5">
              {QUICK_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/auth/login" className="hover:text-white">
                  Patient login
                </Link>
              </li>
            </ul>
          </nav>

          <div>
            <h2 className="font-display text-base font-semibold text-white">Visit us</h2>
            <address className="mt-4 space-y-3 not-italic">
              <a href={links.mapLink} target="_blank" rel="noopener noreferrer" className="flex gap-2.5 hover:text-white">
                <MapPin className="mt-0.5 size-4 shrink-0 text-marigold" aria-hidden />
                <span>{links.address}</span>
              </a>
              <a href={links.tel} className="flex items-center gap-2.5 hover:text-white">
                <Phone className="size-4 shrink-0 text-marigold" aria-hidden />
                <span className="tabular">{settings.phone}</span>
              </a>
              <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 hover:text-white">
                <WhatsAppIcon className="size-4 shrink-0 text-marigold" />
                WhatsApp us
              </a>
              <a href={links.email} className="flex items-center gap-2.5 break-all hover:text-white">
                <Mail className="size-4 shrink-0 text-marigold" aria-hidden />
                {settings.email}
              </a>
            </address>
            <dl className="mt-6 space-y-1.5 text-sm">
              {settings.hours.map((h, i) => (
                <div key={i} className="flex justify-between gap-4 border-b border-white/10 pb-1.5">
                  <dt>{h.day}</dt>
                  <dd className="tabular text-right text-white">{h.time}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {settings.name}, {settings.city}. All rights reserved.
          </p>
          <p className="flex gap-5">
            <Link href="/auth/staff-login" className="hover:text-white">
              Staff login
            </Link>
            <Link href="/sitemap.xml" className="hover:text-white">
              Sitemap
            </Link>
          </p>
        </div>
      </div>
      </div>
    </footer>
  );
}

/** Help chat, WhatsApp button (desktop) and Call / Book bar (mobile). */
export async function FloatingActions() {
  const [settings, services] = await Promise.all([getSiteSettings(), getWebsiteServices()]);
  const links = contactLinks(settings);
  return (
    <>
      <ClinicChat
        clinic={{
          name: settings.name,
          phone: settings.phone,
          tel: links.tel,
          waDigits: intlDigits(settings.whatsapp || settings.phone),
          address: links.address,
          mapLink: links.mapLink,
          hours: settings.hours,
          todayHours: todaysHours(settings),
          // Names and links only: no prices reach the browser.
          services: services.map((s) => ({ name: s.name, slug: s.slug })),
        }}
      />
      <a
        href={links.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-30 hidden size-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lift transition-transform hover:scale-105 lg:inline-flex"
      >
        <WhatsAppIcon className="size-8" />
        <span className="sr-only">Chat with us on WhatsApp</span>
      </a>
      <div className="site-mobile-bar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        <div className="grid grid-cols-[auto_auto_1fr] gap-2">
          <a href={links.tel} className="inline-flex h-12 items-center justify-center gap-2 rounded-full px-4 font-semibold text-ink ring-1 ring-line">
            <Phone className="size-4" aria-hidden />
            Call
          </a>
          <a
            href={links.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex size-12 items-center justify-center rounded-full bg-[#25d366] text-white"
          >
            <WhatsAppIcon className="size-6" />
            <span className="sr-only">WhatsApp</span>
          </a>
          <Link href="/book" className="inline-flex h-12 items-center justify-center rounded-full bg-marigold font-semibold text-ink hover:bg-marigold-600">
            Book a visit
          </Link>
        </div>
      </div>
    </>
  );
}
