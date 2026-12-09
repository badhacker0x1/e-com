import { z } from "zod";
import { AppError, ok, route } from "@/lib/api";
import { parseJsonBody } from "@/lib/http";
import { lookupOrder } from "@/lib/orders";
import { clientKey, enforceRateLimit } from "@/lib/rate-limit";

const LOOKUPS_PER_WINDOW = 10;
const WINDOW_MS = 5 * 60 * 1000;

const lookupInputSchema = z.object({
  orderNumber: z.string().trim().min(4).max(32),
  phone: z.string().trim().min(6).max(20),
});

/**
 * Both the order number and the phone must match. Rate limited because order
 * numbers are sequential, so this endpoint would otherwise be brute-forceable.
 */
export const POST = route(async (request: Request) => {
  enforceRateLimit({
    key: clientKey(request, "order-lookup"),
    limit: LOOKUPS_PER_WINDOW,
    windowMs: WINDOW_MS,
  });

  const input = await parseJsonBody(request, lookupInputSchema);
  const normalisedPhone = input.phone.replace(/[\s-]/g, "").replace(/^\+?88/, "");
  const order = await lookupOrder(input.orderNumber, normalisedPhone);

  if (!order) {
    // Deliberately identical whether the number or the phone was wrong, so
    // the response cannot be used to confirm that an order number exists.
    throw new AppError(
      "No order found with that number and phone number.",
      404,
    );
  }

  return ok(order);
});
