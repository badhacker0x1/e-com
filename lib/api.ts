import { NextResponse } from "next/server";

/**
 * One response envelope for every route handler, per the project's API
 * convention: { ok, data, error }. Clients branch on `ok`, never on shape.
 */
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function notFound(what: string): AppError {
  return new AppError(`${what} not found`, 404);
}

export function unauthorized(): AppError {
  return new AppError("Not signed in", 401);
}

export function ok<T>(data: T, status = 200): NextResponse<ApiResult<T>> {
  return NextResponse.json({ ok: true, data }, { status });
}

/**
 * Converts a thrown value into a client-safe response. Unexpected errors are
 * logged in full server-side but reported generically, so internals and stack
 * traces never reach the browser.
 */
export function fail(error: unknown): NextResponse<ApiResult<never>> {
  if (error instanceof AppError) {
    return NextResponse.json(
      { ok: false, error: error.message, fieldErrors: error.fieldErrors },
      { status: error.status },
    );
  }

  console.error("[api] unhandled error:", error);

  return NextResponse.json(
    { ok: false, error: "Something went wrong. Please try again." },
    { status: 500 },
  );
}

/** Wraps a route handler so every throw funnels through `fail`. */
export function route<Args extends unknown[], T>(
  handler: (...args: Args) => Promise<NextResponse<ApiResult<T>>>,
) {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (error) {
      return fail(error);
    }
  };
}
