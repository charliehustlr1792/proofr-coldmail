import Link from "next/link";
import type { Route } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  getFundingStage,
  matchDimensions,
  scoreFounderMatch,
  type MatchPreferences
} from "@/lib/matching/scorer";

const querySchema = z.object({
  sector: z.string().trim().max(80).default(""),
  stage: z.string().trim().max(80).default(""),
  city: z.string().trim().max(80).default(""),
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).max(10_000).default(1)
});

const pageSize = 24;
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function MatchesPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const params = querySchema.safeParse(await searchParams);
  if (!params.success) {
    return (
      <main className="mx-auto min-h-screen max-w-7xl px-5 py-8 sm:px-8 lg:px-12">
        <p className="border-[3px] border-black bg-[#FF6B9D] p-4 font-bold" role="alert">
          One of those preferences is too long or invalid. Please adjust it and try again.
        </p>
        <Link className="mt-4 inline-block underline" href="/matches">
          Clear preferences
        </Link>
      </main>
    );
  }

  const { sector, stage, city, q, page } = params.data;
  const [user, founders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.sub },
      include: { profile: true, facts: true }
    }),
    prisma.founder.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { startup: { is: { name: { contains: q, mode: "insensitive" } } } }
            ]
          }
        : {},
      include: { startup: true }
    })
  ]);
  const profile = {
    city: user?.profile?.city ?? null,
    facts: user?.facts.map((fact) => ({ category: fact.category, content: fact.content })) ?? []
  };
  const preferences: MatchPreferences = { sector, stage, city };
  const ranked = founders
    .map((founder) => ({
      founder,
      match: scoreFounderMatch(
        profile,
        {
          ...founder,
          startup: { ...founder.startup, stage: getFundingStage(founder.startup) }
        },
        preferences
      )
    }))
    .sort(
      (left, right) =>
        right.match.score - left.match.score ||
        right.match.coverage - left.match.coverage ||
        left.founder.startup.name.localeCompare(right.founder.startup.name) ||
        left.founder.name.localeCompare(right.founder.name)
    );
  const total = ranked.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const visible = ranked.slice((page - 1) * pageSize, page * pageSize);

  function pageHref(targetPage: number) {
    const next = new URLSearchParams();
    if (sector) next.set("sector", sector);
    if (stage) next.set("stage", stage);
    if (city) next.set("city", city);
    if (q) next.set("q", q);
    next.set("page", String(targetPage));
    return `/matches?${next.toString()}` as const;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-5 py-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between border-b-[3px] border-black pb-4">
        <Link href="/" className="font-display text-2xl">
          coldmap<span className="text-[#4D96FF]">.</span>
        </Link>
        <nav className="flex items-center gap-3">
          <Link className="font-mono text-xs font-bold underline underline-offset-4" href="/founders">
            DIRECTORY
          </Link>
          <Link className="font-mono text-xs font-bold underline underline-offset-4" href="/dashboard">
            WORKSPACE
          </Link>
        </nav>
      </header>

      <section className="py-10">
        <Badge variant="blue">RANKED FOR YOUR STORY</Badge>
        <h1 className="font-display mt-4 text-5xl sm:text-6xl">People worth meeting.</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed">
          The score is deterministic, based on profile facts and fields in the source data. Missing
          details lower confidence; they are never guessed.
        </p>
      </section>

      <form className="panel mb-8 grid gap-4 p-5 md:grid-cols-4" method="get">
        <label className="space-y-2">
          <span className="block font-mono text-xs font-bold uppercase">Sector preference</span>
          <input
            className="min-h-12 w-full border-[3px] border-black bg-white px-3"
            defaultValue={sector}
            maxLength={80}
            name="sector"
            placeholder="e.g. climate"
          />
        </label>
        <label className="space-y-2">
          <span className="block font-mono text-xs font-bold uppercase">Target stage</span>
          <input
            className="min-h-12 w-full border-[3px] border-black bg-white px-3"
            defaultValue={stage}
            maxLength={80}
            name="stage"
            placeholder="e.g. seed"
          />
        </label>
        <label className="space-y-2">
          <span className="block font-mono text-xs font-bold uppercase">Preferred city</span>
          <input
            className="min-h-12 w-full border-[3px] border-black bg-white px-3"
            defaultValue={city}
            maxLength={80}
            name="city"
            placeholder="e.g. Bengaluru"
          />
        </label>
        <label className="space-y-2">
          <span className="block font-mono text-xs font-bold uppercase">Name or startup</span>
          <input
            className="min-h-12 w-full border-[3px] border-black bg-white px-3"
            defaultValue={q}
            maxLength={100}
            name="q"
            placeholder="Optional search"
          />
        </label>
        <div className="flex flex-wrap items-center gap-4 md:col-span-4">
          <Button type="submit" variant="yellow">
            Re-rank matches
          </Button>
          <Link className="font-mono text-xs font-bold underline underline-offset-4" href="/matches">
            Clear preferences
          </Link>
          <p className="font-mono text-[10px] font-bold uppercase">
            Preference matches are used only when source metadata exists.
          </p>
        </div>
      </form>

      {!user?.profile && user?.facts.length === 0 && (
        <Card className="mb-8 bg-[#FFD93D] p-5">
          <h2 className="font-display text-2xl">Your story is not in Coldmap yet.</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Matches become more useful after profile facts are added. Step 2 onboarding is not set
            up in this workspace yet; until then, rankings can use only preferences and available
            startup metadata.
          </p>
          <Button className="mt-4" href="/founders" size="small" variant="paper">
            Browse the source directory
          </Button>
        </Card>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs font-bold uppercase">
        <p>{total.toLocaleString()} FOUNDERS · PAGE {page} OF {pageCount}</p>
        <p>SCORE INCLUDES A DATA-COVERAGE ADJUSTMENT</p>
      </div>

      {visible.length > 0 ? (
        <section aria-label="Ranked founder matches" className="grid gap-5 lg:grid-cols-2">
          {visible.map(({ founder, match }, index) => (
            <Card className="p-5" key={founder.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest">
                    MATCH {((page - 1) * pageSize + index + 1).toString().padStart(2, "0")}
                  </p>
                  <h2 className="font-display mt-2 text-2xl">{founder.name}</h2>
                  <p className="mt-1 text-sm font-bold">{founder.startup.name}</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-4xl">{match.score}</p>
                  <p className="font-mono text-[10px] font-bold uppercase">FIT / 100</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {founder.startup.sector && <Badge variant="blue">{founder.startup.sector}</Badge>}
                {getFundingStage(founder.startup) && (
                  <Badge variant="yellow">{getFundingStage(founder.startup)}</Badge>
                )}
                {!getFundingStage(founder.startup) && founder.startup.batch && (
                  <Badge variant="yellow">YC {founder.startup.batch}</Badge>
                )}
                {founder.startup.city && <Badge variant="mint">{founder.startup.city}</Badge>}
                {!founder.startup.sector && !founder.startup.city && !founder.startup.stage && !founder.startup.batch && (
                  <Badge>Startup details limited</Badge>
                )}
              </div>

              <p className="mt-4 text-sm leading-relaxed">{match.reason}</p>
              <div className="mt-4 border-t-[3px] border-black pt-4">
                <div className="mb-3 flex items-center justify-between font-mono text-[10px] font-bold uppercase">
                  <span>Match breakdown</span>
                  <span>{match.coverage}% signal coverage</span>
                </div>
                <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
                  {matchDimensions.map((dimension) => {
                    const score = match.breakdown.find((item) => item.key === dimension.key);
                    return (
                      <ProgressBar
                        key={dimension.key}
                        label={`${dimension.label}${score?.available ? "" : " · no data"}`}
                        value={score?.score ?? 0}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="mt-5 border-t-2 border-dashed border-black pt-4">
                <Link
                  className="inline-flex min-h-10 items-center border-[3px] border-black bg-[#4D96FF] px-4 font-mono text-xs font-bold uppercase shadow-[3px_3px_0_#171717]"
                  href={`/founders/${founder.id}`}
                >
                  Founder profile →
                </Link>
                <Link
                  className="inline-flex min-h-10 items-center border-[3px] border-black bg-[#FFD93D] px-4 font-mono text-xs font-bold uppercase shadow-[3px_3px_0_#171717]"
                  href={`/founders/${founder.id}/email` as Route}
                >
                  Write email →
                </Link>
              </div>
            </Card>
          ))}
        </section>
      ) : (
        <Card className="p-8 text-center">
          <h2 className="font-display text-2xl">No founders to rank yet.</h2>
          <p className="mt-2 text-sm">Import the founder CSV in Step 1, then come back to matches.</p>
          <Button className="mt-5" href="/founders" variant="yellow">
            Open founder directory
          </Button>
        </Card>
      )}

      {pageCount > 1 && (
        <nav aria-label="Match pages" className="flex justify-between gap-4 py-10">
          {page > 1 && (
            <Button href={pageHref(page - 1)} variant="paper">
              ← Previous
            </Button>
          )}
          {page < pageCount && (
            <Button className="ml-auto" href={pageHref(page + 1)} variant="blue">
              Next →
            </Button>
          )}
        </nav>
      )}
    </main>
  );
}
