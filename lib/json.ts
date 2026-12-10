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

/**
 * Serialises data for embedding inside a <script> tag.
 *
 * JSON.stringify does not escape "<", so a value containing "</script>" would
 * close the tag early and everything after it would be parsed as HTML. Product
 * names are typed by an admin, so this is reachable, not theoretical. Escaping
 * the three characters that can start a tag or comment keeps the output valid
 * JSON while making breakout impossible.
 */
export function toScriptJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}
