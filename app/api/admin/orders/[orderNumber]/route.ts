import { z } from "zod";
import { ok, route } from "@/lib/api";
import { markOrderPaid, transitionOrder } from "@/lib/admin";
import { assertSameOrigin, requireAdmin } from "@/lib/auth";
import { parseJsonBody } from "@/lib/http";
import { ALL_ORDER_STATUSES } from "@/lib/constants";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("transition"),
    status: z.enum(ALL_ORDER_STATUSES),
    note: z.string().trim().max(500).optional(),
  }),
  z.object({ action: z.literal("markPaid") }),
]);

/**
 * Admin actions on one order.
 *
 * Authorisation is checked here, not just in proxy.ts: a route handler can be
 * called directly, so every mutation re-establishes who is asking.
 */
export const POST = route(
  async (request: Request, context: RouteContext<"/api/admin/orders/[orderNumber]">) => {
    assertSameOrigin(request);
    const admin = await requireAdmin();

    const { orderNumber } = await context.params;
    const input = await parseJsonBody(request, actionSchema);

    if (input.action === "markPaid") {
      await markOrderPaid(orderNumber, admin.email);
      return ok({ updated: true });
    }

    // transitionOrder re-checks the move against the state machine; the UI
    // only ever offers legal options, but the UI is not the authority.
    await transitionOrder(orderNumber, input.status, admin.email, input.note);

    return ok({ updated: true });
  },
);
