"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * Sends registered, signed-in patients to the portal booking page, but only when they open /book.
 * A guest who becomes signed in while booking (the code check signs them in) must stay here to see
 * the confirmation, so a later `active` change is ignored.
 */
export function PortalRedirect({ active, to, children }: { active: boolean; to: string; children: ReactNode }) {
  const [onOpen] = useState(active);
  const router = useRouter();
  useEffect(() => {
    if (onOpen) router.replace(to);
  }, [onOpen, to, router]);

  if (onOpen) {
    return (
      <p role="status" className="flex items-center gap-2 py-16 text-ink-soft">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Opening your booking page…
      </p>
    );
  }
  return children;
}
