"use client";

import { useMemo, useState } from "react";
import { Checkbox, Input, Label, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { parseBlogContent, readingMinutes } from "@/server/site/blog";
import { ActionForm, FormActions, FormField, FormSubmit, useActionFormState } from "./action-form";
import { MediaField, TitleSlugFields } from "./inputs";

export type BlogDraft = {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverUrl: string | null;
  tags: string[];
  author: string;
  published: boolean;
};

export function BlogEditor({ action, post }: { action: (prev: ActionState, form: FormData) => Promise<ActionState>; post: BlogDraft }) {
  const [content, setContent] = useState(post.content);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const blocks = useMemo(() => parseBlogContent(content), [content]);

  return (
    <ActionForm action={action} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]" aria-label="Blog post">
      {post.id && <input type="hidden" name="id" value={post.id} />}
      <div className="space-y-5 rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
        <TitleSlugFields titleName="title" titleLabel="Title" defaultTitle={post.title} defaultSlug={post.slug} slugPrefix="/blog/" />
        <FormField name="excerpt" label="Summary" hint="One or two sentences for the blog list and search results." required>
          <Textarea name="excerpt" defaultValue={post.excerpt} rows={2} maxLength={400} required />
        </FormField>

        <div>
          <div className="mb-1.5 flex items-end justify-between gap-3">
            <Label htmlFor="f-content" className="mb-0">
              Article
            </Label>
            <div role="tablist" aria-label="Editor view" className="inline-flex rounded-full bg-mist-2 p-0.5 text-sm xl:hidden">
              {(["write", "preview"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={cn("rounded-full px-3 py-1 capitalize", tab === t ? "bg-white font-medium text-ink shadow-sm" : "text-muted")}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <div className={cn(tab === "preview" && "hidden xl:block")}>
              <Textarea
                id="f-content"
                name="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={22}
                className="font-sans text-[0.95rem] leading-relaxed"
                aria-describedby="content-help"
              />
              <ContentError />
              <details id="content-help" className="mt-2 rounded-xl bg-mist-2 px-4 py-2.5 text-sm text-ink-soft">
                <summary className="cursor-pointer font-medium text-ink">Formatting help</summary>
                <ul className="mt-2 space-y-1">
                  <li>
                    Start a line with <code className="rounded bg-white px-1">## </code> for a heading, <code className="rounded bg-white px-1">### </code> for a smaller one.
                  </li>
                  <li>
                    Start lines with <code className="rounded bg-white px-1">- </code> for a bullet list.
                  </li>
                  <li>Leave a blank line between paragraphs.</li>
                </ul>
              </details>
            </div>
            <div className={cn("min-h-64 rounded-xl border border-line bg-enamel px-5 py-3", tab === "write" && "hidden xl:block")} aria-label="Preview" role="region">
              <p className="text-xs text-muted">Preview, about {readingMinutes(content)} min read</p>
              {blocks.length === 0 ? (
                <p className="mt-6 text-sm text-muted">Start writing to see the preview.</p>
              ) : (
                <div className="prose-clinic text-ink-soft">
                  {blocks.map((b, i) =>
                    b.type === "h2" ? (
                      <h2 key={i}>{b.text}</h2>
                    ) : b.type === "h3" ? (
                      <h3 key={i}>{b.text}</h3>
                    ) : b.type === "ul" ? (
                      <ul key={i}>
                        {b.items.map((it, j) => (
                          <li key={j}>{it}</li>
                        ))}
                      </ul>
                    ) : (
                      <p key={i}>{b.text}</p>
                    ),
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
        <div className="space-y-4 rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
          <Checkbox name="published" defaultChecked={post.published} label="Published on the website" />
          <FormActions className="justify-stretch pt-0">
            <FormSubmit className="w-full" pendingLabel="Saving…">
              {post.id ? "Save post" : "Create post"}
            </FormSubmit>
          </FormActions>
        </div>
        <div className="space-y-4 rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
          <MediaField urlName="coverUrl" fileName="coverFile" label="Cover image" defaultUrl={post.coverUrl} hint="Landscape, at least 1200 px wide." />
          <FormField name="tags" label="Tags" hint="Comma separated, e.g. Root canal, Aftercare">
            <Input name="tags" defaultValue={post.tags.join(", ")} maxLength={200} />
          </FormField>
          <FormField name="author" label="Author">
            <Input name="author" defaultValue={post.author} maxLength={80} />
          </FormField>
        </div>
      </aside>
    </ActionForm>
  );
}

function ContentError() {
  const { state } = useActionFormState();
  const e = state?.fields?.content;
  return e ? <p className="mt-1.5 text-sm text-danger">{e}</p> : null;
}
