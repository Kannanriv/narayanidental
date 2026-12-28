"use server";

import { redirect } from "next/navigation";
import type { ReviewSource, ReviewStatus, VideoCategory } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { bool, slugify, str } from "@/lib/utils";
import { isValidDateStr, istToUtc } from "@/lib/time";
import type { ActionState } from "@/lib/validators";
import { requireStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { fileUrl, storedFromForm } from "@/server/storage";
import { ICON_NAMES } from "@/components/ui/icon";
import { errorMessage, fail, invalid, isUniqueError, mediaFromForm, moveInList, ok, revalidateSite } from "./common";
import { parseYouTubeId, youTubeThumb } from "./youtube";

type Dir = "up" | "down";
const guard = () => requireStaff("cms");

// ───────────── Reviews ─────────────

const REVIEW_STATUSES: ReviewStatus[] = ["PENDING", "APPROVED", "HIDDEN"];

export async function setReviewStatusAction(id: string, status: ReviewStatus): Promise<ActionState> {
  const user = await guard();
  if (!REVIEW_STATUSES.includes(status)) return fail("Unknown status.");
  // A hidden review can't stay featured on the home page.
  await db.review.update({ where: { id }, data: { status, ...(status !== "APPROVED" ? { featured: false } : {}) } });
  await audit({ user, action: `review.${status.toLowerCase()}`, entity: "Review", entityId: id });
  revalidateSite("/admin/cms/reviews");
  return ok(status === "APPROVED" ? "Review approved and live" : status === "HIDDEN" ? "Review hidden" : "Moved back to pending");
}

export async function setReviewFeaturedAction(id: string, featured: boolean): Promise<ActionState> {
  const user = await guard();
  const r = await db.review.findUnique({ where: { id }, select: { status: true } });
  if (featured && r?.status !== "APPROVED") return fail("Approve the review before featuring it.");
  await db.review.update({ where: { id }, data: { featured } });
  await audit({ user, action: "review.feature", entity: "Review", entityId: id, details: { featured } });
  revalidateSite("/admin/cms/reviews");
  return ok(featured ? "Featured on the home page" : "No longer featured");
}

export async function replyReviewAction(id: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await guard();
  const reply = str(form, "reply").slice(0, 1500) || null;
  await db.review.update({ where: { id }, data: { reply } });
  await audit({ user, action: "review.reply", entity: "Review", entityId: id });
  revalidateSite("/admin/cms/reviews");
  return ok(reply ? "Reply published" : "Reply removed");
}

const importSchema = z.object({
  source: z.enum(["GOOGLE", "JUSTDIAL", "PRACTO", "MANUAL"], { message: "Choose where the review came from" }),
  rating: z.coerce.number().int().min(1, "Choose a rating").max(5),
  authorName: z.string().trim().min(2, "Enter the reviewer's name").max(80),
  authorMeta: z.string().trim().max(120),
  title: z.string().trim().max(120),
  text: z.string().trim().min(10, "Paste the review text").max(3000),
  serviceId: z.string(),
  date: z.string().refine((v) => !v || isValidDateStr(v), "Enter a valid date"),
});

export async function importReviewAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await guard();
  const parsed = importSchema.safeParse({
    source: str(form, "source"),
    rating: str(form, "rating"),
    authorName: str(form, "authorName"),
    authorMeta: str(form, "authorMeta"),
    title: str(form, "title"),
    text: str(form, "text"),
    serviceId: str(form, "serviceId"),
    date: str(form, "date"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  const r = await db.review.create({
    data: {
      source: d.source as ReviewSource,
      rating: d.rating,
      authorName: d.authorName,
      authorMeta: d.authorMeta || null,
      title: d.title || null,
      text: d.text,
      serviceId: d.serviceId || null,
      status: bool(form, "publish") ? "APPROVED" : "PENDING",
      verified: false,
      ...(d.date ? { createdAt: istToUtc(d.date, 12 * 60) } : {}),
    },
  });
  await audit({ user, action: "review.import", entity: "Review", entityId: r.id, details: { source: d.source, rating: d.rating } });
  revalidateSite("/admin/cms/reviews");
  return ok(r.status === "APPROVED" ? "Review added and live" : "Review added to pending");
}

export async function deleteReviewAction(id: string): Promise<ActionState> {
  const user = await guard();
  const r = await db.review.findUnique({ where: { id }, select: { source: true } });
  if (!r) return fail("Review not found.");
  if (r.source === "PORTAL") return fail("Patient reviews can be hidden but not deleted.");
  await db.review.delete({ where: { id } });
  await audit({ user, action: "review.delete", entity: "Review", entityId: id });
  revalidateSite("/admin/cms/reviews");
  return ok("Review deleted");
}

// ───────────── Videos ─────────────

const VIDEO_CATEGORIES: VideoCategory[] = ["TESTIMONIAL", "EDUCATION", "PROCEDURE", "CLINIC_TOUR"];

export async function saveVideoAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await guard();
  const id = str(form, "id") || null;
  const title = str(form, "title").slice(0, 160);
  const category = str(form, "category") as VideoCategory;
  const fields: Record<string, string> = {};
  if (title.length < 3) fields.title = "Enter a title";
  if (!VIDEO_CATEGORIES.includes(category)) fields.category = "Choose a category";

  const yt = str(form, "youtube");
  const youtubeId = yt ? parseYouTubeId(yt) : null;
  if (yt && !youtubeId) fields.youtube = "That doesn't look like a YouTube link. Paste the link from Share.";
  const file = form.get("videoFile");
  const hasFile = (file instanceof File && file.size > 0) || !!str(form, "videoFileBlob");
  const keepFile = str(form, "existingFileUrl");
  if (!youtubeId && !hasFile && !keepFile && !fields.youtube) fields.youtube = "Paste a YouTube link or upload an MP4";
  if (file instanceof File && file.size > 0 && file.type !== "video/mp4") fields.videoFile = "Upload an MP4 video";
  if (Object.keys(fields).length) return fail("Check the highlighted fields.", fields);

  try {
    let videoUrl: string | null = youtubeId ? null : keepFile || null;
    if (!youtubeId && hasFile) {
      const stored = await storedFromForm(form, "videoFile", { public: true, types: ["video/mp4"] });
      if (stored) videoUrl = fileUrl(stored.id);
    }
    const customThumb = await mediaFromForm(form, "thumbnailUrl", "thumbnailFile");
    const data = {
      title,
      description: str(form, "description").slice(0, 1000) || null,
      category,
      youtubeId,
      fileUrl: videoUrl,
      thumbnailUrl: customThumb ?? (youtubeId ? youTubeThumb(youtubeId) : null),
      durationLabel: str(form, "durationLabel").slice(0, 10) || null,
      serviceId: str(form, "serviceId") || null,
      featured: bool(form, "featured"),
      published: bool(form, "published"),
    };
    if (id) await db.video.update({ where: { id }, data });
    else {
      const max = await db.video.aggregate({ _max: { order: true } });
      const v = await db.video.create({ data: { ...data, order: (max._max.order ?? -1) + 1 } });
      await audit({ user, action: "video.create", entity: "Video", entityId: v.id, details: { category } });
    }
    if (id) await audit({ user, action: "video.update", entity: "Video", entityId: id, details: { category } });
  } catch (e) {
    return fail(errorMessage(e));
  }
  revalidateSite("/admin/cms/videos");
  return ok(id ? "Video saved" : "Video added");
}

export async function setVideoFlagAction(id: string, field: "featured" | "published", value: boolean): Promise<ActionState> {
  const user = await guard();
  if (field !== "featured" && field !== "published") return fail("Unknown setting.");
  await db.video.update({ where: { id }, data: { [field]: value } });
  await audit({ user, action: "video.update", entity: "Video", entityId: id, details: { [field]: value } });
  revalidateSite("/admin/cms/videos");
  return ok("Saved");
}

export async function moveVideoAction(id: string, dir: Dir): Promise<ActionState> {
  const user = await guard();
  const list = await db.video.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true } });
  await moveInList(list, id, dir, (vid, order) => db.video.update({ where: { id: vid }, data: { order } }));
  await audit({ user, action: "video.reorder", entity: "Video", entityId: id, details: { dir } });
  revalidateSite("/admin/cms/videos");
  return ok("Order updated");
}

