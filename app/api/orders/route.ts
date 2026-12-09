import { ok, route } from "@/lib/api";
import { parseJsonBody } from "@/lib/http";
import { createOrder } from "@/lib/orders";
import { clientKey, enforceRateLimit } from "@/lib/rate-limit";
import { checkoutSchema } from "@/lib/validation";

const ORDERS_PER_WINDOW = 5;
const WINDOW_MS = 10 * 60 * 1000;

/** Places an order. All money is computed server-side in createOrder. */
export const POST = route(async (request: Request) => {
  enforceRateLimit({
    key: clientKey(request, "orders"),
    limit: ORDERS_PER_WINDOW,
    windowMs: WINDOW_MS,
  });

  const input = await parseJsonBody(request, checkoutSchema);
  const order = await createOrder(input);

  return ok(order, 201);
});
