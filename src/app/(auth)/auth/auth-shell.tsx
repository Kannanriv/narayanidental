import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MapPin, ShieldCheck } from "lucide-react";
import { ArchMark } from "@/components/portal/brand";

const PHOTO = "https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=1200&q=80&auto=format&fit=crop";

/** Split auth layout: arch-masked clinic photo + brand panel on desktop, single calm column on phones. */
export function AuthShell({ children, address, aside }: { children: ReactNode; address: string; aside: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-peacock-700 text-white lg:flex lg:flex-col">
        <div className="flex items-center justify-between px-12 pt-10">
          <Link href="/" className="inline-flex items-center gap-2.5 rounded-lg">
            <span className="rounded-lg bg-white/95 p-1">
              <ArchMark className="h-7 w-6" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight">Narayani Dental</span>
          </Link>
        </div>
        <div className="flex flex-1 items-end gap-10 px-12 pb-12">
          <div className="max-w-sm flex-1 pb-6">{aside}</div>
          <div className="relative hidden w-[46%] max-w-[22rem] xl:block">
            <div className="arch relative aspect-[3/4] w-full animate-rise ring-8 ring-white/10">
              <Image src={PHOTO} alt="A treatment room at Narayani Dental Clinic" fill sizes="(min-width: 1280px) 22rem, 0px" className="object-cover" priority />
            </div>
          </div>
        </div>
        <p className="flex items-center gap-2 border-t border-white/10 px-12 py-5 text-sm text-white/70">
          <MapPin className="size-4 shrink-0" aria-hidden />
          {address}
        </p>
      </aside>

      <main id="main" className="flex flex-col bg-enamel">
        <div className="flex items-center justify-between px-5 pt-6 sm:px-8 lg:hidden">
          <Link href="/" className="inline-flex items-center gap-2.5 rounded-lg">
            <ArchMark />
            <span className="font-display text-[1.05rem] font-semibold tracking-tight text-ink">Narayani Dental</span>
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-[25rem]">{children}</div>
        </div>
        <p className="flex items-center justify-center gap-1.5 px-5 pb-6 text-xs text-muted">
          <ShieldCheck className="size-3.5" aria-hidden />
          Your health records are private and only visible to you and your care team.
        </p>
      </main>
    </div>
  );
}
