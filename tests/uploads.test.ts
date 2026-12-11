import { describe, expect, test } from "vitest";
import { buildStoredName, detectImageType } from "../lib/uploads";

/** Minimal byte headers, padded so every signature check can read far enough. */
function header(...bytes: number[]): Uint8Array {
  const buffer = new Uint8Array(16);
  buffer.set(bytes);
  return buffer;
}

const JPEG = header(0xff, 0xd8, 0xff, 0xe0);
const PNG = header(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const WEBP = header(
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
);

describe("detectImageType", () => {
  test("recognises a JPEG by its signature", () => {
    expect(detectImageType(JPEG)).toEqual({
      extension: "jpg",
      mediaType: "image/jpeg",
    });
  });

  test("recognises a PNG by its signature", () => {
    expect(detectImageType(PNG)?.extension).toBe("png");
  });

  test("recognises a WebP by its RIFF/WEBP markers", () => {
    expect(detectImageType(WEBP)?.extension).toBe("webp");
  });

  test("rejects an SVG, which could carry a script and run on our origin", () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">');

    expect(detectImageType(svg)).toBeNull();
  });

  test("rejects HTML dressed up as an image", () => {
    const html = new TextEncoder().encode("<!DOCTYPE html><script>alert(1)");

    expect(detectImageType(html)).toBeNull();
  });

  test("rejects a RIFF container that is not WebP, such as a WAV", () => {
    const wav = header(
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
    );

    expect(detectImageType(wav)).toBeNull();
  });
});

describe("buildStoredName", () => {
  test("never reuses a path from the client filename", () => {
    const stored = buildStoredName("../../../etc/passwd.jpg", "jpg");

    expect(stored).not.toContain("/");
    expect(stored).not.toContain("..");
    expect(stored).toMatch(/^etc-passwd-[0-9a-f]{12}\.jpg$/);
  });

  test("takes its extension from the detected type, not the given name", () => {
    // A file named .png whose bytes are a JPEG must be stored as .jpg.
    expect(buildStoredName("photo.png", "jpg")).toMatch(/\.jpg$/);
  });

  test("falls back to a usable name when nothing survives sanitising", () => {
    expect(buildStoredName("###.jpg", "jpg")).toMatch(/^product-[0-9a-f]{12}\.jpg$/);
  });

  test("gives two uploads of the same name different stored names", () => {
    const first = buildStoredName("serum.jpg", "jpg");
    const second = buildStoredName("serum.jpg", "jpg");

    expect(first).not.toBe(second);
  });

  test("strips a null byte rather than letting it reach the filesystem", () => {
    expect(buildStoredName("evil\u0000.jpg", "jpg")).not.toContain("\u0000");
  });
});
