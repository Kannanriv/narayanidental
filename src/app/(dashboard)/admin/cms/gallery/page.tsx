import type { Metadata } from "next";
import type { GalleryImage } from "@prisma/client";
import { Images, Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Checkbox, Input, Select } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { FilterBar, FilterTabs } from "@/components/dashboard/business/filters";
import { Dialog } from "@/components/dashboard/business/dialog";
import { ConfirmAction } from "@/components/dashboard/business/confirm-action";
import { ToggleSwitch } from "@/components/dashboard/business/toggle-switch";
import { MediaField, OrderButtons } from "@/components/dashboard/business/inputs";
import { ActionForm, FieldError, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { sp, type Params } from "@/components/dashboard/business/url";
import { db } from "@/lib/db";
import { requireStaff } from "@/server/auth/session";
import { deleteGalleryAction, moveGalleryAction, saveGalleryAction, setGalleryPublishedAction } from "@/server/admin/cms-actions";

export const metadata: Metadata = { title: "Gallery" };

const CATEGORIES = ["Clinic", "Before & After", "Team", "Equipment"];

function GalleryForm({ image, defaultCategory }: { image?: GalleryImage; defaultCategory?: string }) {
  return (
    <ActionForm action={saveGalleryAction} className="space-y-4" resetOnSuccess={!image}>
      {image && <input type="hidden" name="id" value={image.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="title" label="Caption" required>
          <Input name="title" defaultValue={image?.title} maxLength={120} required />
        </FormField>
        <FormField name="category" label="Category" hint="Before & After needs both photos.">
          <Select name="category" defaultValue={image?.category ?? defaultCategory ?? "Clinic"}>
            {[...new Set([...CATEGORIES, image?.category].filter(Boolean) as string[])].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </FormField>
      </div>
      <div>
        <MediaField urlName="imageUrl" fileName="imageFile" label="Photo (or before photo)" defaultUrl={image?.imageUrl} />
        <FieldError name="imageUrl" />
      </div>
      <div>
        <MediaField urlName="afterUrl" fileName="afterFile" label="After photo (before & after only)" defaultUrl={image?.afterUrl} />
        <FieldError name="afterUrl" />
      </div>
      <p className="text-xs text-muted">Only share patient photos with written consent, and crop out identifying features.</p>
      <Checkbox name="published" defaultChecked={image?.published ?? true} label="Published on the website" />
      <FormActions>
        <FormSubmit pendingLabel="Saving…">{image ? "Save image" : "Add image"}</FormSubmit>
      </FormActions>
    </ActionForm>
  );
}

export default async function GalleryPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("cms");
  const params = await searchParams;
  const all = await db.galleryImage.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
  const cats = [...new Set([...CATEGORIES, ...all.map((g) => g.category)])];
  const cat = cats.find((c) => c === sp(params, "category"));
  const images = cat ? all.filter((g) => g.category === cat) : all;

  return (
    <>
      <PageHeader
        title="Gallery"
        description="Photos of the clinic, team and treatment results for the website gallery."
        actions={
          <Dialog triggerLabel="Add image" triggerVariant="primary" triggerIcon={<Plus className="size-4" aria-hidden />} title="Add an image" side size="md">
            <GalleryForm defaultCategory={cat} />
          </Dialog>
        }
      />
      <FilterBar>
        <FilterTabs
          base="/admin/cms/gallery"
          params={{}}
          param="category"
          label="Filter by category"
          active={cat ?? ""}
          tabs={[{ key: "", label: "All", count: all.length }, ...cats.map((c) => ({ key: c, label: c, count: all.filter((g) => g.category === c).length }))]}
        />
      </FilterBar>
      {images.length === 0 ? (
        <EmptyState icon={<Images className="size-8" aria-hidden />} title="No images here yet">
          Add photos by link or upload. JPG, PNG or WebP up to 10 MB.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {images.map((g) => {
            const i = all.findIndex((x) => x.id === g.id);
            return (
              <li key={g.id} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
                <div className={g.afterUrl ? "grid aspect-[4/3] grid-cols-2 gap-px bg-line" : "aspect-[4/3] bg-mist-2"}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin-provided URL or uploaded file */}
                  <img src={g.imageUrl} alt={g.afterUrl ? `${g.title}, before` : g.title} className={`size-full object-cover ${g.published ? "" : "opacity-40"}`} loading="lazy" />
                  {g.afterUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- admin-provided URL or uploaded file
                    <img src={g.afterUrl} alt={`${g.title}, after`} className={`size-full object-cover ${g.published ? "" : "opacity-40"}`} loading="lazy" />
                  )}
                </div>
                <div className="space-y-2 p-3">
                  <p className="truncate text-sm font-medium text-ink" title={g.title}>
                    {g.title}
                  </p>
                  <p className="text-xs text-muted">{g.category}</p>
                  <div className="flex items-center justify-between gap-1">
                    <ToggleSwitch size="sm" label="Live" checked={g.published} action={setGalleryPublishedAction.bind(null, g.id)} />
                    <div className="flex items-center">
                      <OrderButtons label={g.title} up={i > 0 ? moveGalleryAction.bind(null, g.id, "up") : undefined} down={i < all.length - 1 ? moveGalleryAction.bind(null, g.id, "down") : undefined} />
                      <Dialog triggerVariant="ghost" triggerIcon={<Pencil className="size-4" aria-hidden />} triggerAriaLabel={`Edit ${g.title}`} title="Edit image" side size="md">
                        <GalleryForm image={g} />
                      </Dialog>
                      <ConfirmAction
                        action={deleteGalleryAction.bind(null, g.id)}
                        variant="ghost"
                        icon={<Trash2 className="size-4" aria-hidden />}
                        ariaLabel={`Delete ${g.title}`}
                        title="Delete this image?"
                        body="It's removed from the website gallery."
                        confirmLabel="Delete image"
                      />
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
