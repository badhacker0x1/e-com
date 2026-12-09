import { AppError } from "./api";

/**
 * A small fixed-window limiter for public write endpoints.
 *
 * LIMITATION: state is per-process and in memory. On one VPS that is exactly
 * right; across several serverless instances each gets its own window, so
 * move this to Redis/Upstash before scaling horizontally.
 */
type Window = { count: number; resetAt: number };

const windows = new Map<string, Window>();

const SWEEP_INTERVAL_MS = 60_000;
let lastSweep = 0;

function sweepExpired(now: number): void {
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;

  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
}

export type RateLimitOptions = {
  key: string;
  limit: number;
  windowMs: number;
};

export function enforceRateLimit({
  key,
  limit,
  windowMs,
}: RateLimitOptions): void {
  const now = Date.now();
  sweepExpired(now);

  const existing = windows.get(key);

  if (!existing || existing.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (existing.count >= limit) {
    const secondsLeft = Math.ceil((existing.resetAt - now) / 1000);
    throw new AppError(
      `Too many attempts. Please try again in ${secondsLeft} seconds.`,
      429,
    );
  }

  existing.count += 1;
}

/**
 * Best-effort client identity. x-forwarded-for is spoofable in general, but
 * behind a trusted proxy (Vercel, or nginx on a VPS) the left-most entry is
 * the real client. Falls back to a shared bucket rather than no limit at all.
 */
export function clientKey(request: Request, scope: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const address = forwarded?.split(",")[0]?.trim() || realIp?.trim() || "unknown";

  return `${scope}:${address}`;
}
