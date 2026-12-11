import { describe, expect, test } from "vitest";
import { clientKey } from "../lib/rate-limit";

function requestWith(headers: Record<string, string>): Request {
  return new Request("https://shop.example/api/admin/login", { headers });
}

describe("clientKey", () => {
  /**
   * Regression: X-Forwarded-For was read first. Both nginx and Cloudflare
   * APPEND to that header rather than replacing it, so its left-most entry is
   * whatever the caller put there — which let anyone defeat the login limiter
   * by sending a fresh fake value on every attempt.
   */
  test("ignores a forged X-Forwarded-For when a trusted header is present", () => {
    const first = clientKey(
      requestWith({
        "x-forwarded-for": "1.1.1.1, 203.0.113.9",
        "x-real-ip": "203.0.113.9",
      }),
      "login",
    );
    const second = clientKey(
      requestWith({
        "x-forwarded-for": "2.2.2.2, 203.0.113.9",
        "x-real-ip": "203.0.113.9",
      }),
      "login",
    );

    // Same real client, so the same bucket despite the changing fake header.
    expect(first).toBe(second);
    expect(first).toBe("login:203.0.113.9");
  });

  test("uses Cloudflare's header, which Cloudflare always overwrites", () => {
    expect(
      clientKey(
        requestWith({
          "x-forwarded-for": "9.9.9.9, 198.51.100.4",
          "cf-connecting-ip": "198.51.100.4",
        }),
        "upload",
      ),
    ).toBe("upload:198.51.100.4");
  });

  test("falls back to X-Forwarded-For only when nothing trusted exists", () => {
    expect(
      clientKey(requestWith({ "x-forwarded-for": "203.0.113.7" }), "login"),
    ).toBe("login:203.0.113.7");
  });

  test("buckets everyone together rather than trusting nothing at all", () => {
    expect(clientKey(requestWith({}), "login")).toBe("login:unknown");
  });

  test("separates scopes so one limit cannot exhaust another", () => {
    const headers = { "x-real-ip": "203.0.113.9" };

    expect(clientKey(requestWith(headers), "login")).not.toBe(
      clientKey(requestWith(headers), "upload"),
    );
  });
});
