import type { Metadata } from "next";
import Link from "next/link";
import { Newspaper, Plus } from "lucide-react";
import { DataTable, PageHeader } from "@/components/dashboard/page-header";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { ToggleSwitch } from "@/components/dashboard/business/toggle-switch";
import { Pagination } from "@/components/dashboard/business/filters";
import { PAGE_SIZE, pageOf, type Params } from "@/components/dashboard/business/url";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { setBlogPublishedAction } from "@/server/admin/cms-actions";

export const metadata: Metadata = { title: "Blog" };

export default async function BlogListPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("cms");
  const params = await searchParams;
  const page = pageOf(params);
  const [posts, total] = await Promise.all([
    db.blogPost.findMany({ orderBy: [{ published: "asc" }, { updatedAt: "desc" }], take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE }),
    db.blogPost.count(),
  ]);

  return (
    <>
      <PageHeader
        title="Blog"
        description="Articles that answer patients' questions. Drafts stay private until you publish them."
        actions={
          <LinkButton href="/admin/cms/blog/new" size="sm">
            <Plus className="size-4" aria-hidden />
            New post
          </LinkButton>
        }
      />
      {posts.length === 0 ? (
        <EmptyState
          icon={<Newspaper className="size-8" aria-hidden />}
          title="No posts yet"
          action={
            <LinkButton href="/admin/cms/blog/new" size="sm">
              Write the first post
            </LinkButton>
          }
        >
          Start with the questions patients ask most, like what to expect during a root canal.
        </EmptyState>
      ) : (
        <>
          <DataTable>
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Tags</th>
                <th scope="col">Published</th>
                <th scope="col">Updated</th>
                <th scope="col">Live</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.id}>
                  <td className="max-w-md">
                    <Link href={`/admin/cms/blog/${p.id}`} className="font-medium text-ink hover:text-peacock">
                      {p.title}
                    </Link>
                    <p className="truncate text-xs text-muted">/blog/{p.slug}</p>
                  </td>
                  <td className="text-ink-soft">{p.tags.join(", ") || <span className="text-muted">None</span>}</td>
                  <td className="tabular whitespace-nowrap text-ink-soft">{p.publishedAt ? formatDate(p.publishedAt) : <span className="text-muted">Draft</span>}</td>
                  <td className="tabular whitespace-nowrap text-muted">{formatDate(p.updatedAt)}</td>
                  <td>
                    <ToggleSwitch size="sm" hideLabel label={`Publish ${p.title}`} checked={p.published} action={setBlogPublishedAction.bind(null, p.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
          <Pagination page={page} pageSize={PAGE_SIZE} total={total} base="/admin/cms/blog" params={params} />
        </>
      )}
    </>
  );
}
