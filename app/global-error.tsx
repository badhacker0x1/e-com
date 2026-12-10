"use client";

import { useEffect } from "react";

/**
 * The last resort: a crash in the root layout itself, where no other boundary
 * exists. It must render its own <html> and <body> and cannot use the app's
 * fonts or styles, so everything here is inline.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Fatal error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#faf8f5",
          color: "#1c1917",
          fontFamily: "system-ui, sans-serif",
          padding: "2rem",
          textAlign: "center",
        }}
      >
        <div>
          <h1 style={{ fontWeight: 400, fontSize: "1.75rem", margin: 0 }}>
            Something went wrong
          </h1>
          <p style={{ marginTop: "1rem", color: "#57534e", lineHeight: 1.6 }}>
            Please refresh the page. If this keeps happening, try again shortly.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "2rem",
              background: "#1c1917",
              color: "#faf8f5",
              border: "none",
              padding: "0.9rem 1.75rem",
              fontSize: "0.85rem",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
