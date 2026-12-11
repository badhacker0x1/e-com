import { AppError, ok, route } from "@/lib/api";
import { assertSameOrigin, requireAdmin } from "@/lib/auth";
import { clientKey, enforceRateLimit } from "@/lib/rate-limit";
import { MAX_UPLOAD_BYTES, storeProductImage } from "@/lib/uploads";

const UPLOADS_PER_WINDOW = 40;
const WINDOW_MS = 10 * 60 * 1000;

/**
 * Accepts one product image and writes it to public/products/.
 *
 * Rate limited even though it is behind admin auth: this endpoint writes to
 * disk, so a stolen session or a stuck client should not be able to fill the
 * volume. The limit is generous enough for a real cataloguing session.
 */
export const POST = route(async (request: Request) => {
  assertSameOrigin(request);
  const admin = await requireAdmin();

  enforceRateLimit({
    key: clientKey(request, `upload:${admin.adminId}`),
    limit: UPLOADS_PER_WINDOW,
    windowMs: WINDOW_MS,
  });

  // Reject an oversized body before reading it, when the client declares one.
  const declaredLength = Number(request.headers.get("content-length") ?? "0");

  if (Number.isFinite(declaredLength) && declaredLength > MAX_UPLOAD_BYTES * 2) {
    throw new AppError("That file is too large.", 413);
  }

  const form = await request.formData();
  const file = form.get("file");

  if (!(file instanceof File)) {
    throw new AppError("No file was uploaded.", 422);
  }

  const stored = await storeProductImage(file);

  return ok(stored, 201);
});
