"use client";

import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";

export default function PortalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <div className="arch flex h-24 w-20 items-end justify-center bg-mist pb-4" aria-hidden>
        <RotateCw className="size-7 text-peacock" />
      </div>
      <h1 className="mt-6 text-2xl font-semibold">This page didn&apos;t load</h1>
      <p className="mt-2 text-[0.95rem] text-muted">
        Something went wrong on our side while fetching your records. Your information is safe. Try again, or go back to your home page.
      </p>
      {error.digest && <p className="mt-2 text-xs text-muted">Reference {error.digest}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Link href="/portal" className={buttonClass("secondary")}>
          Go to home
        </Link>
      </div>
    </div>
  );
}
