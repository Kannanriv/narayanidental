"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { bool, lines, slugify, str } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { requireStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { ICON_NAMES } from "@/components/ui/icon";
import { errorMessage, fail, invalid, isUniqueError, mediaFromForm, moveInList, ok, revalidateSite } from "./common";

const rupees = (label: string) => z.coerce.number({ message: `Enter ${label} in rupees` }).int(`${label} must be whole rupees`).min(0).max(10_000_000);

const serviceSchema = z.object({
  name: z.string().trim().min(2, "Enter the service name").max(120),
  slug: z.string().trim().max(120),
  tagline: z.string().trim().max(160),
  description: z.string().trim().max(5000),
  durationMins: z.coerce.number().int().min(5, "At least 5 minutes").max(480, "At most 8 hours"),
  price: rupees("Price"),
  priceFrom: rupees("Starting price"),
  gstPercent: z.coerce.number().int().min(0).max(28, "GST is at most 28%"),
  icon: z.string().refine((v) => (ICON_NAMES as string[]).includes(v), "Choose an icon"),
});

const PATHS = ["/admin/services"];

async function resolveCategory(form: FormData): Promise<string | null> {
  const newName = str(form, "newCategory");
  if (newName) {
    const name = newName.slice(0, 60);
    const slug = slugify(name);
    if (!slug) throw new Error("Enter a category name with letters or numbers");
    const max = await db.serviceCategory.aggregate({ _max: { order: true } });
    const cat = await db.serviceCategory.upsert({ where: { slug }, create: { name, slug, order: (max._max.order ?? 0) + 1 }, update: {} });
    return cat.id;
  }
  const id = str(form, "categoryId");
  return id || null;
}

export async function saveServiceAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("services");
  const id = str(form, "id") || null;
  const parsed = serviceSchema.safeParse({
    name: str(form, "name"),
    slug: str(form, "slug"),
    tagline: str(form, "tagline"),
    description: str(form, "description"),
    durationMins: str(form, "durationMins") || "30",
    price: str(form, "price") || "0",
    priceFrom: str(form, "priceFrom") || "0",
    gstPercent: str(form, "gstPercent") || "0",
    icon: str(form, "icon") || "Sparkles",
  });
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  const slug = slugify(d.slug || d.name);
  if (!slug) return fail("Check the highlighted fields.", { slug: "Use letters and numbers in the web address" });

  try {
    const categoryId = await resolveCategory(form);
    const imageUrl = await mediaFromForm(form, "imageUrl", "imageFile");
    const data = {
      name: d.name,
      slug,
      categoryId,
      tagline: d.tagline,
      description: d.description,
      benefits: lines(form, "benefits").slice(0, 20),
      procedureSteps: lines(form, "procedureSteps").slice(0, 20),
      durationMins: d.durationMins,
      price: d.price,
      priceFrom: d.priceFrom,
      gstPercent: d.gstPercent,
      imageUrl,
      icon: d.icon,
      active: bool(form, "active"),
      showOnWebsite: bool(form, "showOnWebsite"),
      bookable: bool(form, "bookable"),
      featured: bool(form, "featured"),
    };
    if (id) {
      await db.service.update({ where: { id }, data });
      await audit({ user, action: "service.update", entity: "Service", entityId: id, details: { name: d.name, price: d.price } });
    } else {
      const max = await db.service.aggregate({ where: { categoryId }, _max: { order: true } });
      const s = await db.service.create({ data: { ...data, order: (max._max.order ?? -1) + 1 } });
      await audit({ user, action: "service.create", entity: "Service", entityId: s.id, details: { name: d.name, price: d.price } });
    }
  } catch (e) {
    if (isUniqueError(e)) return fail("Another service already uses this web address.", { slug: "Already in use, choose another" });
    return fail(errorMessage(e));
  }
  revalidateSite(...PATHS);
  return ok(id ? "Service saved" : "Service added");
}

const FLAGS = ["active", "showOnWebsite", "bookable", "featured"] as const;
type Flag = (typeof FLAGS)[number];

export async function setServiceFlagAction(id: string, field: Flag, value: boolean): Promise<ActionState> {
  const user = await requireStaff("services");
  if (!FLAGS.includes(field)) return fail("Unknown setting.");
  await db.service.update({ where: { id }, data: { [field]: value } });
  await audit({ user, action: "service.update", entity: "Service", entityId: id, details: { [field]: value } });
  revalidateSite(...PATHS);
  return ok("Saved");
}

export async function moveServiceAction(id: string, dir: "up" | "down"): Promise<ActionState> {
  const user = await requireStaff("services");
  const s = await db.service.findUnique({ where: { id }, select: { categoryId: true } });
  if (!s) return fail("Service not found.");
  const list = await db.service.findMany({ where: { categoryId: s.categoryId }, orderBy: [{ order: "asc" }, { name: "asc" }], select: { id: true } });
  await moveInList(list, id, dir, (sid, order) => db.service.update({ where: { id: sid }, data: { order } }));
  await audit({ user, action: "service.reorder", entity: "Service", entityId: id, details: { dir } });
  revalidateSite(...PATHS);
  return ok("Order updated");
}

export async function renameCategoryAction(id: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("services");
  const name = str(form, "name").slice(0, 60);
  if (name.length < 2) return fail("Enter a category name.", { name: "Enter a name" });
  try {
    await db.serviceCategory.update({ where: { id }, data: { name, slug: slugify(name) } });
  } catch (e) {
    if (isUniqueError(e)) return fail("A category with this name already exists.", { name: "Already exists" });
    throw e;
  }
  await audit({ user, action: "service_category.update", entity: "ServiceCategory", entityId: id, details: { name } });
  revalidateSite(...PATHS);
  return ok("Category renamed");
}

export async function moveCategoryAction(id: string, dir: "up" | "down"): Promise<ActionState> {
  const user = await requireStaff("services");
  const list = await db.serviceCategory.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }], select: { id: true } });
  await moveInList(list, id, dir, (cid, order) => db.serviceCategory.update({ where: { id: cid }, data: { order } }));
  await audit({ user, action: "service_category.reorder", entity: "ServiceCategory", entityId: id, details: { dir } });
  revalidateSite(...PATHS);
  return ok("Order updated");
}
