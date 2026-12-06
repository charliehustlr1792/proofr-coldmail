import Link from "next/link";
import type { Route } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TrackerControls, type TrackerItem } from "@/components/outreach/tracker-controls";
import { getCurrentSession } from "@/lib/auth/session";
import { outreachStatusSchema } from "@/lib/outreach/contracts";
import { prisma } from "@/lib/prisma";

const querySchema = z.object({
  status: z.union([outreachStatusSchema, z.literal("")]).default("")
});

export const dynamic = "force-dynamic";
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const statusLabels = {
  DRAFTED: "Drafted",
  SENT: "Sent · marked manually",
  REPLIED: "Replied",
  FOLLOW_UP_DUE: "Follow-up due",
  CLOSED: "Closed"
} as const;

export default async function TrackerPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const parsed = querySchema.safeParse(await searchParams);
  if (!parsed.success) {
    return (
      <main className="mx-auto min-h-screen max-w-7xl px-5 py-8 sm:px-8 lg:px-12">
        <p className="border-[3px] border-black bg-[#FF6B9D] p-4 font-bold" role="alert">
          Status filter is invalid.
        </p>
        <Link className="mt-4 inline-block underline" href={"/tracker" as Route}>
          Clear filter
        </Link>
      </main>
    );
  }

  const outreach = await prisma.outreach.findMany({
    where: {
      userId: session.sub,
      ...(parsed.data.status ? { status: parsed.data.status } : {})
    },
    include: {
      founder: { include: { startup: true } },
      draft: true
    },
    orderBy: [{ followUpAt: "asc" }, { updatedAt: "desc" }]
  });
  const items: TrackerItem[] = outreach.map((item) => ({
    id: item.id,
    status: item.status,
    sentAt: item.sentAt?.toISOString() ?? null,
    followUpAt: item.followUpAt?.toISOString() ?? null,
    followUpDraft: item.followUpDraft,
    followUpSourceIds: z.array(z.string()).safeParse(item.followUpSources).data ?? [],
    followUpDraftedAt: item.followUpDraftedAt?.toISOString() ?? null,
    notes: item.notes,
    founder: {
      id: item.founder.id,
      name: item.founder.name,
      email: item.founder.email,
      startupName: item.founder.startup.name,
      website: item.founder.startup.website,
      draftId: item.draft?.id ?? null,
      draftSubject: item.draft?.subject ?? null
    }
  }));
  const counts = await prisma.outreach.groupBy({
    by: ["status"],
    where: { userId: session.sub },
    _count: { _all: true }
  });
  const countsByStatus = new Map(counts.map((item) => [item.status, item._count._all]));

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-5 py-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between border-b-[3px] border-black pb-4">
        <Link href="/" className="font-display text-2xl">
          coldmap<span className="text-[#4D96FF]">.</span>
        </Link>
        <nav className="flex items-center gap-4">
          <Link className="font-mono text-xs font-bold underline underline-offset-4" href="/matches">
            MATCHES
          </Link>
          <Link className="font-mono text-xs font-bold underline underline-offset-4" href="/dashboard">
            WORKSPACE
          </Link>
        </nav>
      </header>

      <section className="py-9">
        <Badge variant="pink">YOUR CONVERSATIONS</Badge>
        <h1 className="font-display mt-4 text-5xl sm:text-6xl">Outreach, at your pace.</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed">
          Track drafts and conversations. Marking something sent is a manual note for outreach
          handled outside Coldmap; this tracker never sends to founders.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {(Object.keys(statusLabels) as Array<keyof typeof statusLabels>).map((status) => (
            <Card className="p-3" key={status}>
              <p className="font-mono text-[10px] font-bold uppercase">{statusLabels[status]}</p>
              <p className="font-display mt-1 text-2xl">{countsByStatus.get(status) ?? 0}</p>
            </Card>
          ))}
        </div>
      </section>

      <form className="mb-6 flex flex-wrap items-end gap-3 border-[3px] border-black bg-white p-4" method="get">
        <label className="space-y-2">
          <span className="block font-mono text-xs font-bold uppercase">Status</span>
          <select className="min-h-11 border-[3px] border-black bg-white px-3" defaultValue={parsed.data.status} name="status">
            <option value="">All statuses</option>
            {(Object.keys(statusLabels) as Array<keyof typeof statusLabels>).map((status) => (
              <option key={status} value={status}>{statusLabels[status]}</option>
            ))}
          </select>
        </label>
        <Button type="submit" size="small" variant="yellow">Filter tracker</Button>
        <Link className="font-mono text-xs font-bold underline underline-offset-4" href={"/tracker" as Route}>Clear</Link>
      </form>

      {items.length > 0 ? (
        <TrackerControls items={items} />
      ) : (
        <Card className="p-8 text-center">
          <h2 className="font-display text-2xl">No conversations here yet.</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Generate a draft from a founder match to add it to your tracker.
          </p>
          <Button className="mt-5" href="/matches" variant="blue">Explore matches</Button>
        </Card>
      )}
    </main>
  );
}
