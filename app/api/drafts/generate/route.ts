import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { generateEmail } from "@/lib/ai/provider";
import { generateDraftRequestSchema } from "@/lib/email/contracts";
import { getEmailContext } from "@/lib/email/context";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to generate an email." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = generateDraftRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Founder or tone is invalid." }, { status: 400 });
  }

  const context = await getEmailContext(session.sub, parsed.data.founderId);
  if (!context) {
    return NextResponse.json({ error: "Founder or account could not be found." }, { status: 404 });
  }

  const existingDraft = parsed.data.draftId
    ? await prisma.draft.findFirst({
        where: {
          id: parsed.data.draftId,
          userId: session.sub,
          founderId: context.founder.id
        },
        select: { id: true }
      })
    : null;
  if (parsed.data.draftId && !existingDraft) {
    return NextResponse.json({ error: "Draft not found for this founder." }, { status: 404 });
  }

  const generated = await generateEmail(
    context.sources,
    context.founder.name,
    context.founder.startup.name,
    parsed.data.tone
  );
  const draftData = {
    subject: generated.email.subjectVariants[0].text,
    subjectVariants: generated.email.subjectVariants,
    selectedSubjectIndex: 0,
    claims: generated.email.claims,
    body: generated.email.claims.map((claim) => claim.text).join("\n\n"),
    tone: parsed.data.tone
  };
  const draft = existingDraft
    ? await prisma.draft.update({ where: { id: existingDraft.id }, data: draftData })
    : await prisma.draft.create({
        data: {
          userId: context.user.id,
          founderId: context.founder.id,
          ...draftData
        }
      });
  const outreach = await prisma.outreach.findFirst({
      where: { userId: context.user.id, founderId: context.founder.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, status: true }
  });
  if (outreach?.status === "DRAFTED") {
      await prisma.outreach.update({
        where: { id: outreach.id },
        data: { draftId: draft.id }
      });
  } else if (!outreach || outreach.status === "CLOSED") {
      await prisma.outreach.create({
        data: {
        userId: context.user.id,
        founderId: context.founder.id,
        draftId: draft.id,
        status: "DRAFTED"
        }
      });
  }

  return NextResponse.json({
    draft: {
      id: draft.id,
      subjectVariants: generated.email.subjectVariants,
      selectedSubjectIndex: 0,
      claims: generated.email.claims,
      tone: parsed.data.tone
    },
    sources: context.sources,
    provider: generated.provider,
    fallbackReason: generated.fallbackReason
  });
}
