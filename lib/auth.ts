import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { AppError } from "./api";
import { prisma } from "./db";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  createSessionToken,
  verifySessionToken,
  type AdminSession,
} from "./session";

const BCRYPT_ROUNDS = 12;

/**
 * Admin authentication.
 *
 * proxy.ts turns anonymous visitors away at the edge, but that is a
 * convenience, not the security boundary: proxy checks have been bypassable in
 * the past, and route handlers can be reached directly. Every admin page and
 * every mutation calls requireAdmin() here, against the database.
 */

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Checks an email and password against the database.
 *
 * Runs a bcrypt comparison even when no account matches, so the response time
 * does not reveal whether an email is registered.
 */
export async function authenticate(
  email: string,
  password: string,
): Promise<AdminSession | null> {
  const admin = await prisma.adminUser.findUnique({
    where: { email: email.trim().toLowerCase() },
  });

  if (!admin) {
    await bcrypt.compare(password, await decoyHash());
    return null;
  }

  const matches = await verifyPassword(password, admin.passwordHash);
  if (!matches) return null;

  return { adminId: admin.id, email: admin.email, name: admin.name };
}

/**
 * A hash of a random value, generated once per process, purely so the
 * no-such-account path spends the same time in bcrypt as the wrong-password
 * path. Nothing ever verifies against it.
 */
let decoy: Promise<string> | null = null;

function decoyHash(): Promise<string> {
  decoy ??= bcrypt.hash(randomUUID(), BCRYPT_ROUNDS);
  return decoy;
}

export async function startSession(session: AdminSession): Promise<void> {
  const token = await createSessionToken(session);
  const store = await cookies();

  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** The signed-in admin, or null. Confirms the account still exists. */
export async function getAdmin(): Promise<AdminSession | null> {
  const store = await cookies();
  const session = await verifySessionToken(store.get(SESSION_COOKIE)?.value);

  if (!session) return null;

  // A token stays valid for a week; an account deleted in that window must
  // stop working immediately.
  const admin = await prisma.adminUser.findUnique({
    where: { id: session.adminId },
    select: { id: true, email: true, name: true },
  });

  if (!admin) return null;

  return { adminId: admin.id, email: admin.email, name: admin.name };
}

/**
 * For route handlers: refuses the request with a 401.
 *
 * Do not call this from a page. A thrown error in a page is a render crash,
 * not a status code, so the visitor would get the error boundary instead of a
 * sign-in screen. Pages use requireAdminPage below.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) throw new AppError("Not signed in.", 401);
  return admin;
}

/**
 * For pages: sends the visitor to sign in again.
 *
 * proxy.ts turns away anyone whose cookie is missing, expired or badly
 * signed, so most sessions never reach here. What it cannot catch is a cookie
 * that is still validly signed but no longer corresponds to an account —
 * after a staff admin is removed, or SESSION_SECRET is rotated. Those requests
 * reach the page, and throwing there produced "Something went wrong" instead
 * of a way back in.
 *
 * The guarded layout redirects too, but a page's streamed segments can throw
 * before the layout's check resolves, so the pages have to handle it as well.
 */
export async function requireAdminPage(): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/**
 * Rejects cross-site writes.
 *
 * The session cookie is SameSite=Lax, which already blocks cross-site form
 * POSTs; this is the second lock, and it also covers clients that send the
 * cookie on requests the browser would not.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return;

  const host = request.headers.get("host");
  if (!host) throw new AppError("Bad request.", 400);

  try {
    if (new URL(origin).host !== host) {
      throw new AppError("Cross-site request refused.", 403);
    }
  } catch {
    throw new AppError("Cross-site request refused.", 403);
  }
}
