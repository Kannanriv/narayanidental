import type { Doctor, User } from "@prisma/client";
import { Checkbox, Input, Textarea } from "@/components/ui/form";
import { ActionForm, FormActions, FormField, FormSubmit } from "./action-form";
import { MediaField } from "./inputs";
import { PasswordField, RoleWithDoctorProfile } from "./staff-fields";
import { saveStaffAction } from "@/server/admin/staff-actions";

export function StaffForm({ user, isSelf }: { user?: (User & { doctor: Doctor | null }) | null; isSelf?: boolean }) {
  const d = user?.doctor;
  return (
    <ActionForm action={saveStaffAction} className="space-y-5" resetOnSuccess={!user}>
      {user && <input type="hidden" name="id" value={user.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="name" label="Full name" required>
          <Input name="name" defaultValue={user?.name} maxLength={100} required autoComplete="off" />
        </FormField>
        <FormField name="email" label="Email (used to sign in)" required>
          <Input name="email" type="email" defaultValue={user?.email} maxLength={160} required autoComplete="off" />
        </FormField>
        <FormField name="phone" label="Mobile">
          <Input name="phone" type="tel" inputMode="numeric" defaultValue={user?.phone ?? ""} maxLength={16} />
        </FormField>
      </div>
      {!user && <PasswordField label="Password" required hint="At least 10 characters, with letters and numbers. Share it with them securely." />}
      <RoleWithDoctorProfile defaultRole={user?.role ?? "RECEPTIONIST"} lockRole={isSelf}>
        <div className="grid gap-4 sm:grid-cols-[6rem_1fr]">
          <FormField name="title" label="Title">
            <Input name="title" defaultValue={d?.title ?? "Dr."} maxLength={12} />
          </FormField>
          <FormField name="doctorSlug" label="Web address" hint="Leave empty to generate from the name, e.g. /doctors/narayani-shankar.">
            <Input name="doctorSlug" defaultValue={d?.slug ?? ""} maxLength={120} />
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="specialization" label="Specialisation" required>
            <Input name="specialization" defaultValue={d?.specialization ?? ""} maxLength={120} placeholder="Endodontist" />
          </FormField>
          <FormField name="qualifications" label="Qualifications" required>
            <Input name="qualifications" defaultValue={d?.qualifications ?? ""} maxLength={200} placeholder="BDS, MDS (Conservative Dentistry)" />
          </FormField>
          <FormField name="experienceYears" label="Years of experience">
            <Input name="experienceYears" type="number" min={0} max={70} defaultValue={d?.experienceYears ?? 0} />
          </FormField>
          <FormField name="registrationNo" label="Dental council registration no.">
            <Input name="registrationNo" defaultValue={d?.registrationNo ?? ""} maxLength={60} />
          </FormField>
          <FormField name="consultationFee" label="Consultation fee (₹)">
            <Input name="consultationFee" type="number" min={0} step={1} defaultValue={d?.consultationFee ?? 0} />
          </FormField>
          <div className="grid grid-cols-[1fr_6rem] gap-4">
            <FormField name="color" label="Calendar colour">
              <Input name="color" type="color" defaultValue={d?.color ?? "#2d3e61"} className="h-11 cursor-pointer p-1.5" />
            </FormField>
            <FormField name="order" label="Order" hint="On website.">
              <Input name="order" type="number" min={0} max={999} defaultValue={d?.order ?? 0} />
            </FormField>
          </div>
        </div>
        <FormField name="bio" label="Bio" hint="A few sentences for the Doctors page.">
          <Textarea name="bio" defaultValue={d?.bio ?? ""} rows={4} maxLength={3000} />
        </FormField>
        <MediaField urlName="photoUrl" fileName="photoFile" label="Photo" defaultUrl={d?.photoUrl} hint="A square portrait works best." />
        <Checkbox name="showOnWebsite" defaultChecked={d?.showOnWebsite ?? true} label="Show on the website's Doctors page" />
      </RoleWithDoctorProfile>
      <FormActions>
        <FormSubmit pendingLabel="Saving…">{user ? "Save changes" : "Add staff member"}</FormSubmit>
      </FormActions>
    </ActionForm>
  );
}
