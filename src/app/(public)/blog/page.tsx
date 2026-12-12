import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { EmptyState } from "@/components/ui/misc";
import { PHOTO, unsplash } from "@/components/site/images";
import { Pager, pageParam } from "@/components/site/pager";
import { PageIntro } from "@/components/site/section";
import { SiteImage } from "@/components/site/site-image";
import { formatDate } from "@/lib/time";
import { readingMinutes } from "@/server/site/blog";
import { getBlogPosts } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Dental guides",
  description: "Plain-language guides from the dentists at Narayani Dental Clinic: root canals, implants, children's teeth, aftercare and more.",
  alternates: { canonical: "/blog" },
};

const COVERS = [PHOTO.oralCare, PHOTO.closeUp, PHOTO.chairside, PHOTO.smileB];

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageParam((await searchParams).page);
  const { items, pages } = await getBlogPosts(page);
  const [lead, ...rest] = items;

  return (
    <>
      <PageIntro title="Dental guides" lead="Straight answers to the questions patients ask us in the chair, written by our dentists." />
      <div className="container-page py-12 sm:py-16">
        {!lead ? (
          <EmptyState icon={<BookOpen className="size-8" aria-hidden />} title="Our first guides are being written">
            Meanwhile, the <Link href="/faq" className="font-semibold text-peacock underline underline-offset-4">FAQ</Link> covers the most common questions.
          </EmptyState>
        ) : (
          <>
            <article className="grid items-center gap-8 border-b border-line pb-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
              <div className="relative aspect-[16/10] overflow-hidden rounded-[1.25rem] bg-mist">
                <SiteImage src={lead.coverUrl || unsplash(COVERS[0], 1200)} alt="" fill priority sizes="(min-width: 1024px) 40rem, 100vw" className="object-cover" />
              </div>
              <div>
                <p className="text-sm text-muted">
                  <time dateTime={(lead.publishedAt ?? lead.createdAt).toISOString()}>{formatDate(lead.publishedAt ?? lead.createdAt)}</time>, {readingMinutes(lead.content)} min read
                </p>
                <h2 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">
                  <Link href={`/blog/${lead.slug}`} className="hover:text-peacock">
                    {lead.title}
                  </Link>
                </h2>
                <p className="mt-4 text-lg leading-relaxed text-ink-soft">{lead.excerpt}</p>
                <Link href={`/blog/${lead.slug}`} className="mt-6 inline-block font-semibold text-peacock underline underline-offset-4">
                  Read the guide<span className="sr-only">: {lead.title}</span>
                </Link>
              </div>
            </article>
            {rest.length > 0 && (
              <ul className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((p, i) => (
                  <li key={p.id}>
                    <article>
                      <div className="relative aspect-[16/10] overflow-hidden rounded-[var(--radius-card)] bg-mist">
                        <SiteImage src={p.coverUrl || unsplash(COVERS[(i + 1) % COVERS.length], 800)} alt="" fill sizes="(min-width: 1024px) 24rem, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                      </div>
                      <p className="mt-4 text-sm text-muted">
                        <time dateTime={(p.publishedAt ?? p.createdAt).toISOString()}>{formatDate(p.publishedAt ?? p.createdAt)}</time>, {readingMinutes(p.content)} min read
                      </p>
                      <h3 className="mt-2 text-xl font-semibold leading-snug">
                        <Link href={`/blog/${p.slug}`} className="hover:text-peacock">
                          {p.title}
                        </Link>
                      </h3>
                      <p className="mt-2 line-clamp-3 leading-relaxed text-ink-soft">{p.excerpt}</p>
                    </article>
                  </li>
                ))}
              </ul>
            )}
            <Pager page={page} pages={pages} href={(p) => (p > 1 ? `/blog?page=${p}` : "/blog")} />
          </>
        )}
      </div>
    </>
  );
}
