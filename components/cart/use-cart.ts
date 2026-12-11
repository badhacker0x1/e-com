"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { MAX_QUANTITY_PER_LINE } from "@/lib/constants";

/**
 * The cart lives in localStorage so a guest can shop without an account, and is
 * read through useSyncExternalStore — localStorage is an external store, and
 * this avoids the hydration-mismatch and cascading-render problems of syncing
 * it into component state inside an effect.
 *
 * `priceMinor` here is for DISPLAY ONLY. lib/pricing.ts re-reads every price
 * from the database, so a tampered localStorage cannot change what is charged.
 */
export type CartLine = {
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  variantName: string | null;
  image: string;
  priceMinor: number;
  quantity: number;
};

export type CartLineInput = Omit<CartLine, "quantity">;

const STORAGE_KEY = "daisielle.cart.v1";

/** Stable identity for a line: the same variant of the same product is one row. */
export function lineKey(line: Pick<CartLine, "productId" | "variantId">): string {
  return `${line.productId}:${line.variantId ?? ""}`;
}

/* -------------------------------------------------------------------------- */
/* Store                                                                       */
/* -------------------------------------------------------------------------- */

const EMPTY_LINES: CartLine[] = [];

// getSnapshot must return a referentially stable value when nothing changed,
// so the parsed result is cached against the exact raw string it came from.
let cachedRaw: string | null = null;
let cachedLines: CartLine[] = EMPTY_LINES;

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key !== STORAGE_KEY) return;
  notify();
}

function subscribe(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  // Keeps two open tabs in agreement. Identical handler references are
  // de-duplicated by addEventListener.
  window.addEventListener("storage", handleStorageEvent);

  return () => {
    listeners.delete(onStoreChange);
    if (listeners.size === 0) {
      window.removeEventListener("storage", handleStorageEvent);
    }
  };
}

function getSnapshot(): CartLine[] {
  let raw: string | null = null;

  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cachedLines;
  }

  if (raw === cachedRaw) return cachedLines;

  cachedRaw = raw;
  cachedLines = raw ? parseLines(raw) : EMPTY_LINES;

  return cachedLines;
}

/** During SSR and the first hydration pass the cart is always empty. */
function getServerSnapshot(): CartLine[] {
  return EMPTY_LINES;
}

function parseLines(raw: string): CartLine[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY_LINES;

    const lines = parsed.filter(isCartLine);
    return lines.length > 0 ? lines : EMPTY_LINES;
  } catch {
    return EMPTY_LINES;
  }
}

function isCartLine(value: unknown): value is CartLine {
  if (typeof value !== "object" || value === null) return false;
  const line = value as Record<string, unknown>;

  return (
    typeof line.productId === "string" &&
    typeof line.slug === "string" &&
    typeof line.name === "string" &&
    typeof line.image === "string" &&
    typeof line.priceMinor === "number" &&
    typeof line.quantity === "number" &&
    line.quantity > 0
  );
}

function writeLines(next: CartLine[]): void {
  const serialized = JSON.stringify(next);

  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedLines = next;
  } catch {
    // Storage blocked or full (private browsing). Nothing is persisted, so the
    // next read falls back to whatever is already stored.
    cachedRaw = null;
  }

  notify();
}

function clampQuantity(quantity: number): number {
  return Math.max(1, Math.min(MAX_QUANTITY_PER_LINE, Math.floor(quantity)));
}

/* -------------------------------------------------------------------------- */
/* Hooks                                                                       */
/* -------------------------------------------------------------------------- */

const subscribeToNothing = () => () => {};

/**
 * False during SSR and the first client render, true afterwards — so consumers
 * can tell "cart not read yet" apart from "cart is empty" without an effect.
 */
export function useHasHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}

export type UseCartResult = {
  lines: CartLine[];
  totalQuantity: number;
  subtotalMinor: number;
  isReady: boolean;
  addLine: (line: CartLineInput, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
};

export function useCart(): UseCartResult {
  const lines = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isReady = useHasHydrated();

  const addLine = useCallback((line: CartLineInput, quantity = 1) => {
    const key = lineKey(line);
    const current = getSnapshot();
    const existing = current.find((candidate) => lineKey(candidate) === key);

    if (!existing) {
      writeLines([...current, { ...line, quantity: clampQuantity(quantity) }]);
      return;
    }

    writeLines(
      current.map((candidate) =>
        lineKey(candidate) === key
          ? { ...candidate, quantity: clampQuantity(candidate.quantity + quantity) }
          : candidate,
      ),
    );
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    const current = getSnapshot();

    if (quantity < 1) {
      writeLines(current.filter((candidate) => lineKey(candidate) !== key));
      return;
    }

    writeLines(
      current.map((candidate) =>
        lineKey(candidate) === key
          ? { ...candidate, quantity: clampQuantity(quantity) }
          : candidate,
      ),
    );
  }, []);

  const removeLine = useCallback((key: string) => {
    writeLines(getSnapshot().filter((candidate) => lineKey(candidate) !== key));
  }, []);

  const clear = useCallback(() => writeLines([]), []);

  return useMemo(() => {
    const totalQuantity = lines.reduce((sum, line) => sum + line.quantity, 0);
    const subtotalMinor = lines.reduce(
      (sum, line) => sum + line.priceMinor * line.quantity,
      0,
    );

    return {
      lines,
      totalQuantity,
      subtotalMinor,
      isReady,
      addLine,
      setQuantity,
      removeLine,
      clear,
    };
  }, [lines, isReady, addLine, setQuantity, removeLine, clear]);
}