export async function deleteVideoAction(id: string): Promise<ActionState> {
  const user = await guard();
  await db.video.delete({ where: { id } }).catch(() => null);
  await audit({ user, action: "video.delete", entity: "Video", entityId: id });
  revalidateSite("/admin/cms/videos");
  return ok("Video deleted");
}

// ───────────── Why us points & stats ─────────────

export async function saveWhyUsAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await guard();
  const id = str(form, "id") || null;
  const title = str(form, "title").slice(0, 100);
  const description = str(form, "description").slice(0, 600);
  const icon = str(form, "icon");
  const fields: Record<string, string> = {};
  if (title.length < 3) fields.title = "Enter a heading";
  if (description.length < 10) fields.description = "Write a sentence or two";
  if (!(ICON_NAMES as string[]).includes(icon)) fields.icon = "Choose an icon";
  if (Object.keys(fields).length) return fail("Check the highlighted fields.", fields);
  if (id) await db.whyUsPoint.update({ where: { id }, data: { title, description, icon } });
  else {
    const max = await db.whyUsPoint.aggregate({ _max: { order: true } });
    await db.whyUsPoint.create({ data: { title, description, icon, order: (max._max.order ?? -1) + 1 } });
  }
  await audit({ user, action: id ? "whyus.update" : "whyus.create", entity: "WhyUsPoint", entityId: id });
  revalidateSite("/admin/cms/content");
  return ok(id ? "Point saved" : "Point added");
}

