import Link from "next/link";
import type { Route } from "next";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmailComposer } from "@/components/email/email-composer";
import { getCurrentSession } from "@/lib/auth/session";
import { getEmailContext } from "@/lib/email/context";
import { z } from "zod";

const paramsSchema = z.object({ id: z.string().min(1).max(64) });
export const dynamic = "force-dynamic";

export default async function FounderEmailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    notFound();
  }

  const context = await getEmailContext(session.sub, parsed.data.id);
  if (!context) {
    notFound();
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-5 py-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between border-b-[3px] border-black pb-4">
        <Link href="/" className="font-display text-2xl">
          coldmap<span className="text-[#4D96FF]">.</span>
        </Link>
        <Link className="font-mono text-xs font-bold underline underline-offset-4" href={`/founders/${context.founder.id}`}>
          FOUNDER PROFILE
        </Link>
        <Link className="font-mono text-xs font-bold underline underline-offset-4" href={"/tracker" as Route}>
          TRACKER
        </Link>
      </header>

      <section className="py-9">
        <Badge variant="pink">A NOTE THAT SOUNDS LIKE YOU</Badge>
        <h1 className="font-display mt-4 text-4xl sm:text-5xl">
          Write to {context.founder.name}.
        </h1>
        <p className="mt-3 text-lg">{context.founder.startup.name}</p>
        {context.sources.filter((source) => source.id.startsWith("user:") || source.id.startsWith("profile:")).length === 0 && (
          <Card className="mt-6 border-[#FF6B9D] bg-[#FF6B9D] p-5">
            <p className="font-bold">No profile facts yet.</p>
            <p className="mt-1 text-sm leading-relaxed">
              Step 2 onboarding is not available in this workspace. The draft will stay factual and
              generic rather than inventing a personal connection.
            </p>
          </Card>
        )}
        <div className="mt-6">
          <EmailComposer
            founderId={context.founder.id}
            sources={context.sources}
            testSendEnabled={Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)}
            userEmail={session.email}
          />
        </div>
        <Button className="mt-7" href="/matches" variant="paper">
          ← Back to matches
        </Button>
      </section>
    </main>
  );
}
