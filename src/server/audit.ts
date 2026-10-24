import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export async function audit(input: {
  user?: { id: string; name: string } | null;
  actor?: string;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Prisma.InputJsonValue;
}) {
  await db.auditLog
    .create({
      data: {
        userId: input.user?.id,
        actor: input.actor ?? input.user?.name ?? "system",
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? undefined,
        details: input.details,
      },
    })
    .catch((e) => console.error("audit log failed", e));
}
