import { ok, route } from "@/lib/api";
import { parseJsonBody } from "@/lib/http";
import { priceCart, type PricedCart } from "@/lib/pricing";
import { cartSchema } from "@/lib/validation";

/**
 * Re-prices a cart against live data. The browser calls this when the cart page
 * opens, so a customer sees a removed or reduced line before checkout rather
 * than at the moment of ordering.
 */
export const POST = route(async (request: Request) => {
  const input = await parseJsonBody(request, cartSchema);
  const priced: PricedCart = await priceCart(input);

  return ok(priced);
});
