"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ApiResult } from "@/lib/api";

type LoginFormProps = { redirectTo: string };

export function LoginForm({ redirectTo }: LoginFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const formData = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });

      const result: ApiResult<{ name: string }> = await response.json();

      if (!result.ok) {
        setError(result.error);
        return;
      }

      router.replace(redirectTo);
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      <div>
        <label htmlFor="email" className="block text-sm text-ink-soft">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          className="mt-1.5 h-12 w-full border border-hairline bg-ivory px-3 text-sm focus:border-clay focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm text-ink-soft">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-1.5 h-12 w-full border border-hairline bg-ivory px-3 text-sm focus:border-clay focus:outline-none"
        />
      </div>

      {error ? (
        <p role="alert" className="border-l-2 border-danger bg-cream px-4 py-3 text-sm">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full bg-ink px-6 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep disabled:bg-stone disabled:text-ink-faint"
      >
        {isSubmitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
