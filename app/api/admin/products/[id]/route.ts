import { z } from "zod";
import { ok, route } from "@/lib/api";
import {
  productInputSchema,
  setProductActive,
  updateProduct,
} from "@/lib/admin-products";
import { assertSameOrigin, requireAdmin } from "@/lib/auth";
import { parseJsonBody } from "@/lib/http";

const activeOnlySchema = z.object({
  action: z.literal("setActive"),
  isActive: z.boolean(),
});

const bodySchema = z.union([
  activeOnlySchema,
  productInputSchema.extend({ action: z.literal("update").optional() }),
]);

export const PATCH = route(
  async (request: Request, context: RouteContext<"/api/admin/products/[id]">) => {
    assertSameOrigin(request);
    await requireAdmin();

    const { id } = await context.params;
    const input = await parseJsonBody(request, bodySchema);

    if ("action" in input && input.action === "setActive") {
      await setProductActive(id, input.isActive);
      return ok({ updated: true });
    }

    await updateProduct(id, input);
    return ok({ updated: true });
  },
);
