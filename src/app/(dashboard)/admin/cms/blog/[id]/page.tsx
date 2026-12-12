import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { LinkButton } from "@/components/ui/button";
import { BlogEditor, type BlogDraft } from "@/components/dashboard/business/blog-editor";
import { ConfirmAction } from "@/components/dashboard/business/confirm-action";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { deleteBlogAction, saveBlogAction } from "@/server/admin/cms-actions";

export const metadata: Metadata = { title: "Edit post" };

const EMPTY: BlogDraft = { title: "", slug: "", excerpt: "", content: "", coverUrl: null, tags: [], author: "Narayani Dental Team", published: false };

/** `/admin/cms/blog/new` creates; `/admin/cms/blog/<id>` edits. */
export default async function BlogEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireStaff("cms");
  const { id } = await params;
  const { saved } = await searchParams;
  const isNew = id === "new";
  const post = isNew ? null : await db.blogPost.findUnique({ where: { id } });
  if (!isNew && !post) notFound();

  return (
    <>
      <PageHeader
        back={{ href: "/admin/cms/blog", label: "Blog" }}
        title={isNew ? "New post" : "Edit post"}
        description={post ? `Last saved ${formatDateTime(post.updatedAt)}${post.published ? ", live on the website" : ", draft"}.` : "Saved as a draft until you tick Published."}
        actions={
          post && (
            <>
              {post.published && (
                <LinkButton href={`/blog/${post.slug}`} target="_blank" variant="secondary" size="sm">
                  <ExternalLink className="size-4" aria-hidden />
                  View on site
                </LinkButton>
              )}
              <ConfirmAction
                action={deleteBlogAction.bind(null, post.id)}
                label="Delete"
                icon={<Trash2 className="size-4" aria-hidden />}
                variant="ghost"
                title="Delete this post?"
                body="It's removed permanently. Unpublish it instead if you might want it back."
                confirmLabel="Delete post"
              />
            </>
          )
        }
      />
      {saved && (
        <p role="status" className="mb-5 rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success">
          Post created.
        </p>
      )}
      <BlogEditor
        key={post?.id ?? "new"}
        action={saveBlogAction}
        post={
          post
            ? { id: post.id, title: post.title, slug: post.slug, excerpt: post.excerpt, content: post.content, coverUrl: post.coverUrl, tags: post.tags, author: post.author, published: post.published }
            : EMPTY
        }
      />
    </>
  );
}
