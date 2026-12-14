import Link from "next/link";
import { Clock3, MapPin, Phone } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { contactLinks, getServicesByCategory, getSiteSettings, todaysHours } from "@/server/site/queries";
import { HeaderNav } from "./header-nav";
import { MobileMenu } from "./mobile-menu";
import { LogoMark } from "@/components/ui/logo";
import { HeaderScroll } from "./header-scroll";
import type { MenuGroup } from "./nav-data";

export function Wordmark({ name, tone = "dark" }: { name: string; tone?: "dark" | "light" }) {
  const [first, ...rest] = name.replace(/\s+clinic$/i, "").split(" ");
  return (
    <span className="inline-flex items-center gap-2.5">
      {tone === "dark" ? <LogoMark size={46} priority className="wm-logo" /> : <LogoMark size={44} tile />}
      <span className="flex flex-col leading-none">
        <span className={`wm-title font-display text-[1.35rem] font-semibold tracking-tight ${tone === "dark" ? "text-ink" : "text-white"}`}>{first}</span>
        <span className={`wm-sub mt-0.5 text-[0.7rem] font-medium ${tone === "dark" ? "text-muted" : "text-white/70"}`}>{rest.join(" ") || "Dental"} Clinic, Hosur</span>
      </span>
    </span>
  );
}

export async function SiteHeader() {
  const [settings, groups] = await Promise.all([getSiteSettings(), getServicesByCategory()]);
  const links = contactLinks(settings);
  const hours = todaysHours(settings);
  const menu: MenuGroup[] = groups.map((g) => ({
    name: g.name,
    services: g.services.map((s) => ({ name: s.name, slug: s.slug, tagline: s.tagline })),
  }));

  return (
    <>
      <div className="site-topbar bg-ink text-[0.8rem] text-white/80">
        <div className="container-page flex h-9 items-center justify-between gap-4">
          <p className="flex min-w-0 items-center gap-1.5 truncate">
            <Clock3 className="size-3.5 shrink-0 text-marigold" aria-hidden />
            <span className="truncate">{hours ? <>Open today {hours}</> : "Closed today. Book online for another day."}</span>
          </p>
          <div className="flex shrink-0 items-center gap-5">
            <a href={links.mapLink} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-1.5 hover:text-white md:inline-flex">
              <MapPin className="size-3.5" aria-hidden />
              {settings.landmark}
            </a>
            <a href={links.tel} className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-marigold">
              <Phone className="size-3.5" aria-hidden />
              <span className="tabular">{settings.phone}</span>
            </a>
          </div>
        </div>
      </div>
      <HeaderScroll />
      <header className="site-header sticky top-0 z-40 border-b border-line/80 bg-enamel/95 transition-shadow duration-300 lg:backdrop-blur-md lg:supports-[backdrop-filter]:bg-enamel/80">
        <div className="container-page flex h-16 items-center justify-between gap-4 lg:h-[4.5rem]">
          <Link href="/" className="shrink-0 rounded-lg" aria-label={`${settings.name}, home`}>
            <Wordmark name={settings.name} />
          </Link>
          <HeaderNav groups={menu} />
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link href="/auth/login" className={buttonClass("ghost", "sm", "hdr-login hidden md:inline-flex")}>
              Patient login
            </Link>
            <Link href="/book" className={buttonClass("accent", "sm", "sm:h-10 sm:px-5")}>
              Book a visit
            </Link>
            <MobileMenu groups={menu} tel={links.tel} phone={settings.phone} />
          </div>
        </div>
      </header>
    </>
  );
}
