"use client";

import { useEffect, useRef } from "react";
import { Checkbox, Field, FormMessage, Input, Select } from "@/components/ui/form";
import { uploadDocumentAction } from "@/server/clinical/actions";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABEL } from "@/server/clinical/format";
import { PendingButton, useFormAction } from "./form-kit";

export function DocumentUpload({ patientId, visits }: { patientId: string; visits: { id: string; label: string }[] }) {
  const { state, onSubmit, pending, fields } = useFormAction(uploadDocumentAction);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-4 px-5 py-5 md:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <input type="hidden" name="patientId" value={patientId} />
      <Field label="File" htmlFor="doc-file" required error={fields.file} hint="Images or PDF, up to 10 MB.">
        <Input
          id="doc-file"
          name="file"
          type="file"
          required
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="h-auto py-2 file:mr-3 file:rounded-full file:border-0 file:bg-mist file:px-3 file:py-1 file:text-sm file:font-medium file:text-peacock"
          aria-invalid={!!fields.file}
        />
      </Field>
      <Field label="Title" htmlFor="doc-title" required error={fields.title}>
        <Input id="doc-title" name="title" placeholder="e.g. IOPA 36, pre-op" aria-invalid={!!fields.title} />
      </Field>
      <Field label="Type" htmlFor="doc-type" required>
        <Select id="doc-type" name="type" defaultValue="XRAY">
          {DOCUMENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {DOCUMENT_TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
      </Field>
      {visits.length > 0 && (
        <Field label="Visit" htmlFor="doc-visit">
          <Select id="doc-visit" name="visitId" defaultValue="">
            <option value="">Not linked</option>
            {visits.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className="flex items-end md:col-span-2 xl:col-span-1">
        <Checkbox name="sharedWithPatient" defaultChecked label="Show in the patient's portal" />
      </div>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2 xl:col-span-3">
        <PendingButton pending={pending} size="sm" pendingLabel="Uploading">
          Upload document
        </PendingButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
