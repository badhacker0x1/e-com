import { ok, route } from "@/lib/api";
import { createProduct, productInputSchema } from "@/lib/admin-products";
import { assertSameOrigin, requireAdmin } from "@/lib/auth";
import { parseJsonBody } from "@/lib/http";

export const POST = route(async (request: Request) => {
  assertSameOrigin(request);
  await requireAdmin();

  const input = await parseJsonBody(request, productInputSchema);
  const id = await createProduct(input);

  return ok({ id }, 201);
});
