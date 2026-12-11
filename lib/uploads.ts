import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AppError } from "@/lib/api";

/**
 * Product image uploads.
 *
 * Next's production server serves files written into public/ after the build,
 * so images land there directly and are served as static files. That holds on
 * a VPS, which is what this shop deploys to; on a read-only filesystem such as
 * Vercel's this would fail at write time and need blob storage instead.
 */

const UPLOAD_DIR = join(process.cwd(), "public", "products");
const PUBLIC_PREFIX = "/products";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * Permitted image types, keyed by the bytes a real file of that type starts
 * with.
 *
 * The browser's Content-Type and the filename's extension are both attacker
 * controlled, so neither decides anything here: the signature does, and the
 * extension written to disk is derived from it.
 *
 * SVG is deliberately absent. It is XML, it can carry <script>, and it would
 * be served from our own origin — an upload form that accepts it is a stored
 * XSS hole. Raster formats only.
 */
const SIGNATURES = [
  {
    extension: "jpg",
    mediaType: "image/jpeg",
    matches: (bytes: Uint8Array) =>
      bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    extension: "png",
    mediaType: "image/png",
    matches: (bytes: Uint8Array) =>
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a,
  },
  {
    extension: "webp",
    mediaType: "image/webp",
    // "RIFF" .... "WEBP": the size field sits between the two markers.
    matches: (bytes: Uint8Array) =>
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50,
  },
] as const;

export type DetectedImage = { extension: string; mediaType: string };

/** Returns the real type of the bytes, or null if they are not an image we accept. */
export function detectImageType(bytes: Uint8Array): DetectedImage | null {
  const match = SIGNATURES.find((signature) => signature.matches(bytes));

  if (!match) return null;

  return { extension: match.extension, mediaType: match.mediaType };
}

/**
 * Builds the name the file is stored under.
 *
 * The client's filename is never reused, only mined for a readable hint: it
 * can contain "../", a leading dot, a null byte, or the name of a file already
 * on disk. The hint is reduced to lowercase letters, digits and hyphens, and a
 * random suffix makes collisions and overwrites impossible.
 */
export function buildStoredName(
  originalName: string | undefined,
  extension: string,
): string {
  const hint = (originalName ?? "")
    .replace(/\.[^.]*$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  const base = hint.length > 0 ? hint : "product";
  const suffix = randomBytes(6).toString("hex");

  return `${base}-${suffix}.${extension}`;
}

export type StoredUpload = { path: string; bytes: number; mediaType: string };

/**
 * Validates and stores one uploaded image, returning the public path to put in
 * a product's image list.
 */
export async function storeProductImage(file: File): Promise<StoredUpload> {
  if (file.size === 0) {
    throw new AppError("That file is empty.", 422);
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    const limit = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
    throw new AppError(`Images must be ${limit} MB or smaller.`, 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  // Re-check after reading: file.size is reported by the client.
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new AppError("That file is too large.", 413);
  }

  const detected = detectImageType(bytes);

  if (!detected) {
    throw new AppError(
      "That file is not a JPEG, PNG or WebP image. SVG files are not accepted.",
      415,
    );
  }

  const storedName = buildStoredName(file.name, detected.extension);

  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(join(UPLOAD_DIR, storedName), bytes);

  return {
    path: `${PUBLIC_PREFIX}/${storedName}`,
    bytes: bytes.byteLength,
    mediaType: detected.mediaType,
  };
}
