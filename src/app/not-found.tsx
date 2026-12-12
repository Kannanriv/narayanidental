import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { ArchLines } from "@/components/site/section";
import { LogoMark } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main id="main" className="relative flex min-h-dvh items-center overflow-hidden bg-enamel">
      <ArchLines className="pointer-events-none absolute -right-24 bottom-0 h-[90%] text-peacock/10" />
      <div className="container-page relative py-16">
        <Link href="/" className="inline-flex items-center gap-2 font-display text-lg font-semibold text-ink">
          <LogoMark size={40} />
          Narayani Dental Clinic
        </Link>
        <p className="mt-16 font-display text-7xl font-semibold text-peacock/25 tabular sm:text-8xl" aria-hidden>
          404
        </p>
        <h1 className="mt-2 max-w-xl text-4xl font-semibold leading-tight sm:text-5xl">This page has gone missing, like a lost filling.</h1>
        <p className="mt-4 max-w-lg text-lg leading-relaxed text-ink-soft">
          The link may be old or mistyped. Everything you need is still a click away.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className={buttonClass("primary", "lg")}>
            Go to the home page
          </Link>
          <Link href="/book" className={buttonClass("accent", "lg")}>
            Book a visit
          </Link>
          <Link href="/services" className={buttonClass("secondary", "lg")}>
            See treatments
          </Link>
        </div>
      </div>
    </main>
  );
}
