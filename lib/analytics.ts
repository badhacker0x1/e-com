/**
 * Third-party analytics, off unless explicitly configured.
 *
 * Both are opt-in: with no id in the environment nothing is loaded and no
 * third-party request is made. The ids are read in one place so the Content
 * Security Policy in next.config.ts can widen to exactly the origins that are
 * actually in use, and no others.
 */

export const META_PIXEL_ORIGINS = {
  script: "https://connect.facebook.net",
  image: "https://www.facebook.com",
} as const;

export const CLARITY_ORIGINS = {
  script: "https://www.clarity.ms",
  connect: "https://*.clarity.ms",
} as const;

export function metaPixelId(): string | undefined {
  return process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || undefined;
}

export function clarityId(): string | undefined {
  return process.env.NEXT_PUBLIC_CLARITY_ID?.trim() || undefined;
}

export function analyticsEnabled(): boolean {
  return Boolean(metaPixelId() || clarityId());
}
