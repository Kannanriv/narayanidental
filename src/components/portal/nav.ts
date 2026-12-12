import {
  CalendarDays,
  ClipboardList,
  FileText,
  House,
  Pill,
  ReceiptIndianRupee,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

export type PortalNavItem = { href: string; label: string; short?: string; icon: LucideIcon };

export const PORTAL_NAV: PortalNavItem[] = [
  { href: "/portal", label: "Home", icon: House },
  { href: "/portal/appointments", label: "Appointments", short: "Visits", icon: CalendarDays },
  { href: "/portal/history", label: "History", icon: ClipboardList },
  { href: "/portal/prescriptions", label: "Prescriptions", icon: Pill },
  { href: "/portal/documents", label: "Documents", icon: FileText },
  { href: "/portal/invoices", label: "Bills", icon: ReceiptIndianRupee },
  { href: "/portal/family", label: "Family", icon: Users },
  { href: "/portal/profile", label: "Profile", icon: UserRound },
];

export function isActivePath(pathname: string, href: string) {
  return href === "/portal" ? pathname === "/portal" : pathname === href || pathname.startsWith(href + "/");
}
