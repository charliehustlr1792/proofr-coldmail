import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/session";
import { outreachIdSchema } from "@/lib/outreach/contracts";
import { prisma } from "@/lib/prisma";

const requestSchema = z.object({
  text: z.string().trim().min(1).max(3000)
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to save follow-up edits." }, { status: 401 });
  }

  const parsedId = outreachIdSchema.safeParse(await params);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Outreach ID is invalid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Follow-up draft text is invalid." }, { status: 400 });
  }

  const outreach = await prisma.outreach.findFirst({
    where: {
      id: parsedId.data.id,
      userId: session.sub,
      status: { in: ["SENT", "FOLLOW_UP_DUE"] }
    },
    select: { id: true }
  });
  if (!outreach) {
    return NextResponse.json(
      { error: "Follow-up edits require a sent or follow-up-due conversation." },
      { status: 404 }
    );
  }

  await prisma.outreach.update({
    where: { id: outreach.id },
    data: { followUpDraft: parsed.data.text, followUpDraftedAt: new Date() }
  });

  return NextResponse.json({ message: "Follow-up draft saved." });
}
