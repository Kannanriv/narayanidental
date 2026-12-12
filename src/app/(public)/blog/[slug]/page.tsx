import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { CtaBand, JsonLd } from "@/components/site/blocks";
import { PHOTO, unsplash } from "@/components/site/images";
import { SiteImage } from "@/components/site/site-image";
import { formatDate } from "@/lib/time";
import { siteUrl } from "@/server/settings";
import { parseBlogContent, readingMinutes } from "@/server/site/blog";
import { getBlogPost, getRelatedPosts, getSiteSettings } from "@/server/site/queries";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getBlogPost((await params).slug);
  if (!post) return { title: "Guide not found" };
  return {
    title: post.title,
    description: post.excerpt.slice(0, 160),
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: "article", title: post.title, description: post.excerpt, images: post.coverUrl ? [post.coverUrl] : undefined },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const post = await getBlogPost((await params).slug);
  if (!post) notFound();
  const [related, settings] = await Promise.all([getRelatedPosts(post.id, post.tags), getSiteSettings()]);
  const blocks = parseBlogContent(post.content);
  const published = post.publishedAt ?? post.createdAt;
  const url = `${siteUrl()}/blog/${post.slug}`;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: post.title,
          description: post.excerpt,
          datePublished: published.toISOString(),
          dateModified: post.updatedAt.toISOString(),
          author: { "@type": "Organization", name: post.author },
          publisher: { "@type": "Organization", name: settings.name },
          mainEntityOfPage: url,
          ...(post.coverUrl ? { image: post.coverUrl } : {}),
          keywords: post.tags.join(", "),
        }}
      />
      <article>
        <header className="container-page pb-8 pt-10 sm:pt-14">
          <div className="mx-auto max-w-3xl">
          <Link href="/blog" className="inline-flex items-center gap-1 text-sm font-semibold text-peacock hover:underline">
            <ChevronLeft className="size-4" aria-hidden />
            All guides
          </Link>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.08] sm:text-5xl">{post.title}</h1>
          <p className="mt-5 text-xl leading-relaxed text-ink-soft">{post.excerpt}</p>
          <p className="mt-6 text-sm text-muted">
            {post.author}, <time dateTime={published.toISOString()}>{formatDate(published)}</time>. {readingMinutes(post.content)} min read
          </p>
          </div>
        </header>
        <div className="container-page">
          <div className="relative mx-auto aspect-[16/8] max-w-5xl overflow-hidden rounded-[1.5rem] bg-mist">
            <SiteImage src={post.coverUrl || unsplash(PHOTO.oralCare, 1600)} alt="" fill priority sizes="(min-width: 1024px) 64rem, 100vw" className="object-cover" />
          </div>
        </div>
        <div className="container-page">
        <div className="prose-clinic mx-auto max-w-3xl py-10 text-[1.1rem] text-ink-soft sm:py-14">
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
          {post.tags.length > 0 && (
            <ul className="!mt-10 flex flex-wrap gap-2 !p-0" aria-label="Topics">
              {post.tags.map((t) => (
                <li key={t} className="!m-0 list-none rounded-full bg-mist px-3 py-1 text-sm font-medium text-ink">
                  {t}
                </li>
              ))}
            </ul>
          )}
        </div>
        </div>
      </article>

      {related.length > 0 && (
        <aside aria-labelledby="related-heading" className="border-t border-line bg-mist-2 py-14">
          <div className="container-page">
            <h2 id="related-heading" className="text-2xl font-semibold">
              Keep reading
            </h2>
            <ul className="mt-6 grid gap-6 md:grid-cols-3">
              {related.map((p) => (
                <li key={p.id} className="rounded-[var(--radius-card)] border border-line bg-white p-6">
                  <h3 className="text-lg font-semibold leading-snug">
                    <Link href={`/blog/${p.slug}`} className="hover:text-peacock">
                      {p.title}
                    </Link>
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">{p.excerpt}</p>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      )}
      <div className="pt-16 sm:pt-20">
        <CtaBand settings={settings} title="Talk it through with a dentist" lead="Book a consultation and get answers about your own teeth, with a written estimate." />
      </div>
    </>
  );
}
