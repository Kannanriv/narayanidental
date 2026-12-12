"use client";

import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input, Label, Select } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { passwordStrength } from "@/server/admin/password-strength";
import { useActionFormState } from "./action-form";

/** Password input with show/hide and a live strength meter. */
export function PasswordField({ label, required, hint }: { label: string; required?: boolean; hint?: string }) {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const { state } = useActionFormState();
  const err = state?.fields?.password;
  const s = passwordStrength(pw);
  const bar = ["bg-danger", "bg-danger", "bg-warning", "bg-success", "bg-success"][s.score];
  return (
    <div>
      <Label htmlFor="f-password">
        {label}
        {required && (
          <span className="ml-0.5 text-danger" aria-hidden>
            *
          </span>
        )}
      </Label>
      <div className="relative">
        <Input
          id="f-password"
          name="password"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          required={required}
          aria-invalid={err ? true : undefined}
          aria-describedby="f-password-hint"
          className="pr-11"
        />
        <button type="button" onClick={() => setShow((v) => !v)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
          {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
      {pw && (
        <div className="mt-2 flex gap-1" aria-hidden>
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className={cn("h-1 flex-1 rounded-full", i <= Math.max(1, s.score) ? bar : "bg-line")} />
          ))}
        </div>
      )}
      <p id="f-password-hint" aria-live="polite" className={cn("mt-1.5 text-sm", err ? "text-danger" : "text-muted")}>
        {err ?? (pw ? `${s.label}. ${s.hint}` : (hint ?? s.hint))}
      </p>
    </div>
  );
}

const ROLE_OPTIONS = [
  { value: "RECEPTIONIST", label: "Front desk", help: "Appointments, patients, billing and enquiries." },
  { value: "DOCTOR", label: "Doctor", help: "Appointments, patients and clinical records." },
  { value: "ACCOUNTANT", label: "Accounts", help: "Billing, refunds and reports." },
  { value: "ADMIN", label: "Administrator", help: "Everything, including settings and staff." },
];

/** Role select; the doctor profile fields (children) only show, and only submit, for the Doctor role. */
export function RoleWithDoctorProfile({ defaultRole, lockRole, children }: { defaultRole: string; lockRole?: boolean; children: ReactNode }) {
  const [role, setRole] = useState(defaultRole);
  const { state } = useActionFormState();
  const err = state?.fields?.role;
  return (
    <>
      <div>
        <Label htmlFor="f-role">Role</Label>
        <Select id="f-role" name="role" value={role} onChange={(e) => setRole(e.target.value)} disabled={lockRole} aria-describedby="f-role-hint">
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </Select>
        {lockRole && <input type="hidden" name="role" value={role} />}
        <p id="f-role-hint" className={cn("mt-1.5 text-sm", err ? "text-danger" : "text-muted")}>
          {err ?? (lockRole ? "You can't change your own role." : ROLE_OPTIONS.find((r) => r.value === role)?.help)}
        </p>
      </div>
      <fieldset disabled={role !== "DOCTOR"} hidden={role !== "DOCTOR"} className="space-y-4 rounded-xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold text-ink">Doctor profile</legend>
        {children}
      </fieldset>
    </>
  );
}
