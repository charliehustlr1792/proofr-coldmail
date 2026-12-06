import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
  verifyMagicLinkToken
} from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const querySchema = z.object({
  token: z.string().min(1).max(4096)
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = querySchema.safeParse({ token: url.searchParams.get("token") });

  if (!query.success) {
    return NextResponse.json({ error: "This sign-in link is invalid or expired." }, { status: 400 });
  }

  const identity = await verifyMagicLinkToken(query.data.token);

  if (!identity) {
    return NextResponse.json({ error: "This sign-in link is invalid or expired." }, { status: 400 });
  }

  const user = await prisma.user.upsert({
    where: { email: identity.email },
    update: {},
    create: { email: identity.email }
  });
  const sessionToken = await createSessionToken(user.id, user.email);
  const response = NextResponse.redirect(new URL("/dashboard", url.origin));

  response.cookies.set(SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS
  });

  return response;
}
