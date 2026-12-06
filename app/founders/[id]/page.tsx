import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getFundingStage } from "@/lib/matching/scorer";
import { prisma } from "@/lib/prisma";

const paramsSchema = z.object({ id: z.string().min(1).max(64) });
export const dynamic = "force-dynamic";

export default async function FounderProfilePage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    notFound();
  }

  const founder = await prisma.founder.findUnique({
    where: { id: parsed.data.id },
    include: { startup: true }
  });
  if (!founder) {
    notFound();
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-5 py-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between border-b-[3px] border-black pb-4">
        <Link href="/" className="font-display text-2xl">
          coldmap<span className="text-[#4D96FF]">.</span>
        </Link>
        <nav className="flex gap-4">
          <Link className="font-mono text-xs font-bold underline underline-offset-4" href="/matches">
            MATCHES
          </Link>
          <Link className="font-mono text-xs font-bold underline underline-offset-4" href="/founders">
            DIRECTORY
          </Link>
        </nav>
      </header>

      <section className="py-10">
        <Badge variant="blue">FOUNDER PROFILE</Badge>
        <Card className="mt-5 p-6 sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-widest">
                {founder.role || "Founder"}
              </p>
              <h1 className="font-display mt-3 text-5xl sm:text-6xl">{founder.name}</h1>
              <p className="font-display mt-4 text-2xl">{founder.startup.name}</p>
            </div>
            <Badge variant={founder.startup.status?.toLowerCase() === "active" ? "mint" : "yellow"}>
              {founder.startup.status || "STATUS UNKNOWN"}
            </Badge>
          </div>

          <div className="mt-7 flex flex-wrap gap-2 border-t-[3px] border-black pt-5">
            {founder.startup.batch && <Badge variant="blue">YC {founder.startup.batch}</Badge>}
            {founder.startup.sector && <Badge variant="pink">{founder.startup.sector}</Badge>}
            {getFundingStage(founder.startup) && (
              <Badge variant="yellow">{getFundingStage(founder.startup)}</Badge>
            )}
            {founder.startup.city && <Badge variant="mint">{founder.startup.city}</Badge>}
            {!founder.startup.sector &&
              !getFundingStage(founder.startup) &&
              !founder.startup.city && (
              <Badge>Startup details limited in source</Badge>
            )}
          </div>

          {founder.startup.description && (
            <div className="mt-7">
              <h2 className="font-mono text-xs font-bold uppercase tracking-widest">About the startup</h2>
              <p className="mt-3 max-w-3xl leading-relaxed">{founder.startup.description}</p>
            </div>
          )}

          {founder.bio && (
            <div className="mt-7">
              <h2 className="font-mono text-xs font-bold uppercase tracking-widest">Founder bio</h2>
              <p className="mt-3 max-w-3xl leading-relaxed">{founder.bio}</p>
            </div>
          )}

          {!founder.startup.description && !founder.bio && (
            <p className="mt-7 border-l-[5px] border-[#FFD93D] pl-4 text-sm leading-relaxed">
              The supplied source does not include a founder bio or startup description. No details
              have been inferred.
            </p>
          )}

          <div className="mt-8 flex flex-wrap gap-4 border-t-[3px] border-black pt-5">
            {founder.startup.website && (
              <a className="font-mono text-xs font-bold underline underline-offset-4" href={founder.startup.website} rel="noreferrer" target="_blank">
                STARTUP WEBSITE ↗
              </a>
            )}
            {founder.linkedinUrl && (
              <a className="font-mono text-xs font-bold underline underline-offset-4" href={founder.linkedinUrl} rel="noreferrer" target="_blank">
                LINKEDIN ↗
              </a>
            )}
            {founder.twitterUrl && (
              <a className="font-mono text-xs font-bold underline underline-offset-4" href={founder.twitterUrl} rel="noreferrer" target="_blank">
                X ↗
              </a>
            )}
          </div>
        </Card>
        <Button className="mt-7" href="/matches" variant="yellow">
          ← Back to ranked matches
        </Button>
        <Button className="ml-3 mt-7" href={`/founders/${founder.id}/email` as Route} variant="blue">
          Write a personal email →
        </Button>
      </section>
    </main>
  );
}
