import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { getEmailContext } from "@/lib/email/context";
import { founderIdSchema } from "@/lib/outreach/contracts";
import { createFollowUpDraft } from "@/lib/outreach/follow-up";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to draft a follow-up." }, { status: 401 });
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

  const [context, outreach] = await Promise.all([
    getEmailContext(session.sub, parsed.data.founderId),
    prisma.outreach.findFirst({
      where: { userId: session.sub, founderId: parsed.data.founderId },
      orderBy: { updatedAt: "desc" }
    })
  ]);
  if (!context) {
    return NextResponse.json({ error: "Founder or account could not be found." }, { status: 404 });
  }
  if (!outreach || !["SENT", "FOLLOW_UP_DUE"].includes(outreach.status)) {
    return NextResponse.json(
      { error: "A follow-up draft is available only after you mark an outreach as sent." },
      { status: 409 }
    );
  }

  const draft = createFollowUpDraft(
    context.founder.name,
    context.founder.startup.name,
    context.sources
  );
  const updated = await prisma.outreach.update({
    where: { id: outreach.id },
    data: {
      followUpDraft: draft.text,
      followUpSources: draft.sourceIds,
      followUpDraftedAt: new Date(),
      followUpAt: outreach.followUpAt ?? new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
    },
    select: { id: true, followUpAt: true, followUpDraftedAt: true }
  });

  return NextResponse.json({
    outreach: updated,
    followUp: draft
  });
}
