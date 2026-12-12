"use client";

import { useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Loader2 } from "lucide-react";
import { ICON_NAMES, Icon } from "@/components/ui/icon";
import { Input, Label } from "@/components/ui/form";
import { cn, slugify } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { useActionFormState } from "./action-form";

/** Rupee amount input with a ₹ prefix. Value is rupees; servers convert to paise. */
export function MoneyInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[0.95rem] text-muted" aria-hidden>
        ₹
      </span>
      <Input type="text" inputMode="decimal" autoComplete="off" className={cn("tabular pl-8", className)} {...props} />
    </div>
  );
}

/** Radio grid of CMS icons with live previews. Submits `name` = icon name. */
export function IconPicker({ name = "icon", defaultValue = "Sparkles", label = "Icon" }: { name?: string; defaultValue?: string; label?: string }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <fieldset>
      <legend className="mb-1.5 block text-sm font-medium text-ink">{label}</legend>
      <div role="radiogroup" className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
        {ICON_NAMES.map((n) => (
          <label
            key={n}
            title={n}
            className={cn(
              "grid aspect-square cursor-pointer place-items-center rounded-xl border transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-peacock",
              value === n ? "border-peacock bg-peacock/8 text-peacock" : "border-line bg-white text-ink-soft hover:border-peacock/40",
            )}
          >
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => setValue(n)} className="sr-only" aria-label={n} />
            <Icon name={n} className="size-5" />
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-sm text-muted">Selected: {value}</p>
    </fieldset>
  );
}

/** Image (or MP4) by URL or upload, with a preview. The server prefers the uploaded file when both are given. */
export function MediaField({
  urlName,
  fileName,
  label,
  defaultUrl,
  accept = "image/jpeg,image/png,image/webp,image/gif",
  hint,
  video = false,
}: {
  urlName: string;
  fileName: string;
  label: string;
  defaultUrl?: string | null;
  accept?: string;
  hint?: ReactNode;
  video?: boolean;
}) {
  const [url, setUrl] = useState(defaultUrl ?? "");
  const [preview, setPreview] = useState<string | null>(defaultUrl || null);
  const id = `m-${urlName}`;
  return (
    <fieldset className="rounded-xl border border-line p-3">
      <legend className="px-1 text-sm font-medium text-ink">{label}</legend>
      <div className="flex gap-3">
        <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-mist-2 text-xs text-muted">
          {preview ? (
            video ? (
              <video src={preview} className="size-full object-cover" muted aria-hidden />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- arbitrary admin-provided URL or local blob preview
              <img src={preview} alt="" className="size-full object-cover" />
            )
          ) : (
            "No file"
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <label htmlFor={id} className="sr-only">
            {label} URL
          </label>
          <Input
            id={id}
            name={urlName}
            value={url}
            placeholder="https://… or upload below"
            onChange={(e) => {
              setUrl(e.target.value);
              setPreview(e.target.value || null);
            }}
            className="h-10 text-sm"
          />
          <input
            type="file"
            name={fileName}
            accept={accept}
            aria-label={`Upload ${label.toLowerCase()}`}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setPreview(URL.createObjectURL(f));
            }}
            className="block w-full text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-mist file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-peacock hover:file:bg-mist-2"
          />
        </div>
      </div>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </fieldset>
  );
}

/**
 * Title + URL slug pair. The slug follows the title until staff edit it by hand.
 * Field errors for both names come from the surrounding ActionForm.
 */
export function TitleSlugFields({
  titleName = "name",
  titleLabel = "Name",
  defaultTitle = "",
  defaultSlug = "",
  slugPrefix,
}: {
  titleName?: string;
  titleLabel?: string;
  defaultTitle?: string;
  defaultSlug?: string;
  slugPrefix: string;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [slug, setSlug] = useState(defaultSlug);
  const [touched, setTouched] = useState(Boolean(defaultSlug));
  const { state } = useActionFormState();
  const tErr = state?.fields?.[titleName];
  const sErr = state?.fields?.slug;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Label htmlFor={`f-${titleName}`}>
          {titleLabel}
          <span className="ml-0.5 text-danger" aria-hidden>
            *
          </span>
        </Label>
        <Input
          id={`f-${titleName}`}
          name={titleName}
          value={title}
          required
          maxLength={160}
          aria-invalid={tErr ? true : undefined}
          onChange={(e) => {
            setTitle(e.target.value);
            if (!touched) setSlug(slugify(e.target.value));
          }}
        />
        {tErr && <p className="mt-1.5 text-sm text-danger">{tErr}</p>}
      </div>
      <div>
        <Label htmlFor="f-slug">Web address</Label>
        <Input
          id="f-slug"
          name="slug"
          value={slug}
          maxLength={120}
          aria-invalid={sErr ? true : undefined}
          aria-describedby="f-slug-hint"
          onChange={(e) => {
            setTouched(true);
            setSlug(slugify(e.target.value) + (e.target.value.endsWith("-") ? "-" : ""));
          }}
        />
        <p id="f-slug-hint" className={cn("mt-1.5 truncate text-sm", sErr ? "text-danger" : "text-muted")}>
          {sErr ?? `${slugPrefix}${slug || "…"}`}
        </p>
      </div>
    </div>
  );
}

/** Up/down reorder buttons bound to server actions. */
export function OrderButtons({ up, down, label }: { up?: () => Promise<ActionState | void>; down?: () => Promise<ActionState | void>; label: string }) {
  const [pending, start] = useTransition();
  const btn = "rounded-md p-1 text-muted hover:bg-mist hover:text-ink disabled:opacity-30";
  return (
    <span className="inline-flex items-center" aria-busy={pending}>
      <button type="button" className={btn} disabled={!up || pending} onClick={() => up && start(async () => void (await up()))} aria-label={`Move ${label} up`}>
        <ArrowUp className="size-4" aria-hidden />
      </button>
      <button type="button" className={btn} disabled={!down || pending} onClick={() => down && start(async () => void (await down()))} aria-label={`Move ${label} down`}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ArrowDown className="size-4" aria-hidden />}
      </button>
    </span>
  );
}
