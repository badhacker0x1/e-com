/**
 * The canonical public origin, used for sitemap URLs, robots and metadata.
 *
 * Set NEXT_PUBLIC_SITE_URL in production. The localhost fallback keeps
 * development working, and is deliberately obvious if it ever leaks into a
 * deployed sitemap.
 */
const FALLBACK = "http://localhost:3000";

export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return FALLBACK;

  // Stored without a trailing slash so callers can append paths freely.
  return configured.replace(/\/+$/, "");
}

export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** True once a real origin is configured, so previews are never indexed. */
export function isPubliclyIndexable(): boolean {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return Boolean(configured) && !configured!.includes("localhost");
}
