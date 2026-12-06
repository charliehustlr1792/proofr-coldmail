import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getCurrentSession } from "@/lib/auth/session";
import {
  emailClaimSchema,
  isGenericEmailLine,
  isGenericSubjectLine,
  sendTestRequestSchema,
  splitEmailSentences,
  subjectVariantSchema
} from "@/lib/email/contracts";
import { getEmailContext } from "@/lib/email/context";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to send a test email." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = sendTestRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Draft ID is invalid." }, { status: 400 });
  }

  const [user, draft] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.sub }, select: { id: true, email: true } }),
    prisma.draft.findFirst({
      where: { id: parsed.data.draftId, userId: session.sub },
      include: { founder: true }
    })
  ]);
  if (!user || user.email.toLocaleLowerCase("en-US") !== session.email.toLocaleLowerCase("en-US")) {
    return NextResponse.json({ error: "Your sign-in email no longer matches this account." }, { status: 403 });
  }
  if (!draft) {
    return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  }

  const claims = z.array(emailClaimSchema).safeParse(draft.claims);
  const subjectVariants = z.array(subjectVariantSchema).length(3).safeParse(draft.subjectVariants);
  if (!claims.success || !subjectVariants.success) {
    return NextResponse.json(
      { error: "This draft is missing its source map. Generate it again before sending." },
      { status: 409 }
    );
  }

  const selectedSubject = subjectVariants.data[draft.selectedSubjectIndex];
  if (!selectedSubject || selectedSubject.text !== draft.subject) {
    return NextResponse.json({ error: "Selected subject changed. Save the draft before sending." }, { status: 409 });
  }

  const context = await getEmailContext(user.id, draft.founderId);
  if (!context) {
    return NextResponse.json({ error: "Founder or account could not be found." }, { status: 404 });
  }
  const knownIds = new Set(context.sources.map((source) => source.id));
  const allLines = [...claims.data, selectedSubject];
  const invalidMapping = allLines.some(
    (line) =>
      line.sourceIds.some((sourceId) => !knownIds.has(sourceId)) ||
      (line.personalized && line.sourceIds.length === 0) ||
      (line.personalized &&
        "text" in line &&
        splitEmailSentences(line.text).length > 1) ||
      (!line.personalized &&
        (line.sourceIds.length > 0 ||
          !( "text" in line && (isGenericEmailLine(line.text) || isGenericSubjectLine(line.text))))) ||
      (line.personalized && !line.confirmed)
  );
  if (invalidMapping) {
    return NextResponse.json(
      { error: "Review every personalized sentence and selected subject against its source before sending." },
      { status: 409 }
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return NextResponse.json(
      { error: "Set RESEND_API_KEY and EMAIL_FROM to send a test email." },
      { status: 503 }
    );
  }

  const text = claims.data.map((claim) => claim.text).join("\n\n");
  const html = claims.data
    .map((claim) => `<p>${escapeHtml(claim.text).replaceAll("\n", "<br>")}</p>`)
    .join("");
  const { error } = await new Resend(apiKey).emails.send({
    from,
    to: user.email,
    subject: selectedSubject.text,
    text,
    html
  });
  if (error) {
    return NextResponse.json({ error: "Resend could not deliver your test email. Please try again." }, { status: 502 });
  }

  return NextResponse.json({
    message: `Test email sent to your signed-in address (${user.email}).`
  });
}
