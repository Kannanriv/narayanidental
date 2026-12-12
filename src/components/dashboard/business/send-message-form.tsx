"use client";

import { useState } from "react";
import { Label, Select, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { ActionForm, FieldError, FormActions, FormField, FormSubmit } from "./action-form";
import { PatientPicker, type PickedPatient } from "./patient-picker";

export function SendMessageForm({
  action,
  search,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  search: (q: string) => Promise<PickedPatient[]>;
}) {
  const [patient, setPatient] = useState<PickedPatient | null>(null);
  const [text, setText] = useState("");
  const segments = Math.max(1, Math.ceil(text.length / 160));
  return (
    <ActionForm
      action={action}
      className="space-y-4"
      resetOnSuccess
      onSuccess={() => {
        setPatient(null);
        setText("");
      }}
    >
      <div>
        <Label htmlFor="msg-patient">Patient</Label>
        <PatientPicker search={search} value={patient} onChange={setPatient} name="patientId" inputId="msg-patient" />
        <FieldError name="patient" />
      </div>
      <FormField name="channel" label="Send by">
        <Select name="channel" defaultValue="BOTH">
          <option value="BOTH">SMS and WhatsApp</option>
          <option value="SMS">SMS only</option>
          <option value="WHATSAPP">WhatsApp only</option>
        </Select>
      </FormField>
      <div>
        <Label htmlFor="f-message">Message</Label>
        <Textarea id="f-message" name="message" rows={4} maxLength={480} value={text} onChange={(e) => setText(e.target.value)} aria-describedby="msg-count" />
        <p id="msg-count" className={cn("tabular mt-1.5 text-sm", text.length > 440 ? "text-warning" : "text-muted")}>
          {text.length}/480 characters, {segments} SMS. Don&apos;t include clinical details.
        </p>
        <FieldError name="message" />
      </div>
      <FormActions>
        <FormSubmit pendingLabel="Sending…" disabled={!patient}>
          Send message
        </FormSubmit>
      </FormActions>
    </ActionForm>
  );
}
