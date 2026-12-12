import {
  Activity,
  Award,
  Baby,
  BadgeCheck,
  BadgeIndianRupee,
  Clock,
  Cpu,
  Crown,
  HeartHandshake,
  HeartPulse,
  Microscope,
  ScanLine,
  ShieldCheck,
  Smile,
  SmilePlus,
  Sparkles,
  Stethoscope,
  Syringe,
  Wrench,
  type LucideProps,
} from "lucide-react";

/** Icons that can be chosen by name from the CMS (services, "Why Narayani" points). */
export const ICONS = {
  Activity,
  Award,
  Baby,
  BadgeCheck,
  BadgeIndianRupee,
  Clock,
  Cpu,
  Crown,
  HeartHandshake,
  HeartPulse,
  Microscope,
  ScanLine,
  ShieldCheck,
  Smile,
  SmilePlus,
  Sparkles,
  Stethoscope,
  Syringe,
  Wrench,
} as const;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name as IconName] ?? Sparkles;
  return <C aria-hidden {...props} />;
}
