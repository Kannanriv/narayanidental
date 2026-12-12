export const NAV_LINKS = [
  { href: "/doctors", label: "Doctors" },
  { href: "/reviews", label: "Reviews" },
  { href: "/videos", label: "Videos" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export type MenuGroup = { name: string; services: { name: string; slug: string; tagline: string }[] };
