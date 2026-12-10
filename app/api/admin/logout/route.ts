import { ok, route } from "@/lib/api";
import { assertSameOrigin, endSession } from "@/lib/auth";

export const POST = route(async (request: Request) => {
  assertSameOrigin(request);
  await endSession();
  return ok({ signedOut: true });
});
