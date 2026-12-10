import { describe, expect, test } from "vitest";
import { toScriptJson } from "../lib/json";
import { safeAdminRedirect } from "../lib/redirects";

describe("toScriptJson", () => {
  test("escapes a closing script tag so it cannot break out of the block", () => {
    // Arrange: a product name an admin could plausibly type, or an attacker
    // could deliberately set through the product form.
    const schema = { name: "Serum</script><script>alert(1)</script>" };

    // Act
    const serialised = toScriptJson(schema);

    // Assert
    expect(serialised).not.toContain("</script>");
    expect(serialised).not.toContain("<script>");
    expect(serialised).toContain("\\u003c");
  });

  test("still parses back to the original value", () => {
    const value = { name: "A & B <tag>", nested: { price: 1250 } };

    expect(JSON.parse(toScriptJson(value))).toEqual(value);
  });

  test("escapes HTML comment openers that could hide markup", () => {
    const serialised = toScriptJson({ note: "<!-- hidden -->" });

    expect(serialised).not.toContain("<!--");
  });

  test("leaves ordinary product text readable", () => {
    expect(toScriptJson({ name: "Ceramide Moisturiser" })).toBe(
      '{"name":"Ceramide Moisturiser"}',
    );
  });
});

describe("safeAdminRedirect", () => {
  test("refuses an absolute URL to another origin", () => {
    expect(safeAdminRedirect("https://evil.example/admin")).toBe("/admin");
  });

  test("refuses a protocol-relative URL", () => {
    expect(safeAdminRedirect("//evil.example")).toBe("/admin");
  });

  test("keeps a genuine admin destination", () => {
    expect(safeAdminRedirect("/admin/orders?status=pending")).toBe(
      "/admin/orders?status=pending",
    );
  });
});
