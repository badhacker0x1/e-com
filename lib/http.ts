import { AppError } from "./api";
import { toFieldErrors } from "./validation";
import type { z } from "zod";

/**
 * Parses a request body against a schema, turning both malformed JSON and
 * schema failures into an AppError the route wrapper can render.
 */
export async function parseJsonBody<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
): Promise<z.infer<Schema>> {
  let raw: unknown;

  try {
    raw = await request.json();
  } catch {
    throw new AppError("Expected a JSON body.", 400);
  }

  const result = schema.safeParse(raw);

  if (!result.success) {
    throw new AppError(
      "Please check the highlighted fields.",
      422,
      toFieldErrors(result.error),
    );
  }

  return result.data;
}
