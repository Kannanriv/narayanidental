import type { Metadata } from "next";
import type { Video, VideoCategory } from "@prisma/client";
import { Clapperboard, Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { FilterBar, FilterTabs } from "@/components/dashboard/business/filters";
import { Dialog } from "@/components/dashboard/business/dialog";
import { ConfirmAction } from "@/components/dashboard/business/confirm-action";
import { ToggleSwitch } from "@/components/dashboard/business/toggle-switch";
import { MediaField, OrderButtons } from "@/components/dashboard/business/inputs";
import { YouTubeField } from "@/components/dashboard/business/youtube-field";
import { ActionForm, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { sp, type Params } from "@/components/dashboard/business/url";
import { db } from "@/lib/db";
import { requireStaff } from "@/server/auth/session";
import { deleteVideoAction, moveVideoAction, saveVideoAction, setVideoFlagAction } from "@/server/admin/cms-actions";

export const metadata: Metadata = { title: "Videos" };

const CATS: { key: VideoCategory; label: string }[] = [
  { key: "TESTIMONIAL", label: "Patient stories" },
  { key: "EDUCATION", label: "Patient education" },
  { key: "PROCEDURE", label: "Procedures" },
  { key: "CLINIC_TOUR", label: "Clinic tour" },
];

function VideoForm({ video, services, defaultCategory }: { video?: Video; services: { id: string; name: string }[]; defaultCategory?: VideoCategory }) {
  const v = video;
  return (
    <ActionForm action={saveVideoAction} className="space-y-4" resetOnSuccess={!v}>
      {v && <input type="hidden" name="id" value={v.id} />}
      {v?.fileUrl && <input type="hidden" name="existingFileUrl" value={v.fileUrl} />}
      <FormField name="title" label="Title" required>
        <Input name="title" defaultValue={v?.title} maxLength={160} required />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="category" label="Category" required>
          <Select name="category" defaultValue={v?.category ?? defaultCategory ?? "EDUCATION"}>
            {CATS.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField name="serviceId" label="Related treatment" hint="Shows on that treatment's page.">
          <Select name="serviceId" defaultValue={v?.serviceId ?? ""}>
            <option value="">None</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </FormField>
      </div>
      <YouTubeField defaultValue={v?.youtubeId} />
      <FormField name="videoFile" label="Or upload an MP4" hint={v?.fileUrl ? "An MP4 is already uploaded. Choose a new file to replace it." : "Up to 10 MB. Used only when no YouTube link is given."}>
        <input
          type="file"
          name="videoFile"
          accept="video/mp4"
          className="block w-full text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-mist file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-peacock"
        />
      </FormField>
      <MediaField urlName="thumbnailUrl" fileName="thumbnailFile" label="Custom thumbnail" defaultUrl={v?.youtubeId ? null : v?.thumbnailUrl} hint="Optional. YouTube videos use their own thumbnail." />
      <FormField name="description" label="Description">
        <Textarea name="description" defaultValue={v?.description ?? ""} rows={3} maxLength={1000} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="durationLabel" label="Length" hint="e.g. 3:42">
          <Input name="durationLabel" defaultValue={v?.durationLabel ?? ""} maxLength={10} />
        </FormField>
        <div className="flex flex-col justify-end gap-2 pb-1">
          <Checkbox name="published" defaultChecked={v?.published ?? true} label="Published" />
          <Checkbox name="featured" defaultChecked={v?.featured ?? false} label="Featured" />
        </div>
      </div>
      <FormActions>
        <FormSubmit pendingLabel="Saving…">{v ? "Save video" : "Add video"}</FormSubmit>
      </FormActions>
    </ActionForm>
  );
}

export default async function VideosPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("cms");
  const params = await searchParams;
  const cat = CATS.find((c) => c.key === sp(params, "category"))?.key;
  const [all, services] = await Promise.all([
    db.video.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }], include: { service: { select: { name: true } } } }),
    db.service.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const videos = cat ? all.filter((v) => v.category === cat) : all;

  return (
    <>
      <PageHeader
        title="Videos"
        description="YouTube links or uploaded clips for the website's video library and treatment pages."
        actions={
          <Dialog triggerLabel="Add video" triggerVariant="primary" triggerIcon={<Plus className="size-4" aria-hidden />} title="Add a video" side size="md">
            <VideoForm services={services} defaultCategory={cat} />
          </Dialog>
        }
      />
      <FilterBar>
        <FilterTabs
          base="/admin/cms/videos"
          params={{}}
          param="category"
          label="Filter by category"
          active={cat ?? ""}
          tabs={[{ key: "", label: "All", count: all.length }, ...CATS.map((c) => ({ key: c.key, label: c.label, count: all.filter((v) => v.category === c.key).length }))]}
        />
      </FilterBar>

      {videos.length === 0 ? (
        <EmptyState icon={<Clapperboard className="size-8" aria-hidden />} title={cat === "TESTIMONIAL" ? "No patient stories yet" : "No videos here yet"}>
          {cat === "TESTIMONIAL"
            ? "Record a short video with a happy patient (with their consent) and upload it, or add a YouTube link. The section stays hidden on the website until there is one."
            : "Add a YouTube link or upload an MP4 to build the library."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {videos.map((v) => {
            const i = all.findIndex((x) => x.id === v.id);
            return (
              <li key={v.id} className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
                <div className="relative aspect-video bg-mist-2">
                  {v.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnail or uploaded file URL
                    <img src={v.thumbnailUrl} alt="" className="size-full object-cover" loading="lazy" />
                  ) : v.fileUrl ? (
                    <video src={v.fileUrl} className="size-full object-cover" preload="metadata" muted aria-hidden />
                  ) : null}
                  {v.durationLabel && <span className="tabular absolute right-2 bottom-2 rounded bg-ink/80 px-1.5 py-0.5 text-xs text-white">{v.durationLabel}</span>}
                  {!v.published && <span className="absolute inset-0 grid place-items-center bg-white/70 text-sm font-medium text-ink">Not published</span>}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-ink">{v.title}</p>
                    <OrderButtons
                      label={v.title}
                      up={i > 0 ? moveVideoAction.bind(null, v.id, "up") : undefined}
                      down={i < all.length - 1 ? moveVideoAction.bind(null, v.id, "down") : undefined}
                    />
                  </div>
                  <p className="flex flex-wrap gap-1.5 text-xs">
                    <Badge tone={v.category === "TESTIMONIAL" ? "marigold" : "neutral"}>{CATS.find((c) => c.key === v.category)?.label}</Badge>
                    <Badge tone="neutral">{v.youtubeId ? "YouTube" : "Uploaded"}</Badge>
                    {v.service && <Badge tone="peacock">{v.service.name}</Badge>}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-3">
                    <div className="flex gap-4">
                      <ToggleSwitch size="sm" label="Live" checked={v.published} action={setVideoFlagAction.bind(null, v.id, "published")} />
                      <ToggleSwitch size="sm" label="Featured" checked={v.featured} action={setVideoFlagAction.bind(null, v.id, "featured")} />
                    </div>
                    <div className="flex">
                      <Dialog triggerVariant="ghost" triggerIcon={<Pencil className="size-4" aria-hidden />} triggerAriaLabel={`Edit ${v.title}`} title="Edit video" side size="md">
                        <VideoForm video={v} services={services} />
                      </Dialog>
                      <ConfirmAction
                        action={deleteVideoAction.bind(null, v.id)}
                        variant="ghost"
                        icon={<Trash2 className="size-4" aria-hidden />}
                        ariaLabel={`Delete ${v.title}`}
                        title="Delete this video?"
                        body="It's removed from the website. Unpublish it instead if you might want it back."
                        confirmLabel="Delete video"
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
