"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Loader2, Search } from "lucide-react";

/** Search-as-you-type that updates ?q= (server renders results). Enter submits immediately. */
export function PatientSearch({ initial }: { initial: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [pending, start] = useTransition();
  const timer = useRef<number | undefined>(undefined);
  const go = (v: string) => start(() => router.replace(v.trim() ? `/admin/patients?q=${encodeURIComponent(v.trim())}` : "/admin/patients"));

  return (
    <form
      role="search"
      className="relative w-full sm:max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        window.clearTimeout(timer.current);
        go(q);
      }}
    >
      <label htmlFor="patient-q" className="sr-only">
        Search patients
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        id="patient-q"
        type="search"
        value={q}
        placeholder="Name, mobile number or NDC code"
        autoComplete="off"
        onChange={(e) => {
          const v = e.target.value;
          setQ(v);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => go(v), 300);
        }}
        className="h-10 w-full rounded-full border border-line bg-white pr-10 pl-10 text-sm text-ink placeholder:text-muted/70 focus:border-peacock focus:ring-3 focus:ring-peacock/15 focus:outline-none"
      />
      {pending && <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" aria-label="Searching" />}
    </form>
  );
}