export async function deleteWhyUsAction(id: string): Promise<ActionState> {
  const user = await guard();
  await db.whyUsPoint.delete({ where: { id } }).catch(() => null);
  await audit({ user, action: "whyus.delete", entity: "WhyUsPoint", entityId: id });
  revalidateSite("/admin/cms/content");
  return ok("Point deleted");
}

export async function moveWhyUsAction(id: string, dir: Dir): Promise<ActionState> {
  const user = await guard();
  const list = await db.whyUsPoint.findMany({ orderBy: { order: "asc" }, select: { id: true } });
  await moveInList(list, id, dir, (x, order) => db.whyUsPoint.update({ where: { id: x }, data: { order } }));
  await audit({ user, action: "whyus.reorder", entity: "WhyUsPoint", entityId: id, details: { dir } });
  revalidateSite("/admin/cms/content");
  return ok("Order updated");
}

export async function saveStatAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await guard();
  const id = str(form, "id") || null;
  const label = str(form, "label").slice(0, 60);
  const value = str(form, "value").slice(0, 20);
  const fields: Record<string, string> = {};
  if (label.length < 2) fields.label = "Enter a label";
  if (!value) fields.value = "Enter a figure, e.g. 15+";
  if (Object.keys(fields).length) return fail("Check the highlighted fields.", fields);
  if (id) await db.stat.update({ where: { id }, data: { label, value } });
  else {
    const max = await db.stat.aggregate({ _max: { order: true } });
    await db.stat.create({ data: { label, value, order: (max._max.order ?? -1) + 1 } });
  }
  await audit({ user, action: id ? "stat.update" : "stat.create", entity: "Stat", entityId: id });
  revalidateSite("/admin/cms/content");
  return ok(id ? "Figure saved" : "Figure added");
}

export async function deleteStatAction(id: string): Promise<ActionState> {
  const user = await guard();
  await db.stat.delete({ where: { id } }).catch(() => null);
  await audit({ user, action: "stat.delete", entity: "Stat", entityId: id });
  revalidateSite("/admin/cms/content");
  return ok("Figure deleted");
}

