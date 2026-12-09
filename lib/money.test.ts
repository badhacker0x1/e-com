import { describe, expect, test } from "vitest";
import {
  discountPercent,
  formatBdt,
  isInsideDhakaZone,
  minorToTaka,
  shippingForOrder,
  takaToMinor,
  FREE_SHIPPING_THRESHOLD_MINOR,
  SHIPPING_INSIDE_DHAKA_MINOR,
  SHIPPING_OUTSIDE_DHAKA_MINOR,
} from "./money";

describe("minor unit conversion", () => {
  test("converts whole taka to poisha", () => {
    expect(takaToMinor(890)).toBe(89000);
  });

  test("rounds fractional taka instead of storing a float", () => {
    expect(takaToMinor(10.005)).toBe(1001);
    expect(Number.isInteger(takaToMinor(33.33))).toBe(true);
  });

  test("round-trips without drift across many values", () => {
    for (let taka = 1; taka <= 2000; taka += 7) {
      expect(minorToTaka(takaToMinor(taka))).toBe(taka);
    }
  });
});

describe("formatBdt", () => {
  test("omits decimals for whole taka", () => {
    expect(formatBdt(89000)).toBe("৳890");
  });

  test("groups thousands", () => {
    expect(formatBdt(185000)).toBe("৳1,850");
  });

  test("shows two decimals when poisha are present", () => {
    expect(formatBdt(89050)).toBe("৳890.50");
    expect(formatBdt(89005)).toBe("৳890.05");
  });

  test("renders zero as free-of-charge amount", () => {
    expect(formatBdt(0)).toBe("৳0");
  });
});

describe("shippingForOrder", () => {
  test("charges the Dhaka-zone rate inside Dhaka", () => {
    expect(shippingForOrder("Dhaka", 50000)).toBe(SHIPPING_INSIDE_DHAKA_MINOR);
  });

  test("charges the outside rate elsewhere", () => {
    expect(shippingForOrder("Sylhet", 50000)).toBe(
      SHIPPING_OUTSIDE_DHAKA_MINOR,
    );
  });

  test("is free at or above the threshold regardless of district", () => {
    expect(shippingForOrder("Sylhet", FREE_SHIPPING_THRESHOLD_MINOR)).toBe(0);
    expect(shippingForOrder("Dhaka", FREE_SHIPPING_THRESHOLD_MINOR + 1)).toBe(0);
  });

  test("still charges one poisha below the threshold", () => {
    expect(
      shippingForOrder("Dhaka", FREE_SHIPPING_THRESHOLD_MINOR - 1),
    ).toBeGreaterThan(0);
  });

  test("ignores surrounding whitespace in the district name", () => {
    expect(isInsideDhakaZone("  Dhaka  ")).toBe(true);
  });
});

describe("discountPercent", () => {
  test("computes the percentage off", () => {
    expect(discountPercent(52000, 65000)).toBe(20);
  });

  test("returns null when there is no compare-at price", () => {
    expect(discountPercent(52000, null)).toBeNull();
  });

  test("returns null when compare-at is not actually higher", () => {
    expect(discountPercent(52000, 52000)).toBeNull();
    expect(discountPercent(52000, 40000)).toBeNull();
  });
});
