import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { Sidebar } from "@/components/dashboard/sidebar";
import { NAV } from "@/components/dashboard/nav";
import { Avatar } from "@/components/ui/misc";
import { requireStaff } from "@/server/auth/session";
import { can, ROLE_LABELS } from "@/server/auth/permissions";
import { staffLogoutAction } from "@/server/auth/actions";

export const metadata: Metadata = { title: { default: "Clinic console", template: "%s · Clinic console" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff("dashboard");
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(user.role, i.perm)) })).filter((g) => g.items.length);

  const footer = (
    <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
      <Avatar name={user.name} src={user.doctor?.photoUrl} size={34} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{user.name}</p>
        <p className="text-xs text-white/50">{ROLE_LABELS[user.role]}</p>
      </div>
      <form action={staffLogoutAction}>
        <button type="submit" className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Sign out">
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#f5f7fa] lg:flex">
      <Sidebar groups={groups} clinicName="Narayani Dental" footer={footer} />
      <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        {children}
      </main>
    </div>
  );
}