export async function moveStatAction(id: string, dir: Dir): Promise<ActionState> {
  const user = await guard();
  const list = await db.stat.findMany({ orderBy: { order: "asc" }, select: { id: true } });
  await moveInList(list, id, dir, (x, order) => db.stat.update({ where: { id: x }, data: { order } }));
  await audit({ user, action: "stat.reorder", entity: "Stat", entityId: id, details: { dir } });
  revalidateSite("/admin/cms/content");
  return ok("Order updated");
}

// ───────────── Gallery ─────────────

export async function saveGalleryAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await guard();
  const id = str(form, "id") || null;
  const title = str(form, "title").slice(0, 120);
  const category = str(form, "category").slice(0, 40) || "Clinic";
  if (title.length < 2) return fail("Check the highlighted fields.", { title: "Enter a caption" });
  try {
    const imageUrl = await mediaFromForm(form, "imageUrl", "imageFile");
    if (!imageUrl) return fail("Add an image.", { imageUrl: "Paste an image link or upload a file" });
    const afterUrl = category === "Before & After" ? await mediaFromForm(form, "afterUrl", "afterFile") : null;
    if (category === "Before & After" && !afterUrl) return fail("Add the after photo for a before & after pair.", { afterUrl: "Add the after photo" });
    const data = { title, category, imageUrl, afterUrl, published: bool(form, "published") };
    if (id) await db.galleryImage.update({ where: { id }, data });
    else {
      const max = await db.galleryImage.aggregate({ _max: { order: true } });
      await db.galleryImage.create({ data: { ...data, order: (max._max.order ?? -1) + 1 } });
    }
    await audit({ user, action: id ? "gallery.update" : "gallery.create", entity: "GalleryImage", entityId: id, details: { category } });
  } catch (e) {
    return fail(errorMessage(e));
  }
  revalidateSite("/admin/cms/gallery");
  return ok(id ? "Image saved" : "Image added");
}

export async function setGalleryPublishedAction(id: string, published: boolean): Promise<ActionState> {
  const user = await guard();
  await db.galleryImage.update({ where: { id }, data: { published } });
  await audit({ user, action: "gallery.update", entity: "GalleryImage", entityId: id, details: { published } });
  revalidateSite("/admin/cms/gallery");
  return ok(published ? "Published" : "Hidden from website");
}

export async function moveGalleryAction(id: string, dir: Dir): Promise<ActionState> {
  const user = await guard();
  const list = await db.galleryImage.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true } });
  await moveInList(list, id, dir, (x, order) => db.galleryImage.update({ where: { id: x }, data: { order } }));
  await audit({ user, action: "gallery.reorder", entity: "GalleryImage", entityId: id, details: { dir } });
  revalidateSite("/admin/cms/gallery");
  return ok("Order updated");
}

export async function deleteGalleryAction(id: string): Promise<ActionState> {
  const user = await guard();
  await db.galleryImage.delete({ where: { id } }).catch(() => null);
  await audit({ user, action: "gallery.delete", entity: "GalleryImage", entityId: id });
  revalidateSite("/admin/cms/gallery");
  return ok("Image deleted");
}

// ───────────── Blog ─────────────

const blogSchema = z.object({
  title: z.string().trim().min(5, "Enter a title of at least 5 characters").max(160),
  excerpt: z.string().trim().min(20, "Write a one or two sentence summary").max(400),
  content: z.string().trim().min(50, "The post needs some content").max(50000),
  author: z.string().trim().max(80),
});

