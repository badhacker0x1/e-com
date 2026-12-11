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
 * Identifies the client a rate limit applies to.
 *
 * Header order here is a security decision, not a preference.
 *
 * X-Forwarded-For is APPENDED to: nginx's $proxy_add_x_forwarded_for tacks
 * the peer onto whatever the client sent, and Cloudflare does the same. Its
 * left-most entry is therefore chosen by the caller, so reading that first
 * let anyone defeat the login limiter by sending a different fake value on
 * every attempt. It is now the last resort, not the first choice.
 *
 * X-Real-IP is set by our own nginx with proxy_set_header, which REPLACES any
 * value the client sent, so it is trustworthy whenever nginx is in front.
 * CF-Connecting-IP is likewise always overwritten by Cloudflare — but only for
 * requests that actually came through Cloudflare, which is why the origin must
 * not be reachable directly (see deploy/nginx-cloudflare.conf).
 *
 * With none of them present, everyone shares one bucket. That is deliberate:
 * a shared limit is a nuisance, a per-forged-header limit is no limit at all.
 */
export function clientKey(request: Request, scope: string): string {
  const trusted =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim();

  if (trusted) return `${scope}:${trusted}`;

  const forwarded = request.headers.get("x-forwarded-for");
  const untrusted = forwarded?.split(",")[0]?.trim();

  return `${scope}:${untrusted || "unknown"}`;
}
