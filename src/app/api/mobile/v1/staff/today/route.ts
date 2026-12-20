import { can } from "@/server/auth/permissions";
import { getNewEnquiries, getOverviewStats, getPendingRequests, getQueueBoard } from "@/server/dashboard/queries";
import { handler, json, requireApiStaff } from "@/server/mobile/http";
import { apptView } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The staff home screen: today's numbers and the live queue (arriving → waiting → in chair → done).
 * Doctors also get `mine`, their own patients for today.
 */
export const GET = handler(async () => {
  const user = await requireApiStaff("dashboard");
  const billing = can(user.role, "billing");
  const appointments = can(user.role, "appointments");
  const [stats, board, pending, enquiries] = await Promise.all([
    getOverviewStats({ billing }),
    appointments || user.doctor ? getQueueBoard() : null,
    appointments ? getPendingRequests(10) : null,
    can(user.role, "enquiries") ? getNewEnquiries(5) : null,
  ]);
  const queue = board
    ? {
        arriving: board.arriving.map(apptView),
        waiting: board.waiting.map(apptView),
        inChair: board.inChair.map(apptView),
        done: board.done.map(apptView),
      }
    : null;
  const doctorId = user.doctor?.id;
  const mine = queue && doctorId
    ? [...queue.inChair, ...queue.waiting, ...queue.arriving, ...queue.done].filter((a) => a.doctor?.id === doctorId)
    : null;
  return json({
    stats,
    queue,
    mine,
    pending: pending ? { items: pending[0].map(apptView), total: pending[1] } : null,
    enquiries: enquiries ? { items: enquiries[0], total: enquiries[1] } : null,
  });
});
