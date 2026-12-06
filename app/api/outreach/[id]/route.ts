import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { outreachIdSchema, outreachUpdateSchema } from "@/lib/outreach/contracts";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to update outreach." }, { status: 401 });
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
  const parsed = outreachUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Outreach update is invalid." }, { status: 400 });
  }

  const current = await prisma.outreach.findFirst({
    where: { id: parsedId.data.id, userId: session.sub },
    select: { id: true, status: true }
  });
  if (!current) {
    return NextResponse.json({ error: "Outreach record not found." }, { status: 404 });
  }

  const updateData = {
    ...parsed.data,
    ...(parsed.data.sentAt !== undefined
      ? { sentAt: parsed.data.sentAt ? new Date(parsed.data.sentAt) : null }
      : {}),
    ...(parsed.data.followUpAt !== undefined
      ? { followUpAt: parsed.data.followUpAt ? new Date(parsed.data.followUpAt) : null }
      : {}),
    ...(parsed.data.status === "SENT" && current.status !== "SENT" && parsed.data.sentAt === undefined
      ? { sentAt: new Date() }
      : {}),
    ...(parsed.data.status === "SENT" && parsed.data.followUpAt === undefined
      ? { followUpAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) }
      : {})
  };
  const updated = await prisma.outreach.update({
    where: { id: current.id },
    data: updateData,
    select: { id: true, status: true, sentAt: true, followUpAt: true, notes: true }
  });

  return NextResponse.json({ outreach: updated });
}
