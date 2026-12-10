import { z } from "zod";
import { AppError, ok, route } from "@/lib/api";
import { authenticate, startSession } from "@/lib/auth";
import { parseJsonBody } from "@/lib/http";
import { clientKey, enforceRateLimit } from "@/lib/rate-limit";

const ATTEMPTS_PER_WINDOW = 8;
const WINDOW_MS = 10 * 60 * 1000;

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(200),
  password: z.string().min(1, "Enter your password.").max(200),
});

export const POST = route(async (request: Request) => {
  // Without this, the login form is an offline password cracker with a
  // network hop in front of it.
  enforceRateLimit({
    key: clientKey(request, "admin-login"),
    limit: ATTEMPTS_PER_WINDOW,
    windowMs: WINDOW_MS,
  });

  const input = await parseJsonBody(request, loginSchema);
  const session = await authenticate(input.email, input.password);

  if (!session) {
    // One message for both causes: a distinct "no such account" would let
    // anyone enumerate valid admin emails.
    throw new AppError("Email or password is incorrect.", 401);
  }

  await startSession(session);

  return ok({ name: session.name });
});
