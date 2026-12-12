import type { Service } from "@prisma/client";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form";
import { ActionForm, FormActions, FormField, FormSubmit } from "./action-form";
import { IconPicker, MediaField, TitleSlugFields } from "./inputs";
import { saveServiceAction } from "@/server/admin/services-actions";

export function ServiceForm({ service, categories }: { service?: Service | null; categories: { id: string; name: string }[] }) {
  const s = service;
  return (
    <ActionForm action={saveServiceAction} className="space-y-5" resetOnSuccess={!s}>
      {s && <input type="hidden" name="id" value={s.id} />}
      <TitleSlugFields defaultTitle={s?.name} defaultSlug={s?.slug} slugPrefix="/services/" />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="categoryId" label="Category">
          <Select name="categoryId" defaultValue={s?.categoryId ?? ""}>
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField name="newCategory" label="Or create a category" hint="Typing here creates it and uses it.">
          <Input name="newCategory" maxLength={60} placeholder="e.g. Cosmetic dentistry" />
        </FormField>
      </div>
      <FormField name="tagline" label="Tagline" hint="One line under the name on the website.">
        <Input name="tagline" defaultValue={s?.tagline} maxLength={160} />
      </FormField>
      <FormField name="description" label="Description">
        <Textarea name="description" defaultValue={s?.description} rows={4} maxLength={5000} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="benefits" label="Benefits" hint="One per line.">
          <Textarea name="benefits" defaultValue={s?.benefits.join("\n")} rows={4} />
        </FormField>
        <FormField name="procedureSteps" label="Procedure steps" hint="One per line, in order.">
          <Textarea name="procedureSteps" defaultValue={s?.procedureSteps.join("\n")} rows={4} />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <FormField name="durationMins" label="Duration (min)" required>
          <Input name="durationMins" type="number" min={5} max={480} step={5} defaultValue={s?.durationMins ?? 30} required />
        </FormField>
        <FormField name="price" label="Price (₹)" hint="Default on invoices." required>
          <Input name="price" type="number" min={0} step={1} defaultValue={s?.price ?? 0} required />
        </FormField>
        <FormField name="priceFrom" label="From price (₹)" hint="Staff guide for estimates. Not shown on the website.">
          <Input name="priceFrom" type="number" min={0} step={1} defaultValue={s?.priceFrom ?? 0} />
        </FormField>
        <FormField name="gstPercent" label="GST %">
          <Select name="gstPercent" defaultValue={String(s?.gstPercent ?? 0)}>
            {[0, 5, 12, 18, 28].map((g) => (
              <option key={g} value={g}>
                {g}%
              </option>
            ))}
          </Select>
        </FormField>
      </div>
      <MediaField urlName="imageUrl" fileName="imageFile" label="Image" defaultUrl={s?.imageUrl} hint="JPG, PNG or WebP up to 10 MB. Landscape works best." />
      <IconPicker defaultValue={s?.icon ?? "Sparkles"} />
      <fieldset className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-2">
        <legend className="px-1 text-sm font-medium text-ink">Visibility</legend>
        <Checkbox name="active" defaultChecked={s?.active ?? true} label="Active (can be billed)" />
        <Checkbox name="showOnWebsite" defaultChecked={s?.showOnWebsite ?? true} label="Show on website" />
        <Checkbox name="bookable" defaultChecked={s?.bookable ?? true} label="Patients can book online" />
        <Checkbox name="featured" defaultChecked={s?.featured ?? false} label="Feature on the home page" />
      </fieldset>
      <FormActions>
        <FormSubmit pendingLabel="Saving…">{s ? "Save changes" : "Add service"}</FormSubmit>
      </FormActions>
    </ActionForm>
  );
}
