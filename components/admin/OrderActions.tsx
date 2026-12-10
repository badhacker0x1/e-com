"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ApiResult } from "@/lib/api";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";

type OrderActionsProps = {
  orderNumber: string;
  allowedTransitions: readonly OrderStatus[];
  canMarkPaid: boolean;
};

export function OrderActions({
  orderNumber,
  allowedTransitions,
  canMarkPaid,
}: OrderActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function send(body: Record<string, unknown>, key: string) {
    if (busy) return;
    setBusy(key);
    setError(null);

    try {
      const response = await fetch(`/api/admin/orders/${orderNumber}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result: ApiResult<{ updated: boolean }> = await response.json();

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setNote("");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const hasActions = allowedTransitions.length > 0 || canMarkPaid;

  if (!hasActions) {
    return (
      <p className="mt-4 text-sm text-ink-faint">
        This order is closed. No further changes are possible.
      </p>
    );
  }

  return (
    <div className="mt-4">
      {allowedTransitions.length > 0 ? (
        <>
          <label htmlFor="note" className="block text-xs uppercase tracking-[0.12em] text-ink-faint">
            Note (optional, saved to history)
          </label>
          <input
            id="note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
            placeholder="e.g. customer asked for evening delivery"
            className="mt-1.5 h-11 w-full border border-hairline bg-ivory px-3 text-sm placeholder:text-ink-faint focus:border-clay focus:outline-none"
          />
        </>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        {allowedTransitions.map((status) => {
          const isDestructive = status === "cancelled" || status === "returned";

          return (
            <button
              key={status}
              type="button"
              disabled={busy !== null}
              onClick={() => send({ action: "transition", status, note }, status)}
              className={`px-5 py-3 text-sm uppercase tracking-[0.12em] transition-colors duration-[160ms] disabled:cursor-not-allowed disabled:opacity-50 ${
                isDestructive
                  ? "border border-danger text-danger hover:bg-danger hover:text-ivory"
                  : "bg-ink text-ivory hover:bg-clay-deep"
              }`}
            >
              {busy === status ? "Saving…" : `Mark ${ORDER_STATUS_LABELS[status]}`}
            </button>
          );
        })}

        {canMarkPaid ? (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => send({ action: "markPaid" }, "markPaid")}
            className="border border-ink px-5 py-3 text-sm uppercase tracking-[0.12em] transition-colors duration-[160ms] hover:bg-ink hover:text-ivory disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "markPaid" ? "Saving…" : "Confirm payment"}
          </button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-4 border-l-2 border-danger bg-cream px-4 py-3 text-sm">
          {error}
        </p>
      ) : null}

      <p className="mt-4 text-xs text-ink-faint">
        Cancelling or returning an order puts its items back into stock.
      </p>
    </div>
  );
}
