import { cookies } from "next/headers";
import { errors, jwtVerify, SignJWT } from "jose";
import { z } from "zod";

export const SESSION_COOKIE = "coldmap_session";
export const MAGIC_LINK_COOKIE = "coldmap_magic_link";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7;

const sessionPayloadSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  purpose: z.literal("session")
});

const magicLinkPayloadSchema = z.object({
  email: z.string().email(),
  purpose: z.literal("magic-link")
});

function getAuthSecret() {
  const secret =
    process.env.AUTH_SECRET ??
    (process.env.NODE_ENV === "development" ? "coldmap-local-development-secret-change-before-deploy" : "");

  if (new TextEncoder().encode(secret).length < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 characters.");
  }

  return new TextEncoder().encode(secret);
}

export async function createMagicLinkToken(email: string) {
  return new SignJWT({ email, purpose: "magic-link" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setJti(crypto.randomUUID())
    .setExpirationTime("15m")
    .sign(getAuthSecret());
}

export async function verifyMagicLinkToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    const result = magicLinkPayloadSchema.safeParse(payload);
    return result.success ? result.data : null;
  } catch (error) {
    if (error instanceof errors.JOSEError) {
      return null;
    }
    throw error;
  }
}

export async function createSessionToken(userId: string, email: string) {
  return new SignJWT({ email, purpose: "session" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(SESSION_DURATION_SECONDS)
    .sign(getAuthSecret());
}

export async function getCurrentSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    const result = sessionPayloadSchema.safeParse(payload);
    return result.success ? result.data : null;
  } catch (error) {
    if (error instanceof errors.JOSEError) {
      return null;
    }
    throw error;
  }
}
