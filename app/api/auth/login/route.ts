import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { createMagicLinkToken } from "@/lib/auth/session";

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase())
});

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please submit a valid email address." }, { status: 400 });
  }

  const result = loginSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const isProduction = process.env.NODE_ENV === "production";

  if (Boolean(apiKey) !== Boolean(from)) {
    return NextResponse.json(
      { error: "Set both RESEND_API_KEY and EMAIL_FROM to enable email sign-in." },
      { status: 503 }
    );
  }

  if (isProduction && (!apiKey || !from)) {
    return NextResponse.json(
      { error: "Email sign-in is not configured. Please contact the administrator." },
      { status: 503 }
    );
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || (isProduction ? "" : new URL(request.url).origin);

  if (!baseUrl) {
    return NextResponse.json(
      { error: "Set NEXT_PUBLIC_APP_URL to enable email sign-in." },
      { status: 503 }
    );
  }

  const token = await createMagicLinkToken(result.data.email);
  const magicLink = new URL("/api/auth/verify", baseUrl);
  magicLink.searchParams.set("token", token);

  if (apiKey && from) {
    const { error } = await new Resend(apiKey).emails.send({
      from,
      to: result.data.email,
      subject: "Your Coldmap sign-in link",
      html: `<p>Use this link to sign in to Coldmap. It expires in 15 minutes.</p><p><a href="${magicLink.toString()}">Sign in to Coldmap</a></p>`
    });

    if (error) {
      return NextResponse.json({ error: "We couldn't send your sign-in email. Please try again." }, { status: 502 });
    }

    return NextResponse.json({ message: "Check your inbox for your sign-in link." });
  }

  return NextResponse.json({ magicLink: magicLink.toString() });
}
