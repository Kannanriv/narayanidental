import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarPlus, LogOut, Phone } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { PortalBrand } from "@/components/portal/brand";
import { FamilySwitcher } from "@/components/portal/family-switcher";
import { PortalTabBar, PortalTopNav } from "@/components/portal/portal-nav";
import { fullName } from "@/lib/utils";
import { patientLogoutAction } from "@/server/auth/actions";
import { requirePatient } from "@/server/auth/session";
import { activePatients } from "@/server/portal/context";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: { default: "Your portal", template: "%s | Narayani Dental portal" },
  robots: { index: false, follow: false },
};

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const account = await requirePatient();
  const settings = await getSettings();
  const patients = activePatients(account)
    .filter((p) => p.registrationComplete)
    .map((p) => ({ id: p.id, name: fullName(p), relation: p.relation }));
  const registered = patients.length > 0;

  const signOut = (
    <form action={patientLogoutAction}>
      <button
        type="submit"
        className="flex size-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-mist hover:text-ink"
        aria-label="Sign out"
        title="Sign out"
      >
        <LogOut className="size-[1.1rem]" aria-hidden />
      </button>
    </form>
  );

  return (
    <div className="min-h-dvh bg-enamel">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:shadow-lift">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur no-print">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <PortalBrand />
          <div className="flex items-center gap-2">
            {registered && (
              <Suspense fallback={null}>
                <FamilySwitcher patients={patients} />
              </Suspense>
            )}
            {registered && (
              <LinkButton href="/portal/book" variant="accent" size="sm" className="hidden md:inline-flex">
                <CalendarPlus className="size-4" aria-hidden />
                Book a visit
              </LinkButton>
            )}
            <div className={registered ? "hidden md:block" : undefined}>{signOut}</div>
          </div>
        </div>
        {registered && (
          <div className="mx-auto max-w-6xl px-2 sm:px-4 lg:px-6">
            <Suspense fallback={<div className="hidden h-12 md:block" />}>
              <PortalTopNav />
            </Suspense>
          </div>
        )}
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:pt-8 md:pb-16 lg:px-8">
        {children}
      </main>

      <footer className="mx-auto hidden max-w-6xl px-4 pb-10 text-sm text-muted sm:px-6 md:block lg:px-8 no-print">
        <p className="flex items-center gap-2 border-t border-line pt-6">
          <Phone className="size-4" aria-hidden />
          Questions about your care? Call{" "}
          <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="font-medium text-peacock underline-offset-4 hover:underline">
            {settings.phone}
          </a>
        </p>
      </footer>

      {registered && (
        <Suspense fallback={null}>
          <PortalTabBar />
        </Suspense>
      )}
    </div>
  );
}
