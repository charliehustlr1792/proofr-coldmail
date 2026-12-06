import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { findEmailPatterns } from "@/lib/email-finder/patterns";
import { founderIdSchema } from "@/lib/outreach/contracts";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to check an email pattern." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = founderIdSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Founder ID is invalid." }, { status: 400 });
  }

  const founder = await prisma.founder.findUnique({
    where: { id: parsed.data.founderId },
    select: {
      id: true,
      name: true,
      email: true,
      startup: {
        select: { website: true }
      }
    }
  });
  if (!founder) {
    return NextResponse.json({ error: "Founder was not found." }, { status: 404 });
  }

  const result = await findEmailPatterns(
    founder.name,
    founder.startup.website,
    founder.email
  );

  return NextResponse.json(result);
}