export async function saveBlogAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await guard();
  const id = str(form, "id") || null;
  const parsed = blogSchema.safeParse({ title: str(form, "title"), excerpt: str(form, "excerpt"), content: str(form, "content"), author: str(form, "author") });
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  const slug = slugify(str(form, "slug") || d.title);
  if (!slug) return fail("Check the highlighted fields.", { slug: "Use letters and numbers" });
  const tags = str(form, "tags")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 10);
  const published = bool(form, "published");
  let postId = id;
  try {
    const coverUrl = await mediaFromForm(form, "coverUrl", "coverFile");
    const prev = id ? await db.blogPost.findUnique({ where: { id }, select: { publishedAt: true } }) : null;
    const data = {
      title: d.title,
      slug,
      excerpt: d.excerpt,
      content: d.content,
      author: d.author || "Narayani Dental Team",
      tags,
      coverUrl,
      published,
      // Keep the original publish date when re-saving; set it the first time a post goes live.
      publishedAt: published ? (prev?.publishedAt ?? new Date()) : (prev?.publishedAt ?? null),
    };
    if (id) await db.blogPost.update({ where: { id }, data });
    else postId = (await db.blogPost.create({ data })).id;
    await audit({ user, action: id ? "blog.update" : "blog.create", entity: "BlogPost", entityId: postId, details: { published } });
  } catch (e) {
    if (isUniqueError(e)) return fail("Another post already uses this web address.", { slug: "Already in use" });
    return fail(errorMessage(e));
  }
  revalidateSite("/admin/cms/blog");
  if (!id) redirect(`/admin/cms/blog/${postId}?saved=1`);
  return ok(published ? "Post saved and live" : "Draft saved");
}

export async function setBlogPublishedAction(id: string, published: boolean): Promise<ActionState> {
  const user = await guard();
  const p = await db.blogPost.findUnique({ where: { id }, select: { publishedAt: true } });
  if (!p) return fail("Post not found.");
  await db.blogPost.update({ where: { id }, data: { published, publishedAt: published ? (p.publishedAt ?? new Date()) : p.publishedAt } });
  await audit({ user, action: published ? "blog.publish" : "blog.unpublish", entity: "BlogPost", entityId: id });
  revalidateSite("/admin/cms/blog");
  return ok(published ? "Post is live" : "Post unpublished");
}

export async function deleteBlogAction(id: string): Promise<ActionState> {
  const user = await guard();
  await db.blogPost.delete({ where: { id } }).catch(() => null);
  await audit({ user, action: "blog.delete", entity: "BlogPost", entityId: id });
  revalidateSite("/admin/cms/blog");
  redirect("/admin/cms/blog");
}

// ───────────── FAQ ─────────────

export async function saveFaqAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await guard();
  const id = str(form, "id") || null;
  const question = str(form, "question").slice(0, 300);
  const answer = str(form, "answer").slice(0, 3000);
  const fields: Record<string, string> = {};
  if (question.length < 5) fields.question = "Enter the question";
  if (answer.length < 5) fields.answer = "Enter the answer";
  if (Object.keys(fields).length) return fail("Check the highlighted fields.", fields);
  const data = { question, answer, serviceId: str(form, "serviceId") || null, published: bool(form, "published") };
  if (id) await db.faq.update({ where: { id }, data });
  else {
    const max = await db.faq.aggregate({ _max: { order: true } });
    await db.faq.create({ data: { ...data, order: (max._max.order ?? -1) + 1 } });
  }
  await audit({ user, action: id ? "faq.update" : "faq.create", entity: "Faq", entityId: id });
  revalidateSite("/admin/cms/faq");
  return ok(id ? "Question saved" : "Question added");
}

export async function setFaqPublishedAction(id: string, published: boolean): Promise<ActionState> {
  const user = await guard();
  await db.faq.update({ where: { id }, data: { published } });
  await audit({ user, action: "faq.update", entity: "Faq", entityId: id, details: { published } });
  revalidateSite("/admin/cms/faq");
  return ok(published ? "Published" : "Hidden from website");
}

export async function moveFaqAction(id: string, dir: Dir): Promise<ActionState> {
  const user = await guard();
  const list = await db.faq.findMany({ orderBy: { order: "asc" }, select: { id: true } });
  await moveInList(list, id, dir, (x, order) => db.faq.update({ where: { id: x }, data: { order } }));
  await audit({ user, action: "faq.reorder", entity: "Faq", entityId: id, details: { dir } });
  revalidateSite("/admin/cms/faq");
  return ok("Order updated");
}

export async function deleteFaqAction(id: string): Promise<ActionState> {
  const user = await guard();
  await db.faq.delete({ where: { id } }).catch(() => null);
  await audit({ user, action: "faq.delete", entity: "Faq", entityId: id });
  revalidateSite("/admin/cms/faq");
  return ok("Question deleted");
}
