import Link from "next/link";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";

const searchParamsSchema = z.object({
  q: z.string().trim().max(100).default(""),
  batch: z.string().trim().max(80).default(""),
  status: z.string().trim().max(80).default(""),
  page: z.coerce.number().int().min(1).max(100_000).default(1)
});

const missingFieldsSchema = z.record(z.string(), z.number().int().nonnegative());
const pageSize = 24;

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function FoundersPage({ searchParams }: { searchParams: SearchParams }) {
  const input = searchParamsSchema.safeParse(await searchParams);

  if (!input.success) {
    return (
      <main className="mx-auto min-h-screen max-w-7xl px-5 py-8 sm:px-8 lg:px-12">
        <p className="border-[3px] border-black bg-[#FF6B9D] p-4 font-bold" role="alert">
          Search filters are invalid. Please shorten your search and try again.
        </p>
        <Link className="mt-4 inline-block underline" href="/founders">
          Clear filters
        </Link>
      </main>
    );
  }

  const { q, batch, status, page } = input.data;
  const filters: Prisma.FounderWhereInput[] = [];

  if (q) {
    filters.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { startup: { is: { name: { contains: q, mode: "insensitive" } } } }
      ]
    });
  }
  if (batch) {
    filters.push({ startup: { is: { batch } } });
  }
  if (status) {
    filters.push({ startup: { is: { status: { equals: status, mode: "insensitive" } } } });
  }
  const where: Prisma.FounderWhereInput = filters.length > 0 ? { AND: filters } : {};
  const [founders, total, batches, statuses, report] = await Promise.all([
    prisma.founder.findMany({
      where,
      include: { startup: true },
      orderBy: [{ startup: { name: "asc" } }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    }),
    prisma.founder.count({ where }),
    prisma.startup.findMany({
      where: { batch: { not: null } },
      select: { batch: true },
      distinct: ["batch"],
      orderBy: { batch: "asc" }
    }),
    prisma.startup.findMany({
      where: { status: { not: null } },
      select: { status: true },
      distinct: ["status"],
      orderBy: { status: "asc" }
    }),
    prisma.dataImportReport.findFirst({ orderBy: { importedAt: "desc" } })
  ]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const missingFields = report ? missingFieldsSchema.safeParse(report.missingFields) : null;

  function pageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (batch) params.set("batch", batch);
    if (status) params.set("status", status);
    params.set("page", String(targetPage));
    return `/founders?${params.toString()}` as const;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-5 py-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between border-b-[3px] border-black pb-4">
        <Link href="/" className="font-display text-2xl">
          coldmap<span className="text-[#4D96FF]">.</span>
        </Link>
        <nav className="flex items-center gap-4">
          <Link className="font-mono text-xs font-bold underline underline-offset-4" href="/dashboard">
            WORKSPACE
          </Link>
          <Button href="/login" size="small" variant="yellow">
            Get started
          </Button>
        </nav>
      </header>

      <section className="py-10">
        <Badge variant="blue">FOUNDER DIRECTORY</Badge>
        <h1 className="font-display mt-4 text-5xl sm:text-6xl">Meet the builders.</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed">
          Browse founders from the supplied CSV. We show only source-provided details and don&apos;t
          infer missing profiles.
        </p>
      </section>

      {report && (
        <section aria-label="Imported data quality" className="mb-8">
          <Card className="p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-widest">
                  DATA CHECK · {report.source}
                </p>
                <p className="font-display mt-2 text-xl">
                  {report.importedFounders.toLocaleString()} founders · {report.importedStartups.toLocaleString()} startups
                </p>
              </div>
              <p className="font-mono text-xs font-bold">
              {report.scannedRows.toLocaleString()} ROWS SCANNED · {report.duplicateFounderRows.toLocaleString()} DUPLICATE FOUNDERS ·{" "}
              {report.duplicateEmailRows.toLocaleString()} DUPLICATE EMAILS · {report.invalidRows.toLocaleString()} INVALID ROWS ·{" "}
              {report.invalidEmails.toLocaleString()} INVALID EMAILS · {report.invalidUrls.toLocaleString()} INVALID URLS
              </p>
            </div>
            {missingFields?.success && (
              <details className="mt-4 border-t-2 border-black pt-3">
                <summary className="cursor-pointer font-mono text-xs font-bold uppercase">
                  Missing source fields
                </summary>
                <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  {Object.entries(missingFields.data)
                    .filter(([, count]) => count > 0)
                    .map(([field, count]) => (
                      <li className="font-mono text-xs" key={field}>
                        {field}: {count.toLocaleString()}
                      </li>
                    ))}
                </ul>
              </details>
            )}
          </Card>
        </section>
      )}

      <form className="panel mb-8 grid gap-4 p-5 md:grid-cols-[minmax(12rem,1fr)_minmax(10rem,0.7fr)_minmax(10rem,0.7fr)_auto]" method="get">
        <label className="space-y-2">
          <span className="block font-mono text-xs font-bold uppercase">Founder or startup</span>
          <input
            className="min-h-12 w-full border-[3px] border-black bg-white px-3"
            defaultValue={q}
            maxLength={100}
            name="q"
            placeholder="Search names or companies"
            type="search"
          />
        </label>
        <label className="space-y-2">
          <span className="block font-mono text-xs font-bold uppercase">Batch</span>
          <select className="min-h-12 w-full border-[3px] border-black bg-white px-3" defaultValue={batch} name="batch">
            <option value="">All batches</option>
            {batches.flatMap((item) =>
              item.batch ? (
                <option key={item.batch} value={item.batch}>
                  {item.batch}
                </option>
              ) : []
            )}
          </select>
        </label>
        <label className="space-y-2">
          <span className="block font-mono text-xs font-bold uppercase">Company status</span>
          <select className="min-h-12 w-full border-[3px] border-black bg-white px-3" defaultValue={status} name="status">
            <option value="">All statuses</option>
            {statuses.flatMap((item) =>
              item.status ? (
                <option key={item.status} value={item.status}>
                  {item.status}
                </option>
              ) : []
            )}
          </select>
        </label>
        <div className="flex items-end">
          <Button type="submit" variant="yellow">
            Filter founders
          </Button>
        </div>
      </form>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs font-bold uppercase">
        <p>{total.toLocaleString()} FOUNDERS · PAGE {page} OF {pageCount}</p>
        <Link className="underline underline-offset-4" href="/founders">
          Clear filters
        </Link>
      </div>

      {founders.length > 0 ? (
        <section aria-label="Founders" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {founders.map((founder, index) => (
            <Card className={`flex h-full flex-col p-5 ${index % 7 === 0 ? "rotate-[-0.5deg]" : ""}`} key={founder.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl">{founder.name}</h2>
                  <p className="mt-1 text-sm font-bold">{founder.role || "Founder"}</p>
                </div>
                <Badge variant={index % 3 === 0 ? "yellow" : index % 3 === 1 ? "mint" : "pink"}>
                  {founder.startup.status || "STATUS UNKNOWN"}
                </Badge>
              </div>
              <div className="mt-5 border-t-[3px] border-black pt-4">
                <p className="font-display text-xl">{founder.startup.name}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {founder.startup.batch && <Badge variant="blue">{founder.startup.batch}</Badge>}
                  {!founder.startup.batch && <Badge>Batch unknown</Badge>}
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-4 border-t-2 border-dashed border-black pt-4">
                <Link
                  className="font-mono text-xs font-bold underline underline-offset-4"
                  href={`/founders/${founder.id}`}
                >
                  PROFILE →
                </Link>
                {founder.startup.website && (
                  <a
                    className="font-mono text-xs font-bold underline underline-offset-4"
                    href={founder.startup.website}
                    rel="noreferrer"
                    target="_blank"
                  >
                    WEBSITE ↗
                  </a>
                )}
                {founder.linkedinUrl && (
                  <a
                    className="font-mono text-xs font-bold underline underline-offset-4"
                    href={founder.linkedinUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    LINKEDIN ↗
                  </a>
                )}
                {founder.twitterUrl && (
                  <a
                    className="font-mono text-xs font-bold underline underline-offset-4"
                    href={founder.twitterUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    X ↗
                  </a>
                )}
              </div>
            </Card>
          ))}
        </section>
      ) : (
        <Card className="p-8 text-center">
          <h2 className="font-display text-2xl">No founders found.</h2>
          <p className="mt-2">Try a broader search or clear the filters.</p>
        </Card>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pagination" className="flex justify-between gap-4 py-10">
          {page > 1 ? (
            <Button href={pageHref(page - 1)} variant="paper">
              ← Previous
            </Button>
          ) : (
            <span />
          )}
          {page < pageCount && (
            <Button href={pageHref(page + 1)} variant="blue">
              Next →
            </Button>
          )}
        </nav>
      )}
    </main>
  );
}
