import { redirect } from "next/navigation";
import { requireStaff } from "@/server/auth/session";

/** The website section has no overview; send staff to the first CMS screen. */
export default async function CmsIndex() {
  await requireStaff("cms");
  redirect("/admin/cms/reviews");
}
