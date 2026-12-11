import { SignJWT, jwtVerify } from "jose";

/**
 * Session tokens, kept free of Node-only dependencies.
 *
 * proxy.ts runs outside the Node server runtime, so it can import this file
 * but not lib/auth.ts (bcrypt, next/headers, Prisma). Keep that split: adding
 * a Node import here breaks the route guard at build time.
 */

export const SESSION_COOKIE = "daisielle_admin";

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const MIN_SECRET_LENGTH = 32;
const ALGORITHM = "HS256";

export type AdminSession = {
  adminId: string;
  email: string;
  name: string;
};

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;

  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SESSION_SECRET must be set and at least ${MIN_SECRET_LENGTH} characters. See .env.example.`,
    );
  }

  return new TextEncoder().encode(secret);
}

export async function createSessionToken(
  session: AdminSession,
): Promise<string> {
  return new SignJWT({ email: session.email, name: session.name })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(session.adminId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secretKey());
}

/** Returns null for anything not a currently valid token. Never throws. */
export async function verifySessionToken(
  token: string | undefined,
): Promise<AdminSession | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: [ALGORITHM],
    });

    if (!payload.sub) return null;

    return {
      adminId: payload.sub,
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
    };
  } catch {
    return null;
  }
}

export const SESSION_MAX_AGE = SESSION_TTL_SECONDS;
