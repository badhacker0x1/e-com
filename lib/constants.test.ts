import { describe, expect, test } from "vitest";
import {
  ALL_ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  nextStatuses,
  type OrderStatus,
} from "./constants";

describe("nextStatuses", () => {
  test("advances one step along the lifecycle and allows cancelling", () => {
    expect(nextStatuses("pending")).toEqual(["confirmed", "cancelled"]);
    expect(nextStatuses("confirmed")).toEqual(["packed", "cancelled"]);
    expect(nextStatuses("shipped")).toEqual(["delivered", "cancelled"]);
  });

  test("never offers a backwards transition", () => {
    const order: OrderStatus[] = [
      "pending",
      "confirmed",
      "packed",
      "shipped",
      "delivered",
    ];

    for (const [index, status] of order.entries()) {
      for (const next of nextStatuses(status)) {
        const nextIndex = order.indexOf(next);
        const isBackwards = nextIndex !== -1 && nextIndex <= index;
        expect(isBackwards).toBe(false);
      }
    }
  });

  test("allows a delivered order to be returned, but nothing else", () => {
    expect(nextStatuses("delivered")).toEqual(["returned"]);
  });

  test("treats cancelled and returned as terminal", () => {
    expect(nextStatuses("cancelled")).toEqual([]);
    expect(nextStatuses("returned")).toEqual([]);
  });
});

describe("ORDER_STATUS_LABELS", () => {
  test("labels every status so the admin UI can never render a blank", () => {
    for (const status of ALL_ORDER_STATUSES) {
      expect(ORDER_STATUS_LABELS[status]).toBeTruthy();
    }
  });
});
