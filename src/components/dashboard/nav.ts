import type { Permission } from "@/server/auth/permissions";

export type NavItem = { href: string; label: string; icon: string; perm: Permission };
export type NavGroup = { label: string; items: NavItem[] };

/** Single source of truth for the staff sidebar. Items are hidden when the role lacks the permission. */
export const NAV: NavGroup[] = [
  {
    label: "Clinic",
    items: [
      { href: "/admin", label: "Overview", icon: "LayoutDashboard", perm: "dashboard" },
      { href: "/admin/appointments", label: "Appointments", icon: "CalendarDays", perm: "appointments" },
      { href: "/admin/queue", label: "Today's queue", icon: "ListOrdered", perm: "appointments" },
      { href: "/admin/patients", label: "Patients", icon: "Users", perm: "patients" },
      { href: "/admin/enquiries", label: "Enquiries", icon: "Inbox", perm: "enquiries" },
    ],
  },
  {
    label: "Billing",
    items: [
      { href: "/admin/billing", label: "Invoices", icon: "ReceiptText", perm: "billing" },
      { href: "/admin/payments", label: "Payments", icon: "Wallet", perm: "billing" },
      { href: "/admin/reports", label: "Reports", icon: "ChartNoAxesCombined", perm: "reports" },
    ],
  },
  {
    label: "Setup",
    items: [
      { href: "/admin/services", label: "Services & pricing", icon: "Stethoscope", perm: "services" },
      { href: "/admin/staff", label: "Doctors & staff", icon: "UserCog", perm: "staff" },
      { href: "/admin/schedule", label: "Schedules & leave", icon: "CalendarClock", perm: "staff" },
    ],
  },
  {
    label: "Website",
    items: [
      { href: "/admin/cms/reviews", label: "Reviews", icon: "Star", perm: "cms" },
      { href: "/admin/cms/videos", label: "Videos", icon: "Clapperboard", perm: "cms" },
      { href: "/admin/cms/content", label: "Why us & stats", icon: "Sparkles", perm: "cms" },
      { href: "/admin/cms/gallery", label: "Gallery", icon: "Images", perm: "cms" },
      { href: "/admin/cms/blog", label: "Blog", icon: "Newspaper", perm: "cms" },
      { href: "/admin/cms/faq", label: "FAQs", icon: "CircleHelp", perm: "cms" },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin/notifications", label: "Messages log", icon: "MessageSquareText", perm: "notifications" },
      { href: "/admin/settings", label: "Clinic settings", icon: "Settings", perm: "settings" },
      { href: "/admin/audit", label: "Audit log", icon: "ShieldCheck", perm: "audit" },
    ],
  },
];
