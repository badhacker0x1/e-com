/**
 * SQLite stores no arrays, so Product.imagesJson and Product.specsJson hold
 * JSON text. These parse defensively: a malformed row must not crash a page.
 */

export function parseImages(imagesJson: string | null): string[] {
  const parsed = safeParse(imagesJson);
  if (!Array.isArray(parsed)) return [];

  return parsed.filter((entry): entry is string => typeof entry === "string");
}

/** Supplier spec tables arrive as [["Brand","Laiko"],["Size","5 g"]]. */
export type SpecRow = readonly [label: string, value: string];

export function parseSpecs(specsJson: string | null): SpecRow[] {
  const parsed = safeParse(specsJson);
  if (!Array.isArray(parsed)) return [];

  return parsed.flatMap((row) => {
    const isSpecRow =
      Array.isArray(row) &&
      row.length >= 2 &&
      typeof row[0] === "string" &&
      typeof row[1] === "string";

    return isSpecRow ? [[row[0], row[1]] as SpecRow] : [];
  });
}

export function stringifyList(values: readonly unknown[]): string {
  return JSON.stringify(values);
}

function safeParse(raw: string | null): unknown {
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
