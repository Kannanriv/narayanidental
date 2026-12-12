import type { Metadata } from "next";
import { KeyRound, Pencil, Plus } from "lucide-react";
import { DataTable, PageHeader } from "@/components/dashboard/page-header";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/misc";
import { Dialog } from "@/components/dashboard/business/dialog";
import { ToggleSwitch } from "@/components/dashboard/business/toggle-switch";
import { StaffForm } from "@/components/dashboard/business/staff-form";
import { PasswordField } from "@/components/dashboard/business/staff-fields";
import { ActionForm, FormActions, FormSubmit } from "@/components/dashboard/business/action-form";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import { formatDateTime, relativeDays } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { ROLE_LABELS } from "@/server/auth/permissions";
import { resetPasswordAction, setStaffActiveAction } from "@/server/admin/staff-actions";

export const metadata: Metadata = { title: "Doctors & staff" };

const ROLE_TONE: Record<string, BadgeTone> = { ADMIN: "marigold", DOCTOR: "peacock", RECEPTIONIST: "info", ACCOUNTANT: "neutral" };

export default async function StaffPage() {
  const me = await requireStaff("staff");
  const users = await db.user.findMany({ orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }], include: { doctor: true } });
  const active = users.filter((u) => u.active).length;

  return (
    <>
      <PageHeader
        title="Doctors & staff"
        description={`${active} active accounts. Deactivated staff can't sign in, and their history is kept.`}
        actions={
          <Dialog triggerLabel="Add staff member" triggerVariant="primary" triggerIcon={<Plus className="size-4" aria-hidden />} title="Add a staff member" side size="lg">
            <StaffForm />
          </Dialog>
        }
      />
      <DataTable>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Role</th>
            <th scope="col">Contact</th>
            <th scope="col">Last sign-in</th>
            <th scope="col">Active</th>
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const self = u.id === me.id;
            return (
              <tr key={u.id} className={cn(!u.active && "text-muted")}>
                <td>
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} src={u.doctor?.photoUrl} size={36} className={cn(!u.active && "opacity-50")} />
                    <div className="min-w-0">
                      <p className={cn("font-medium", u.active ? "text-ink" : "text-muted")}>
                        {u.name}
                        {self && <span className="ml-2 text-xs font-normal text-muted">(you)</span>}
                      </p>
                      {u.doctor && (
                        <p className="flex items-center gap-1.5 text-xs text-muted">
                          <span className="size-2 rounded-full" style={{ background: u.doctor.color }} aria-hidden />
                          {u.doctor.specialization}
                          {!u.doctor.showOnWebsite && u.role === "DOCTOR" && <span>, hidden on website</span>}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td>
                  <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABELS[u.role]}</Badge>
                </td>
                <td className="text-ink-soft">
                  <span className="block">{u.email}</span>
                  {u.phone && <span className="tabular block text-xs text-muted">{u.phone}</span>}
                </td>
                <td className="tabular whitespace-nowrap text-ink-soft">
                  {u.lastLoginAt ? <span title={formatDateTime(u.lastLoginAt)}>{relativeDays(u.lastLoginAt)}</span> : <span className="text-muted">Never</span>}
                </td>
                <td>
                  {self ? (
                    <span className="text-xs text-muted">Can&apos;t deactivate yourself</span>
                  ) : (
                    <ToggleSwitch size="sm" hideLabel label={`${u.name} can sign in`} checked={u.active} action={setStaffActiveAction.bind(null, u.id)} />
                  )}
                </td>
                <td>
                  <div className="flex justify-end gap-1">
                    <Dialog triggerVariant="ghost" triggerIcon={<KeyRound className="size-4" aria-hidden />} triggerAriaLabel={`Set a new password for ${u.name}`} title={`New password for ${u.name}`} description={self ? "You stay signed in here." : "They'll be signed out everywhere and need the new password."} size="sm">
                      <ActionForm action={resetPasswordAction.bind(null, u.id)} className="space-y-4">
                        <PasswordField label="New password" required />
                        <FormActions>
                          <FormSubmit pendingLabel="Saving…">Set password</FormSubmit>
                        </FormActions>
                      </ActionForm>
                    </Dialog>
                    <Dialog triggerVariant="ghost" triggerIcon={<Pencil className="size-4" aria-hidden />} triggerAriaLabel={`Edit ${u.name}`} title={`Edit ${u.name}`} side size="lg">
                      <StaffForm user={u} isSelf={self} />
                    </Dialog>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
    </>
  );
}
