import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import {
  emailClaimSchema,
  isGenericEmailLine,
  isGenericSubjectLine,
  saveDraftPayloadSchema,
  splitEmailSentences,
  subjectVariantSchema
} from "@/lib/email/contracts";
import { getEmailContext } from "@/lib/email/context";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const idSchema = z.object({ id: z.string().min(1).max(64) });

function hasOnlyKnownSources(
  items: Array<{ sourceIds: string[]; personalized: boolean; text: string }>,
  knownIds: Set<string>
) {
  return items.every(
    (item) =>
      item.sourceIds.every((sourceId) => knownIds.has(sourceId)) &&
      (item.personalized
        ? item.sourceIds.length > 0
        : item.sourceIds.length === 0 &&
          (isGenericEmailLine(item.text) || isGenericSubjectLine(item.text)))
  );
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to save this draft." }, { status: 401 });
  }

  const parsedId = idSchema.safeParse(await params);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Draft ID is invalid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = saveDraftPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Draft content or references are invalid." }, { status: 400 });
  }

  const draft = await prisma.draft.findFirst({
    where: { id: parsedId.data.id, userId: session.sub },
    select: { id: true, founderId: true }
  });
  if (!draft) {
    return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  }

  const context = await getEmailContext(session.sub, draft.founderId);
  if (!context) {
    return NextResponse.json({ error: "Founder or account could not be found." }, { status: 404 });
  }
  const knownIds = new Set(context.sources.map((source) => source.id));
  const claims = z.array(emailClaimSchema).min(1).max(20).parse(parsed.data.claims);
  const subjectVariants = z.array(subjectVariantSchema).length(3).parse(parsed.data.subjectVariants);
  if (
    !hasOnlyKnownSources(claims, knownIds) ||
    !hasOnlyKnownSources(subjectVariants, knownIds) ||
    claims.some((claim) => claim.personalized && splitEmailSentences(claim.text).length > 1)
  ) {
    return NextResponse.json(
      { error: "Every personalized line needs valid source facts from this profile or founder." },
      { status: 400 }
    );
  }

  const selectedSubject = subjectVariants[parsed.data.selectedSubjectIndex];
  const updated = await prisma.draft.update({
    where: { id: draft.id },
    data: {
      subject: selectedSubject.text,
      subjectVariants,
      selectedSubjectIndex: parsed.data.selectedSubjectIndex,
      claims,
      body: claims.map((claim) => claim.text).join("\n\n"),
      tone: parsed.data.tone
    }
  });

  return NextResponse.json({
    draft: {
      id: updated.id,
      subject: updated.subject,
      updatedAt: updated.updatedAt
    }
  });
}
