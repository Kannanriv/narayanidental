import Link from "next/link";
import { LogoMark } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

export function PortalBrand({ href = "/portal", className, tone = "dark" }: { href?: string; className?: string; tone?: "dark" | "light" }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5 rounded-lg", className)}>
      {tone === "light" ? <LogoMark size={32} tile /> : <LogoMark size={38} priority />}
      <span className="leading-none">
        <span className={cn("block font-display text-[1.05rem] font-semibold tracking-tight", tone === "light" ? "text-white" : "text-ink")}>Narayani Dental</span>
        <span className={cn("mt-0.5 block text-[0.72rem]", tone === "light" ? "text-white/70" : "text-muted")}>Patient portal</span>
      </span>
    </Link>
  );
}
